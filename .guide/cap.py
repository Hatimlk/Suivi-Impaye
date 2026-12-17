from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse,unquote
root=Path('frontend/dist')
def route(r):
 p=unquote(urlparse(r.request.url).path).lstrip('/')
 f=root/p
 if f.is_file():return r.fulfill(path=f)
 if p.endswith('auth/me'):return r.fulfill(json=dict(id='demo',nom='Compte démo',role='commercial',email='demo@example.com'))
 if 'api/' in p:return r.fulfill(json=dict(rappels=[],contentieux=[],data=[],notifications=[],dossiers=[],total=0))
 if r.request.resource_type=='document':return r.fulfill(path=root/'index.html')
 r.abort()
with sync_playwright() as w:
 b=w.chromium.launch()
 for ios in [False,True]:
  pg=b.new_page(**w.devices['iPhone 13' if ios else 'Pixel 5'],service_workers='block')
  pg.route('**/*',route)
  pg.add_init_script("localStorage.setItem('accessToken','demo')")
  pg.on('pageerror',lambda e:print(str(e)[:100]))
  pg.goto('https://demo.test/mes-dossiers')
  pg.set_default_timeout(3500)
  pg.get_by_label('Ouvrir le menu du compte').click()
  if not ios:pg.evaluate("window.dispatchEvent(new Event('beforeinstallprompt'))")
  btn=pg.get_by_text("Installer l'application",exact=True)
  btn.wait_for()
  print(btn.bounding_box())
  if ios:
   btn.click()
   pg.get_by_text('Installer sur iPhone / iPad').wait_for()
  pg.screenshot(path='.guide/'+('ios' if ios else 'android')+'.png',scale='device',animations='disabled')
  pg.screenshot(path='.guide/'+('i' if ios else 'a')+'.png',scale='css',animations='disabled')

