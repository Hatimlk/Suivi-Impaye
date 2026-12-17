from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor as col
from reportlab.lib.utils import ImageReader
from PIL import Image
for k,f in [('r','segoeui'),('b','segoeuib')]:fm.registerFont(TTFont(k,'C:/Windows/Fonts/'+f+'.ttf'))
W,H=595,842
c=canvas.Canvas('Guide-installation-PROGAD.pdf',pagesize=(W,H))
c.setTitle('Installer Suivi Impayé sur mobile | PROGAD')
navy='#132e53';blue='#2553a1';muted='#48617d';teal='#007665'
def box(x,y,w,h,color,rad=10,outline=False):
 c.setFillColor(col(color));c.setStrokeColor(col(color));c.setLineWidth(1.8);c.roundRect(x,H-y-h,w,h,rad,stroke=outline,fill=not outline)
def txt(x,y,s,size=13,font='r',color=navy):
 c.setFont(font,size);c.setFillColor(col(color));c.drawString(x,H-y,s)
def pic(path,x,y,w,rect=None):
 im=Image.open(path)
 if rect:im=im.crop(rect)
 h=w*im.height/im.width
 c.drawImage(ImageReader(im),x,H-y-h,w,h,mask='auto')
def step(n,y,lines,color):
 box(34,y-16,22,22,color,11);txt(41,y,str(n),12,'b','#ffffff')
 for i,line in enumerate(lines):
  txt(65,y+19*i,line,13,'b' if i==0 else 'r')
box(0,0,W,114,'#183969',0)
pic('Assets/pwa/icon-192.png',32,25,64)
txt(112,39,'PROGAD    /    GADIMAT',11,'b','#b7dbff')
txt(111,75,'Installer Suivi Impayé sur mobile',27,'b','#ffffff')
txt(34,159,'Android',23,'b')
txt(135,158,'avec Chrome',15,'r',blue)
step(1,202,['Ouvrez le site dans Chrome','et connectez-vous.'],blue)
step(2,263,['Touchez votre initiale','en haut à droite pour ouvrir','le menu du compte.'],blue)
step(3,340,['Touchez « Installer l’application »','puis confirmez avec « Installer ».'],blue)
box(309,178,254,218,'#e5ebf5',12)
im=Image.open('.guide/android.png');k=im.width/393
pic('.guide/android.png',313,182,246,(0,0,im.width,round(334*k)))
s=246/393
for a,b,d,e in [(330,11,50,50),(103,234,267,40)]:box(313+a*s,182+b*s,d*s,e*s,'#e76211',7,True)
box(33,411,530,39,'#edf4fe',9)
txt(46,435,'Si Chrome propose déjà l’installation, touchez directement « Installer ».',12,'r',blue)
txt(34,498,'iPhone',23,'b')
txt(121,497,'avec Safari',15,'r',teal)
step(1,539,['Ouvrez le site dans Safari.'],teal)
step(2,587,['Touchez « Partager ».','Si le bouton est masqué, ouvrez','d’abord le menu « … ».'],teal)
step(3,668,['Faites défiler la liste et touchez','« Sur l’écran d’accueil ».'],teal)
step(4,727,['Touchez « Ajouter ».','Si « Ouvrir comme app web » est','proposé, activez-le avant l’ajout.'],teal)
box(309,518,254,247,'#f0f5f6',12)
pic('.guide/apple7.png',327,532,218,(119,391,394,508))
box(338,550,193,37,teal,8,True)
pic('.guide/apple11.png',325,636,220,(32,675,446,850))
box(330,694,208,29,teal,7,True)
txt(334,749,'Menus Safari  ·  Assistance Apple',10,'r',muted)
c.linkURL('https://support.apple.com/fr-fr/guide/iphone/iph42ab2f3a7/ios',(321,H-759,551,H-732))
box(0,789,595,53,'#edf4fe',0)
pic('Assets/pwa/icon-192.png',34,800,31)
txt(78,820,'Pour ouvrir l’application, touchez l’icône Suivi Impayé sur votre téléphone.',12.5,'b',navy)
c.save()

