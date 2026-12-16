import express from 'express';
import request from 'supertest';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeQueryImpl, USERS, authHeader } from './helpers.js';

const db = vi.hoisted(() => ({ query: vi.fn(async () => ({ rows: [] })) }));
const mailer = vi.hoisted(() => ({ sendCommercialActionNotification: vi.fn() }));
vi.mock('../src/config/db.js', () => ({ query: db.query, getClient: vi.fn() }));
vi.mock('../src/services/mailer.js', () => mailer);

const erpRouter = (await import('../src/routes/erp.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/erp', erpRouter);
  return app;
}

function snapshotRow(overrides = {}) {
  return {
    erp_voucher_id: 42,
    date_saisie: '2026-01-01',
    total: 750,
    montant: 500,
    type_valeur: 'CHQ',
    numero_valeur: 'V-42',
    nom_tire: 'Client Z',
    banque: 'BQ1',
    suivi_statut: null,
    suivi_observations: null,
    commercial_id: USERS.commercialA.id,
    suivi_commercial_nom: 'CommA',
    erp_commercial_nom: null,
    date_derniere_action: null,
    suivi_date_creation: null,
    synced_at: '2026-01-01T00:00:00Z',
    date_derniere_modification: null,
    ...overrides,
  };
}

beforeEach(() => {
  db.query.mockReset();
  db.query.mockImplementation(fakeQueryImpl([]));
});

describe('GET /api/erp/impayes (list)', () => {
  it("scopes the list to the caller's own assignments for a commercial", async () => {
    db.query.mockImplementation(fakeQueryImpl([{ match: (sql) => sql.includes('SELECT COUNT(*)'), respond: () => [{ count: '0' }] }]));
    await request(buildApp()).get('/api/erp/impayes').set('Authorization', authHeader(USERS.commercialA));
    const countCall = db.query.mock.calls.find(([sql]) => sql.includes('SELECT COUNT(*)'));
    expect(countCall[0]).toContain('s.commercial_id');
    expect(countCall[1]).toContain(USERS.commercialA.id);
  });

  it('does not scope the list for an admin', async () => {
    db.query.mockImplementation(fakeQueryImpl([{ match: (sql) => sql.includes('SELECT COUNT(*)'), respond: () => [{ count: '0' }] }]));
    await request(buildApp()).get('/api/erp/impayes').set('Authorization', authHeader(USERS.admin));
    const countCall = db.query.mock.calls.find(([sql]) => sql.includes('SELECT COUNT(*)'));
    expect(countCall[0]).not.toMatch(/WHERE[\s\S]*s\.commercial_id\s*=/);
  });

  it('does not scope the list for a lecture_seule (global read access)', async () => {
    db.query.mockImplementation(fakeQueryImpl([{ match: (sql) => sql.includes('SELECT COUNT(*)'), respond: () => [{ count: '0' }] }]));
    await request(buildApp()).get('/api/erp/impayes').set('Authorization', authHeader(USERS.lecture));
    const countCall = db.query.mock.calls.find(([sql]) => sql.includes('SELECT COUNT(*)'));
    expect(countCall[0]).not.toMatch(/WHERE[\s\S]*s\.commercial_id\s*=/);
  });

  it('joins users and applies the selected commercial name to count and rows', async () => {
    db.query.mockImplementation(fakeQueryImpl([{ match: (sql) => sql.includes('SELECT COUNT(*)'), respond: () => [{ count: '0' }] }]));
    const res = await request(buildApp())
      .get('/api/erp/impayes?commercial_id=FAY%C3%87AL')
      .set('Authorization', authHeader(USERS.admin));

    expect(res.status).toBe(200);
    const listCalls = db.query.mock.calls.filter(([sql]) => sql.includes('erp_impayes_snapshot'));
    expect(listCalls).toHaveLength(2);
    for (const [sql, params] of listCalls) {
      expect(sql).toContain('LEFT JOIN users u ON u.id = s.commercial_id');
      expect(sql).toContain("COALESCE(NULLIF(BTRIM(u.nom), ''), NULLIF(BTRIM(v.erp_commercial_nom), '')) = $1");
      expect(params[0]).toBe('FAYÇAL');
    }
  });
});

describe('GET /api/erp/impayes/:id', () => {
  it("blocks a commercial from reading another commercial's ERP dossier", async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('FROM erp_impayes_snapshot'), respond: () => [snapshotRow({ commercial_id: USERS.commercialB.id, suivi_commercial_nom: 'CommB' })] }])
    );
    const res = await request(buildApp()).get('/api/erp/impayes/erp-42').set('Authorization', authHeader(USERS.commercialA));
    expect(res.status).toBe(403);
  });

  it('blocks a commercial from reading an unassigned ERP dossier', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('FROM erp_impayes_snapshot'), respond: () => [snapshotRow({ commercial_id: null, suivi_commercial_nom: null })] }])
    );
    const res = await request(buildApp()).get('/api/erp/impayes/erp-42').set('Authorization', authHeader(USERS.commercialA));
    expect(res.status).toBe(403);
  });

  it('lets the assigned commercial read their own ERP dossier', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('FROM erp_impayes_snapshot'), respond: () => [snapshotRow({ commercial_id: USERS.commercialA.id })] }])
    );
    const res = await request(buildApp()).get('/api/erp/impayes/erp-42').set('Authorization', authHeader(USERS.commercialA));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(750);
    expect(res.body.montant).toBe(500);
  });

  it('lets a commercial read an unassigned dossier bearing their ERP commercial name', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('FROM erp_impayes_snapshot'), respond: () => [snapshotRow({ commercial_id: null, erp_commercial_nom: 'COMM A' })] }])
    );
    const res = await request(buildApp()).get('/api/erp/impayes/erp-42').set('Authorization', authHeader(USERS.commercialA));
    expect(res.status).toBe(200);
  });

  it('recognizes an older account assignment with the same commercial name', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('FROM erp_impayes_snapshot'), respond: () => [snapshotRow({ commercial_id: USERS.commercialB.id, suivi_commercial_nom: 'COMM A' })] }])
    );
    const res = await request(buildApp()).get('/api/erp/impayes/erp-42').set('Authorization', authHeader(USERS.commercialA));
    expect(res.status).toBe(200);
  });

  it('rejects a malformed id', async () => {
    const res = await request(buildApp()).get('/api/erp/impayes/not-an-id').set('Authorization', authHeader(USERS.admin));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/erp/partenaires', () => {
  it('scopes partner names to the commercial assignment', async () => {
    await request(buildApp()).get('/api/erp/partenaires').set('Authorization', authHeader(USERS.commercialA));
    const call = db.query.mock.calls.find(([sql]) => sql.includes('erp_impayes_snapshot'));
    expect(call[0]).toContain('s.commercial_id');
    expect(call[1]).toContain(USERS.commercialA.id);
  });

  it('does not scope partner names for an admin', async () => {
    await request(buildApp()).get('/api/erp/partenaires').set('Authorization', authHeader(USERS.admin));
    const call = db.query.mock.calls.find(([sql]) => sql.includes('erp_impayes_snapshot'));
    expect(call[0]).not.toContain('REGEXP_REPLACE');
    expect(call[1]).toEqual([]);
  });
});

describe('GET /api/erp/calendrier', () => {
  it('returns ERP due dates and scopes them to an assigned commercial', async () => {
    db.query.mockImplementation(fakeQueryImpl([
      { match: (sql) => sql.includes('ORDER BY v.date_echeance'), respond: () => [snapshotRow({ date_echeance: '2026-10-20' })] },
    ]));
    const res = await request(buildApp()).get('/api/erp/calendrier').set('Authorization', authHeader(USERS.commercialA));

    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ id: 'erp-42', date_echeance: '2026-10-20' });
    const call = db.query.mock.calls.find(([sql]) => sql.includes('ORDER BY v.date_echeance'));
    expect(call[0]).toMatch(/WHERE[\s\S]*s\.commercial_id\s*=\s*\$1/);
    expect(call[1]).toContain(USERS.commercialA.id);
  });
});

describe('GET /api/erp/stats', () => {
  it("scopes aggregate stats to the caller's own portfolio for a commercial", async () => {
    await request(buildApp()).get('/api/erp/stats').set('Authorization', authHeader(USERS.commercialA));
    const call = db.query.mock.calls.find(([sql]) => sql.includes('COUNT(*)::int AS count, COALESCE(SUM'));
    expect(call[0]).toMatch(/WHERE[\s\S]*s\.commercial_id\s*=\s*\$1/);
    expect(call[1]).toContain(USERS.commercialA.id);
  });

  it('does not scope aggregate stats for an admin', async () => {
    await request(buildApp()).get('/api/erp/stats').set('Authorization', authHeader(USERS.admin));
    const call = db.query.mock.calls.find(([sql]) => sql.includes('COUNT(*)::int AS count, COALESCE(SUM'));
    expect(call[0]).not.toMatch(/WHERE[\s\S]*s\.commercial_id\s*=/);
  });

  it('returns commercial portfolios and weekly, monthly and annual chart series', async () => {
    db.query.mockImplementation(fakeQueryImpl([
      { match: (sql) => sql.includes('AS montant, MAX'), respond: () => [{ count: 2, montant: 300, date_reference: '2026-10-01' }] },
      { match: (sql) => sql.includes('AS statut'), respond: () => [{ statut: 'Contentieux', count: 2, total_montant: 300 }] },
      { match: (sql) => sql.includes('AS banque'), respond: () => [{ banque: 'Banque CDM', count: 2, total_montant: 300 }] },
      { match: (sql) => sql.includes('AS commercial_nom') && !sql.includes('AS periode'), respond: () => [
        { commercial_nom: 'RACHID', count: 1, total_montant: 100 },
        { commercial_nom: 'OMAR', count: 1, total_montant: 200 },
      ] },
      { match: (sql) => sql.includes('v.type_valeur'), respond: () => [{ type_valeur: 'CHQ', count: 2, total_montant: 300 }] },
      { match: (sql) => sql.includes("AS mois"), respond: () => [{ mois: '2026-10', count: 2, total_montant: 300 }] },
      { match: (sql) => sql.includes("DATE_TRUNC('week'"), respond: () => [
        { periode: '2026-W40', label: 'Sem. 40 2026', commercial_nom: 'RACHID', count: 1, total_montant: 100 },
        { periode: '2026-W40', label: 'Sem. 40 2026', commercial_nom: 'OMAR', count: 1, total_montant: 200 },
      ] },
      { match: (sql) => sql.includes("AS periode") && sql.includes("'YYYY-MM'"), respond: () => [
        { periode: '2026-10', label: '2026-10', commercial_nom: 'RACHID', count: 1, total_montant: 100 },
      ] },
      { match: (sql) => sql.includes("AS periode") && sql.includes("'YYYY'"), respond: () => [
        { periode: '2026', label: '2026', commercial_nom: 'OMAR', count: 1, total_montant: 200 },
      ] },
      { match: (sql) => sql.includes('FROM erp_sync_runs'), respond: () => [{ last_sync: '2026-10-06T12:00:00Z' }] },
    ]));

    const res = await request(buildApp()).get('/api/erp/stats').set('Authorization', authHeader(USERS.admin));
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('dossiersDormants');
    expect(res.body.parCommercial).toHaveLength(2);
    expect(res.body.evolutionHebdo[0]).toMatchObject({ total_montant: 300, RACHID: 100, OMAR: 200 });
    expect(res.body.evolutionMensuelleDetail[0]).toMatchObject({ periode: '2026-10', RACHID: 100 });
    expect(res.body.evolutionAnnuelle[0]).toMatchObject({ periode: '2026', OMAR: 200 });
  });
});

describe('GET /api/erp/alerts', () => {
  it('returns reminders due today in Casablanca and scopes them to the connected commercial', async () => {
    db.query.mockImplementation(fakeQueryImpl([
      {
        match: (sql) => sql.includes('JOIN LATERAL'),
        respond: () => [snapshotRow({
          action_id: 'a1',
          action_contenu: 'Rappeler le client',
          action_type: 'relance',
          date_rappel: '2026-10-06',
        })],
      },
    ]));

    const res = await request(buildApp()).get('/api/erp/alerts').set('Authorization', authHeader(USERS.commercialA));

    expect(res.status).toBe(200);
    expect(res.body.rappels[0]).toMatchObject({ id: 'erp-42', action_id: 'a1', date_rappel: '2026-10-06' });
    expect(res.body).not.toHaveProperty('dormants');
    expect(res.body).not.toHaveProperty('rappelsPasses');
    const call = db.query.mock.calls.find(([sql]) => sql.includes('JOIN LATERAL'));
    expect(call[0]).toContain("AND a.date_rappel = (NOW() AT TIME ZONE 'Africa/Casablanca')::date");
    expect(call[0]).toContain('WHERE action.erp_voucher_id = v.erp_voucher_id');
    expect(call[0]).toContain('ORDER BY action.date_action DESC, action.date_creation DESC, action.id DESC');
    expect(call[0]).toContain('LIMIT 1');
    expect(call[0]).toContain('REGEXP_REPLACE');
    expect(call[1]).toContain(USERS.commercialA.id);
  });

  it('returns past reminders separately from the reminders used by the alert counter', async () => {
    db.query.mockImplementation(fakeQueryImpl([{
      match: (sql) => sql.includes("a.date_rappel < (NOW() AT TIME ZONE 'Africa/Casablanca')::date"),
      respond: () => [snapshotRow({ action_id: 'past', date_rappel: '2026-10-05' })],
    }]));

    const res = await request(buildApp()).get('/api/erp/alerts?historique=true').set('Authorization', authHeader(USERS.commercialA));

    expect(res.status).toBe(200);
    expect(res.body.rappels).toEqual([]);
    expect(res.body.rappelsPasses).toEqual([expect.objectContaining({ action_id: 'past', date_rappel: '2026-10-05' })]);
    const [sql, params] = db.query.mock.calls.find(([sql]) => sql.includes('JOIN erp_actions a ON'));
    expect(sql).toContain('REGEXP_REPLACE');
    expect(params).toContain(USERS.commercialA.id);
  });
});

describe('GET /api/erp/notifications', () => {
  it('keeps past reminder notifications visible while excluding them from the unread count', async () => {
    db.query.mockImplementation(fakeQueryImpl([{
      match: (sql) => sql.includes('FROM notifications'),
      respond: () => [
        { id: 'today', titre: 'Nouvelle relance', lu: false, a_compter: true },
        { id: 'past', titre: 'Nouvelle relance', lu: false, a_compter: false },
        { id: 'other', titre: 'Nouvelle action', lu: false, a_compter: true },
      ],
    }]));

    const res = await request(buildApp()).get('/api/erp/notifications').set('Authorization', authHeader(USERS.commercialA));

    expect(res.status).toBe(200);
    expect(res.body.notifications.map(({ id }) => id)).toEqual(['today', 'past', 'other']);
    expect(res.body.unreadCount).toBe(2);
    const [sql, params] = db.query.mock.calls.find(([sql]) => sql.includes('FROM notifications'));
    expect(sql).toContain("NOT lu AND (titre <> 'Nouvelle relance'");
    expect(sql).toContain("(date_creation AT TIME ZONE 'Africa/Casablanca')::date >= (NOW() AT TIME ZONE 'Africa/Casablanca')::date");
    expect(params).toEqual([USERS.commercialA.id]);
  });
});

describe('PATCH /api/erp/impayes/:id/statut', () => {
  it("blocks a commercial from changing another's ERP dossier status", async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialB.id }] }])
    );
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ statut: 'Régularisé - OK' });
    expect(res.status).toBe(403);
  });

  it('blocks a commercial from changing status on an unassigned ERP dossier', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [] }])
    );
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ statut: 'Régularisé - OK' });
    expect(res.status).toBe(403);
  });

  it('allows the assigned commercial to change their own ERP dossier status', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialA.id }] },
        { match: (sql) => sql.includes('INSERT INTO erp_dossier_suivi (erp_voucher_id, statut)'), respond: () => [{ erp_voucher_id: 42, statut: 'Régularisé - OK' }] },
      ])
    );
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ statut: 'Régularisé - OK' });
    expect(res.status).toBe(200);
  });

  it('allows the ERP-named commercial to change an unassigned dossier status', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: null, erp_commercial_nom: 'COMM A' }] },
        { match: (sql) => sql.includes('INSERT INTO erp_dossier_suivi (erp_voucher_id, statut)'), respond: () => [{ erp_voucher_id: 42, statut: 'Contentieux' }] },
      ])
    );
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ statut: 'Contentieux' });
    expect(res.status).toBe(200);
  });

  it('blocks lecture_seule from changing status', async () => {
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.lecture))
      .send({ statut: 'Régularisé - OK' });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/erp/impayes/:id/actions', () => {
  it("blocks a commercial from commenting on another's ERP dossier", async () => {
    db.query.mockImplementation(
      fakeQueryImpl([{ match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialB.id }] }])
    );
    const res = await request(buildApp())
      .post('/api/erp/impayes/erp-42/actions')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ contenu: 'hello' });
    expect(res.status).toBe(403);
  });

  it('allows the assigned commercial to comment on their own ERP dossier', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialA.id }] },
        { match: (sql) => sql.includes('INSERT INTO erp_actions'), respond: () => [{ id: 'a1', erp_voucher_id: 42 }] },
        { match: (sql) => sql.includes('SELECT a.*'), respond: () => [{ id: 'a1', erp_voucher_id: 42, auteur_nom: 'CommA' }] },
      ])
    );
    const res = await request(buildApp())
      .post('/api/erp/impayes/erp-42/actions')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ contenu: 'hello' });
    expect(res.status).toBe(201);
  });

  it('emails the assigned commercial for their own comment, including a contentieux dossier', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialA.id }] },
        { match: (sql) => sql.includes('INSERT INTO erp_actions'), respond: () => [{ id: 'a1', erp_voucher_id: 42, contenu: 'Point contentieux', type_action: 'commentaire' }] },
        { match: (sql) => sql.includes('SELECT a.*'), respond: () => [{ id: 'a1', erp_voucher_id: 42, auteur_nom: USERS.commercialA.nom }] },
        { match: (sql) => sql.includes('SELECT v.*, s.statut AS suivi_statut'), respond: () => [snapshotRow({ suivi_statut: 'Contentieux' })] },
        { match: (sql) => sql.includes('SELECT id, nom, email FROM users WHERE id'), respond: () => [USERS.commercialA] },
      ])
    );

    const res = await request(buildApp())
      .post('/api/erp/impayes/erp-42/actions')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ contenu: 'Point contentieux' });

    expect(res.status).toBe(201);
    expect(mailer.sendCommercialActionNotification).toHaveBeenCalledWith(
      expect.objectContaining({ commercial: expect.objectContaining({ email: USERS.commercialA.email }) })
    );
  });

  it('stores an optional calendar deadline with the action', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes('SELECT s.commercial_id, v.erp_commercial_nom'), respond: () => [{ commercial_id: USERS.commercialA.id }] },
        { match: (sql) => sql.includes('INSERT INTO erp_actions'), respond: () => [{ id: 'a1', erp_voucher_id: 42 }] },
        { match: (sql) => sql.includes('SELECT a.*'), respond: () => [{ id: 'a1', erp_voucher_id: 42, date_rappel: '2026-10-15' }] },
      ])
    );
    const res = await request(buildApp())
      .post('/api/erp/impayes/erp-42/actions')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ contenu: 'Rappeler le client', type_action: 'relance', date_rappel: '2026-10-15' });

    expect(res.status).toBe(201);
    const insert = db.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO erp_actions'));
    expect(insert[1][4]).toBe('2026-10-15');
  });

  it('blocks lecture_seule from adding actions', async () => {
    const res = await request(buildApp())
      .post('/api/erp/impayes/erp-42/actions')
      .set('Authorization', authHeader(USERS.lecture))
      .send({ contenu: 'hello' });
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/erp/impayes/:id/reaffecter', () => {
  it('blocks a commercial from reassigning ERP dossiers', async () => {
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/reaffecter')
      .set('Authorization', authHeader(USERS.commercialA))
      .send({ commercial_id: USERS.commercialB.id });
    expect(res.status).toBe(403);
  });

  it('allows admin to reassign', async () => {
    db.query.mockImplementation(
      fakeQueryImpl([
        { match: (sql) => sql.includes("role = 'commercial'"), respond: () => [{ id: USERS.commercialB.id }] },
        { match: (sql) => sql.includes('INSERT INTO erp_dossier_suivi (erp_voucher_id, commercial_id)'), respond: () => [{ erp_voucher_id: 42, commercial_id: USERS.commercialB.id }] },
      ])
    );
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/reaffecter')
      .set('Authorization', authHeader(USERS.admin))
      .send({ commercial_id: USERS.commercialB.id });
    expect(res.status).toBe(200);
  });

  it('rejects a non-UUID commercial_id', async () => {
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/reaffecter')
      .set('Authorization', authHeader(USERS.admin))
      .send({ commercial_id: 'not-a-uuid' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/erp/impayes — query validation', () => {
  it('rejects a non-numeric montant_min', async () => {
    const res = await request(buildApp()).get('/api/erp/impayes?montant_min=abc').set('Authorization', authHeader(USERS.admin));
    expect(res.status).toBe(400);
  });

  it('applies montant_min=0 as a real filter instead of silently dropping it', async () => {
    db.query.mockImplementation(fakeQueryImpl([{ match: (sql) => sql.includes('SELECT COUNT(*)'), respond: () => [{ count: '0' }] }]));
    await request(buildApp()).get('/api/erp/impayes?montant_min=0').set('Authorization', authHeader(USERS.admin));
    const call = db.query.mock.calls.find(([sql]) => sql.includes('SELECT COUNT(*)'));
    expect(call[0]).toContain('v.montant >=');
    expect(call[1]).toContain(0);
  });
});

describe('PATCH /api/erp/impayes/:id/statut — body validation', () => {
  it('rejects an empty statut', async () => {
    const res = await request(buildApp())
      .patch('/api/erp/impayes/erp-42/statut')
      .set('Authorization', authHeader(USERS.admin))
      .send({ statut: '' });
    expect(res.status).toBe(400);
  });
});
