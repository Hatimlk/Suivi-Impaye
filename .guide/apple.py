import requests,bs4,io,concurrent.futures
from PIL import Image
s=bs4.BeautifulSoup(requests.get('https://support.apple.com/fr-fr/guide/iphone/iph42ab2f3a7/ios',timeout=15).content,'html.parser')
def fetch(pair):
 n,u=pair
 if not u.startswith('https://ipcdn-web.apple.com/'):return
 im=Image.open(io.BytesIO(requests.get(u,timeout=12).content))
 if im.width>220:
  print(n,u,im.size)
  im.save(f'.guide/apple{n}.png')
with concurrent.futures.ThreadPoolExecutor(6) as ex:list(ex.map(fetch,enumerate(dict.fromkeys(i['src'] for i in s.select('img[src]')))))
