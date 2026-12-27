import sys,math,io,urllib.request,os
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
S,P=sys.argv[1:3]; Z=12;n=2**Z
def px(lon,lat): return ((lon+180)/360*n*256,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n*256)
lat0,lat1=50.885,51.215; lonE,lonW=-115.06,-115.36
x0,y1=px(lonW,lat0); x1,y0=px(lonE,lat1)
tx0,tx1,ty0,ty1=[int(v//256) for v in(x0,x1,y0,y1)]
big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for i in range(tx0,tx1+1):
    for j in range(ty0,ty1+1):
        b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{i}/{j}.png').read()
        a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(float)
        big[(j-ty0)*256:(j-ty0+1)*256,(i-tx0)*256:(i-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
H,W=512,1536
# columns: south to north (left to right when facing west); rows: far (west) to near (east)
r=np.linspace(0,1,H); c=np.linspace(0,1,W)
X=(x0+(x1-x0)*r)[:,None]-tx0*256+np.zeros((1,W)); Y=(y1+(y0-y1)*c)[None,:]-ty0*256+np.zeros((H,1))
h=map_coordinates(big,[Y,X],order=1)
print(h.min(),h.max(),h[-1].mean(),big.shape)
w_m=(lat1-lat0)*111320; d_m=(lonW-lonE)*-111320*math.cos(math.radians(51.05)); print('metres',w_m,d_m)
lo,hi=1300,3000
k=np.clip((h-lo)/(hi-lo),0,1)
Image.fromarray((k*255).round().astype('uint8')).resize((512,192),Image.LANCZOS).save(P+'/rockies-height.png')
e=1.0
gx=np.gradient(h,axis=1)/(w_m/W)*1.5; gz=np.gradient(h,axis=0)/(d_m/H)*1.5
nn=np.stack([-gx,np.ones_like(h),-gz],-1); nn/=np.linalg.norm(nn,axis=-1,keepdims=True)
# r: x, g: z, b: height
im=np.stack([nn[...,0]*.5+.5,nn[...,2]*.5+.5,k],-1); Image.fromarray((im*255).round().astype('uint8')).save(P+'/rockies.webp',quality=82)
L=np.clip((nn*np.array([.5,.5,.6])).sum(-1),0,1); Image.fromarray((L*255).astype('uint8')).save(S+'/out/dem.png')
