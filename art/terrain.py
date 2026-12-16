from PIL import Image
import numpy as np, pathlib, math, requests, concurrent.futures, time, os
from io import BytesIO
import json,base64,tempfile
cache=pathlib.Path(tempfile.gettempdir())/'dawn-terrarium-12'
cache.mkdir(exist_ok=True)
def fetch(tile):
 x,y=tile
 p=cache/f'{x}_{y}.png'
 if not p.exists():
  for i in range(4):
   try:
    u=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png'
    res=requests.get(u,timeout=10);res.raise_for_status()
    Image.open(BytesIO(res.content)).load();p.write_bytes(res.content);break
   except Exception as e:print('retry',str(e)[:170],flush=True)
 return tile,np.array(Image.open(p).convert('RGB')).astype(float)
def load(name,lat,lon,theta,scale,off):
 a=math.radians(theta)
 x,z=np.meshgrid(np.arange(-288,289),np.arange(-176,177))
 z=z-off
 rad=6378137.
 phi=lat+np.degrees((-x*math.sin(a)+z*math.cos(a))*scale/rad)
 lam=lon+np.degrees((-x*math.cos(a)-z*math.sin(a))*scale/(rad*math.cos(math.radians(lat))))
 u=(lam+180)/360*2**20-.5
 v=(1-np.arcsinh(np.tan(np.radians(phi)))/math.pi)*2**19-.5
 i0=int(u.min()//256);j0=int(v.min()//256);w=int((u.max()+1)//256)-i0+1;h=int((v.max()+1)//256)-j0+1
 ts=[(i,j) for j in range(j0,j0+h) for i in range(i0,i0+w)]
 tile=np.zeros((256*h,256*w))
 with concurrent.futures.ThreadPoolExecutor(6) as ex:
  for (i,j),im in ex.map(fetch,ts):
   tile[(j-j0)*256:(j-j0+1)*256,(i-i0)*256:(i-i0+1)*256]=im[:,:,0]*256+im[:,:,1]+im[:,:,2]/256-32768
 u-=256*i0;v-=256*j0
 x=u.astype(int);y=v.astype(int);dx=u-x;dy=v-y
 elev=(1-dx)*(1-dy)*tile[y,x]+dx*(1-dy)*tile[y,x+1]+dy*(1-dx)*tile[y+1,x]+dx*dy*tile[y+1,x+1]
 print(name,elev.min(),elev.max(),len(ts))

 # Coast is the seaward edge of land, smoothed across nine grid columns.
 edge=np.where(elev>1.1,np.arange(-176,177)[:,None],-176).max(axis=0)
 coast=np.convolve(np.pad(edge,4,mode="edge"),np.ones(9)/9,mode='valid')
 q=np.clip(np.rint(elev*4),0,65535).astype('<u2')
 return dict(id=name, meters=scale, coast=coast.round(2).tolist(), relief=base64.b64encode(q.tobytes()).decode())
if __name__=='__main__':
 fields=[
  load('omaha',49.36965,-.882,-27,18,25),
  load('anzac',40.246,26.2788,104,12,22),
  load('marathon',38.128,23.994,-137,15,-18)]
 for n,field in enumerate(fields,start=4):
  p=pathlib.Path(__file__).resolve().parent.parent/'maps'/f'{n:02}-{field["id"]}.json'
  data=json.loads(p.read_text(encoding='utf-8'))
  for key in ('meters','coast','relief'):data[key]=field[key]
  p.write_text('{\n'+',\n'.join('  '+json.dumps(k)+': '+json.dumps(v,ensure_ascii=False) for k,v in data.items())+'\n}\n',encoding='utf8')
