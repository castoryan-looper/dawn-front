"""Generate offline maps with water, street bearings, terrain and model anchors.
Run city_data.py once first. See maps/CITIES.md for sources and limitations.
"""
from concurrent.futures import ProcessPoolExecutor
import json
import math
from pathlib import Path

import mapbox_vector_tile
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely import LineString, clip_by_rect, line_merge, MultiLineString

from city_catalog import FIELDS, PLACES, PROFILES
from city_data import AREAS, CACHE, project, tiles, vector_path
from theaters import X, Z, connections, pack, point

# Manually prioritise a few key crossings. Other spans follow bridge evidence
# in the transportation layer and the topology of the sampled land.
CROSSINGS = {
    39:[(-73.997,40.706),(-73.958,40.756),(-74.02,40.73)],
    40:[(2.306,48.863),(2.342,48.857),(2.368,48.846)],
    41:[(13.377,52.522),(13.411,52.515)],
    42:[(-.0754,51.5055),(-.1217,51.5008),(-.088,51.508)],
    44:[(44.38,33.32),(44.411,33.29)],
    45:[(31.23,30.045),(31.205,30.014)],
    46:[(43.14,36.34),(43.135,36.37)],
    48:[(121.488,31.246),(121.5,31.24)],
    51:[(126.96,37.514),(126.931,37.532)],
    53:[(29.036,41.045),(28.973,41.02)],
    54:[(-122.4785,37.8199),(-122.37,37.802)],
    55:[(37.623,55.749),(37.608,55.745)]
}
PRIORITY = {"motorway":0,"trunk":0,"primary":0,"secondary":1,"tertiary":1,"minor":2}
# Map-specific objectives relative to map centre in game cells.
HUB = [(-350,-856),(-32,432),(20,212),(-466,-80),(64,282),(-123,204),
       (170,69),(-507,359),(-229,45),(635,-60),(-235,39),(95,-230),
       (700,794),(164,368),(-262,-109),(-496,177),(923,-132),(460,-136),
       (-188,103),(-174,74)]


def xy(i,lon,lat):
    x,y = project(i,lon,lat)
    return round((x-.5)*4608),round((y-.5)*2816)


def grid(p):
    return p[0]/16+144,p[1]/16+88


def vectors(i):
    links, streams, targets, seen = [[],[],[]], [], [], set()
    for key,(x,y,width) in tiles(i):
        blob = mapbox_vector_tile.decode(vector_path(key).read_bytes(),
                   default_options={"y_coord_down":True})
        for layer in ("transportation","waterway"):
            if layer not in blob:
                continue
            scale = width/blob[layer]["extent"]
            for feat in blob[layer]["features"]:
                prop = feat["properties"]
                group = prop.get("class")
                river = layer=="waterway"
                if river:
                    if group!="river" or i in (43,56,57):
                        continue
                elif group not in PRIORITY or prop.get("ramp") or prop.get("brunnel")=="tunnel":
                    continue
                geom=feat["geometry"]
                if geom["type"] not in ("LineString","MultiLineString"):
                    continue
                lines = geom["coordinates"]
                if geom["type"]=="LineString":
                    lines=[lines]
                for pts in lines:
                    p=[(x+a*scale,y+b*scale) for a,b in pts]
                    if len(p)<2: continue
                    box=(max(-2304,x),max(-1408,y),min(2304,x+width),min(1408,y+width))
                    segment=clip_by_rect(LineString(p),*box)
                    if segment.is_empty: continue
                    for part in getattr(segment,'geoms',[segment]):
                        path=list(dict.fromkeys((round(a),round(b)) for a,b in part.coords))
                        if len(path)<2: continue
                        token=tuple(path)
                        if token in seen: continue
                        seen.add(token)
                        if river:
                            streams.append(path)
                        else:
                            rank=PRIORITY[group]
                            # Historic farm maps do not inherit today's motorway network.
                            if i in (56,57) and (rank==2 or group=="motorway"): continue
                            if prop.get("brunnel")=="bridge":
                                targets.append(grid(part.interpolate(.5,normalized=True).coords[0]))
                            links[rank].append(path)
    # Merge chopped segments at degree-two endpoints. Spread low-priority
    # detail across districts before spending the remaining vertex budget.
    selection=[]
    used={}
    for rank,items in enumerate(links):
        if not items: continue
        lines=line_merge(MultiLineString(items))
        for r in getattr(lines,'geoms',[lines]):
            length=r.length
            if length<(10,17,26)[rank]: continue
            line=list(r.simplify(2.6+rank*1.2,preserve_topology=False).coords)
            if len(line)<2: continue
            mid=r.interpolate(.5,normalized=True)
            cell=(int((mid.x+2304)/92),int((mid.y+1408)/92))
            score=(3.4,2.3,1.32)[rank]*math.log(1+length)
            selection.append((score,cell,rank,[[int(a),int(b)] for a,b in line]))
    selection.sort(reverse=True)
    scored=[]
    for score,cell,rank,path in selection:
        n=used.get(cell,0)
        used[cell]=n+1
        scored.append((score/(1+n*.25),rank,path))
    roads=[]
    remaining=8400
    for _,rank,path in sorted(scored,reverse=True):
        if len(path)>min(remaining,400): continue
        if remaining<2 or len(roads)>=3200: break
        remaining-=len(path)
        roads.append((rank,path))
    roads.sort()
    return roads,streams,targets


def make(i):
    name,en,region,date,kind,profile,tint,main,bonus,intro,en_text=FIELDS[i-38].split("|")
    h=np.load(CACHE/f'dem-{i}.npy')
    cover=np.load(CACHE/f'cover-{i}.npy')
    roads,streams,targets=vectors(i)
    rng=np.random.default_rng(71023+i)
    land=cover!=80
    # Remove single pixel noise, then join river segments where the raster
    # sampling would otherwise turn a narrow watercourse into a land bridge.
    sea=~land
    labels,n=nd.label(sea)
    sea &= np.bincount(labels.ravel())[labels]>=5
    net=Image.new("L",(289,177))
    pen=ImageDraw.Draw(net)
    for path in streams:
        if i in (38,49,50,54) and len(path)<4: continue
        pen.line([tuple(round(v) for v in grid(p)) for p in path],fill=1,width=1)
    sea |= np.array(net)>0
    if i==39:
        # Keep the small island visible at the chart's 16-cell resolution.
        u,v=grid(xy(i,-74.0445,40.68925))
        sea[(X-u)**2+(Z-v)**2<2.8]=False
    land=~sea
    h=nd.gaussian_filter(h,.72)
    low,high=np.percentile(h[land],[2,98])
    relief=np.clip((h-low)/max(40,high-low),0,1)
    strength={43:245,49:205,51:186,54:163,56:109,57:112}.get(i,min(115,max(24,high-low)))
    height=relief*strength
    if i==43:
        # Keep passes through the real high ground along mountain roads.
        for _,line in roads: pen.line([grid(p) for p in line],fill=2,width=3)
        height=np.minimum(height,130+12*nd.distance_transform_edt(np.array(net)!=2))
    height[sea]=0
    shore=nd.distance_transform_edt(land)
    coast=np.where(land,shore-.5,.5-nd.distance_transform_edt(sea))
    anchors=[grid(xy(i,*p)) for p in CROSSINGS.get(i,[])]
    seen=set()
    for x,z in sorted(targets,key=lambda p: math.hypot(p[0]-144,p[1]-88)):
        cell=(int(x/14),int(z/14))
        if cell in seen or not(2<x<286 and 2<z<174): continue
        if shore[round(z),round(x)]>1: continue
        seen.add(cell)
        if len(anchors)<12:anchors.append((x,z))
    playable,bridges=connections(land,height,anchors)
    if len(bridges)>32: raise ValueError((name,len(bridges)))
    def nearest(mask,pos):
        x,z=pos
        assert mask.any(),(name,pos)
        b,a=np.unravel_index(np.argmin(np.where(mask,(X-x)**2+(Z-z)**2,np.inf)),X.shape)
        return int(a),int(b)
    field=playable & (X>5)&(X<283)&(Z>5)&(Z<171)&(nd.distance_transform_edt(height<199)>3)
    open_terrain=(shore>=2)&(height<197)
    for x,z,d,r,w in bridges:
        dx,dz=np.abs((X-144)*16-x),np.abs((Z-88)*16-z)
        field &= (dx>(r+42 if not d else 24)) | (dz>(r+42 if d else 24))
        open_terrain &= (dx>(r+14 if not d else 14)) | (dz>(r+14 if d else 14))
    sights=[]
    offsets=[]
    for model,label,eng,lon,lat,yaw in PLACES[i]:
        a,b=xy(i,lon,lat)
        x,z=grid((a,b))
        mask=open_terrain & (playable if not sights else land)
        if model=="liberty":mask=land
        sx,sz=nearest(mask,(x,z))
        if math.hypot(sx-x,sz-z)>.8:a,b=point(sx,sz)
        offsets.append(round(math.hypot(a-xy(i,lon,lat)[0],b-xy(i,lon,lat)[1])))
        x,z=grid((a,b))
        field &= ((X-x)**2+(Z-z)**2)>1.45
        open_terrain &= ((X-x)**2+(Z-z)**2)>3
        sights.append([model,label,eng,a,b,yaw])
    spawns,mines,sites=[],[],[]
    dry=field & (shore>=2)
    room=nd.convolve(dry.astype(int),np.ones((7,7),int),mode="constant")>=20
    seats=dry & (shore>=2.8) & room
    nearsea=nd.distance_transform_edt(~(sea & (nd.distance_transform_edt(sea)>2)))
    # The first player can see the signature landmark immediately. Preserve
    # room for a refinery and two deposits on every front, including inland ones.
    spacing=np.full(X.shape,1e6)
    for j in range(8):
        if not j:
            sx,sz=grid(sights[0][3:5])
            x,z=nearest(seats,(sx+.48,sz+1.02))
        elif j==1:
            x,z=nearest(seats,(144+(95 if x<144 else -95),88+(38 if z<88 else -38)))
        else:
            options=seats
            if j in (2,3,4,5) and i not in (43,56,57):
                shoreseats=dry & room & (spacing>=23)&(shore==2)&(nearsea<5)
                if shoreseats.any():options=shoreseats
            score=spacing*rng.uniform(.77,1,X.shape)
            z,x=map(int,np.unravel_index(np.argmax(score*options),X.shape))
        spacing=np.minimum(spacing,np.hypot(X-x,Z-z))
        seats &= spacing>22
        dry &= spacing>5
        a,b=point(x,z)
        if shore[z,x]==2:
            for dx,dz in ((0,1),(1,0),(0,-1),(-1,0)):
                if not land[z+dz*2,x+dx*2]:
                    a+=dx*9;b+=dz*9;break
        spawns.append([a,b])
        options=[]
        for dx in range(-3,4):
            for dz in range(-3,4):
                u,v=point(x+dx,z+dz)
                if field[z+dz,x+dx] and shore[z+dz,x+dx]>=2 and math.hypot(a-u,b-v)>17 and all(math.hypot(u-k,v-l)>19 for _,_,_,k,l,_ in sights):
                    options.append([u,v])
        for radius in (24,38):
            u,v=min(options,key=lambda p:abs(math.dist([a,b],p)-radius)+(max(0,44-math.dist(p,mines[-1][:2])) if radius==38 else 0))
            mines.append([u,v,"gold"])
    def put(p,k):
        nonlocal dry
        x,z=nearest(dry,p)
        dry &= ((X-x)**2+(Z-z)**2)>14
        if k in ("gold","diamond"):mines.append([*point(x,z),k])
        else:sites.append([k,*point(x,z)])
    center=grid(HUB[i-38])
    put(center,main)
    for dx,dz in ((-4,2),(5,-1),(1,-6)):
        put((center[0]+dx,center[1]+dz),"diamond")
    for j,(x,z,d,r,w) in enumerate(bridges[:12]):
        put(grid((x+(1-d)*(r+50),z+d*(r+50))),("hospital","airfield","refinery")[j%3])
        put(grid((x-(1-d)*(r+54),z-d*(r+54))),"diamond")
    while len(sites)<24:
        put((rng.integers(11,276),rng.integers(10,166)),("hospital","airfield","refinery")[len(sites)%3])
    while len(mines)<49:
        put((rng.integers(11,276),rng.integers(10,166)),"gold" if len(mines)%4 else "diamond")
    obj=dict(format="dawn-map/1",id=f"{i}-{AREAS[i][0]}",name=name,location=region,date=date,
        description=intro,theme=2 if i in (44,45,46,47) else 1 if i==55 else 0,seed=71023+i,
        size=[4608,2816],meters=round(AREAS[i][3]*1000/4608,4),
        theater=dict(kind=kind,tint=tint,landmark=bonus,spans=bridges,
        coast=pack(np.clip(np.rint(coast*16),-127,127).astype("i1")),height=pack(np.rint(height).astype("u1"))),
        landCover=pack(cover),spawns=spawns,facilities=sites,mines=mines,groves=[],
        roads=[r for _,r in roads],city=dict(style=profile,ranks=[rank for rank,_ in roads],sights=sights))
    assert profile in PROFILES
    text=json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    path=Path(__file__).resolve().parents[1]/'maps'/(obj['id']+'.json')
    path.write_text(text+'\n',encoding='utf8')
    print(i,profile,len(text),len(roads),'bridges',len(bridges),'offsets',offsets,'start',round(math.dist(spawns[0],sights[0][3:5])),flush=True)


if __name__=="__main__":
    import sys
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(make,[int(n) for n in sys.argv[1:]] or AREAS))
