# Real downtown Calgary footprints and heights (OpenStreetMap), rearranged along the drive.
import json,math,re,random,sys
from shapely.geometry import Polygon,box
from shapely import affinity
from shapely.ops import unary_union
S,P=sys.argv[1:3]; random.seed(12)
els=json.load(open(S+'/assets/osm.json'))['elements']
ky=111320; kx=ky*math.cos(math.radians(51.045)); ang=math.radians(2.4)
def num(s):
    m=re.match(r'[0-9.]+',s or ''); return float(m[0]) if m else None
B=[]; seen=set()
for e in els:
    t=e.get('tags',{})
    if 'geometry' not in e or not('building' in t or 'building:part' in t): continue
    h=num(t.get('height')) or (num(t.get('building:levels')) or 0)*3.6
    if h<7 or t.get('building:min_level') or (e['geometry'][0]!=e['geometry'][-1]): continue
    # west is ahead (d), north is right (x)
    pts=[((p['lat']-51.046)*ky,-(p['lon']+114.07)*kx) for p in e['geometry']]
    g=Polygon(pts)
    if not g.is_valid: g=g.buffer(0)
    if g.geom_type!='Polygon' or g.area<250: continue
    g=affinity.rotate(g,math.degrees(ang) if False else 2.4,origin=(0,0)).simplify(.45 if t.get('name')=='The Bow' else .9)
    B.append(dict(n=t.get('name',''),h=h,g=Polygon(g.exterior)))
def find(n): return max((b for b in B if b['n']==n),key=lambda b:b['h'])
# name: (d, lat, style, colour)
LAND={'The Bow':(610,-150,4,'#8fa6b8'),'Brookfield Place':(505,-88,0,'#7d97ad'),'Bankers Hall West Tower':(395,-78,2,'#b9a988'),'Bankers Hall East Tower':(395,-134,2,'#aab0b6'),
 'Eighth Avenue Place East':(560,118,0,'#6d8699'),'Eighth Avenue Place West':(630,150,0,'#6d8699'),'Suncor Energy Centre - West':(700,-110,2,'#7a4238'),'Suncor Energy Centre - East':(760,-130,2,'#7a4238'),
 'TC Energy Tower':(330,132,1,'#a89f92'),'Western Canadian Place - North Tower':(500,175,0,'#5f7684'),'Centennial Place - East Tower':(720,120,0,'#87a0ae'),'Fifth Avenue Place - East':(840,-150,0,'#4c6272'),
 'Home Oil Tower':(330,-130,1,'#8f8a80'),'Shell Centre':(860,150,2,'#8b8f94')}
out=[]; used=set(); placed=[]
def add(b,d,lat,style,col,turn=0):
    g=b['g']; c=g.envelope.centroid; g=affinity.translate(g,-c.x,-c.y)
    if turn: g=affinity.rotate(g,turn,origin=(0,0))
    p=list(g.exterior.coords)[:-1]
    if Polygon(p).exterior.is_ccw is False: p=p[::-1]
    out.append(dict(n=b['n'],h=round(b['h'],1),d=round(d,1),x=round(lat,1),s=style,c=col,p=[int(round(v*10)) for q in p for v in q]))
    used.add(id(b)); placed.append(affinity.translate(g,lat,d))
names={b['n'] for b in B}
for n,(d,lat,s,c) in LAND.items():
    if n not in names: print('missing',n); continue
    add(find(n),d,lat,s,c)
CONC=['#8d877c','#a39c8f','#77736c','#6f7378','#94897a']; BRICK=['#6a3a2c','#7b4a38','#8a6b52','#5b3630','#a08a6c']; GL=['#6b8496','#5a7280','#7f97a6','#4d6470','#8195a0']
def style(h):
    r=random.random()
    if h<26: return (3,random.choice(BRICK)) if r<.6 else (1,random.choice(CONC))
    if h<70: return (1,random.choice(CONC)) if r<.45 else (2,random.choice(CONC)) if r<.75 else (0,random.choice(GL))
    return (0,random.choice(GL)) if r<.55 else (2,random.choice(CONC)) if r<.85 else (1,random.choice(CONC))
def dims(b): a=b['g'].bounds; return a[2]-a[0],a[3]-a[1]
BLOCKS=[(-95,-8),(12,112),(132,235)]
for side in(-1,1):
    inner=15.5
    for row,(lo,hi,dep) in enumerate([(13,62,42),(60,175,52)]):
        for a,z in BLOCKS:
            d=a
            while d<z-14:
                pool=[b for b in B if id(b) not in used and lo<=b['h']<=hi and dims(b)[0]<dep and 14<dims(b)[1]<=z-d and b['g'].area/(dims(b)[0]*dims(b)[1])>.72]
                if not pool: break
                pool.sort(key=lambda b:-dims(b)[1]); b=random.choice(pool[:18]); w,l=dims(b)
                lat=side*(inner+w/2+(random.random()*1.2 if row==0 else 0)); s,c=style(b['h'])
                add(b,d+l/2,lat,s,c,0); d+=l+random.choice([.6,.6,4])
        inner+=dep+6
# the rest of downtown, thinning out
rest=sorted([b for b in B if id(b) not in used and b['h']>38 and max(dims(b))<75],key=lambda b:-b['h'])[:70]
for b in rest:
    for t in range(60):
        d=260+random.random()**1.4*640; lat=random.choice([-1,1])*(72+random.random()*230); w,l=dims(b)
        q=box(lat-w/2-6,d-l/2-6,lat+w/2+6,d+l/2+6)
        if abs(lat)-w/2<62 or any(q.intersects(p) for p in placed): continue
        s,c=style(b['h']); add(b,d,lat,s,c); break
json.dump(out,open(P+'/city.json','w'),separators=(',',':'))
import os; print(len(B),len(out),sum(len(o['p'])//2 for o in out),os.path.getsize(P+'/city.json'))
