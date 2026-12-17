"""Bake the 24 historical theaters. Python 3, requests, Pillow, numpy, scipy.
Only used for rebuilding map data, never called by the game or npm run build.
Source terrain: Mapzen Terrarium, attribution and alterations in maps/THEATERS.md.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import base64
import json
import tempfile
import math

import numpy as np
import requests
from PIL import Image
from scipy import ndimage as nd

# Centers and approximate survey widths (km). Two atoll layouts are hand drawn.
SURVEYS = {
    14: (40.47, 127.22, 47),
    17: (21.372, -157.976, 20),
    18: (49.342, -0.82, 115),
    19: (42.96, 44.0, 305),
    20: (-51.62, -59.08, 125),
    21: (48.735, 44.54, 55),
    22: (51.39, 36.2, 180),
    23: (30.66, 28.97, 122),
    24: (35.216, 8.743, 48),
    25: (38.167, 15.611, 84),
    26: (40.169, 26.334, 97),
    27: (-9.597, 160.11, 189),
    28: (26.344, 127.812, 63),
    29: (10.892, 125.37, 210),
    30: (1.363, 103.83, 74),
    31: (30.464, 32.382, 94),
    32: (68.438, 17.3, 94),
    33: (50.106, 5.65, 155),
    34: (51.018, 2.434, 50),
    35: (51.922, 5.866, 54),
    36: (37.49, 126.546, 56),
    37: (24.772, 141.321, 10),
}
CACHE = Path(tempfile.gettempdir()) / "dawn-theater-relief-v1"
CACHE.mkdir(exist_ok=True)
Z, X = np.mgrid[:177, :289]


def tile(key):
    zoom, x, y = key
    path = CACHE / f"{zoom}-{x}-{y}.png"
    if not path.exists():
        for attempt in range(4):
            try:
                url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png"
                res = requests.get(url, timeout=18)
                res.raise_for_status()
                Image.open(BytesIO(res.content)).load()
                path.write_bytes(res.content)
                break
            except Exception:
                if attempt == 3:
                    raise
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=float)
    return rgb[:, :, 0] * 256 + rgb[:, :, 1] + rgb[:, :, 2] / 256 - 32768


def survey(idx):
    lat, lon, km = SURVEYS[idx]
    fraction = km / (40075 * math.cos(math.radians(lat)))
    zoom = min(14, round(math.log2(1.65 / fraction)))
    scale = 256 * 2**zoom
    u = scale * (0.5 + lon / 360 + (X - 144) * fraction / 288) - 0.5
    v = scale * (0.5 - math.asinh(math.tan(math.radians(lat))) / math.tau
                 + (Z - 88) * fraction / 288) - 0.5
    x0, y0 = int(u.min() // 256), int(v.min() // 256)
    xs = range(x0, 1 + int((u.max() + 1) // 256))
    ys = range(y0, 1 + int((v.max() + 1) // 256))
    with ThreadPoolExecutor(6) as pool:
        parts = list(pool.map(tile, [(zoom, x, y) for y in ys for x in xs]))
    mosaic = np.block([parts[i:i+len(xs)] for i in range(0, len(parts), len(xs))])
    return nd.map_coordinates(mosaic, [v - y0 * 256, u - x0 * 256], order=1)


# id, title, region, period, terrain class, ground tint, theater, objective, briefing
FIELDS = """
chosin|长津湖|朝鲜半岛|1950|山地|a6bbc7|1|断桥救护所|湖汊把雪谷切成数条支路。沿南麓绕行，或守住湖边医院，逐段推进。
shoals|南海岛礁|南海|架空|海岛|809453|0|双环礁油站|两座环礁各有缺口。抢占礁心油站，再把舰队驶进潟湖，切断对手的增援。
midway|中途岛|中太平洋|1942|海岛|b2ae69|0|沙岛航空站|主岛之间只有窄桥。抢下前沿机场，利用环礁北侧的水道绕到侧翼。
pearl|珍珠港|夏威夷|1941|港湾|658d58|0|福特岛油库|多条港汊汇入狭窄出口。岛上油库能供养舰队，岸上部队也可绕港进攻。
normandy|诺曼底海岸|法国北部|1944|海岸|97a25d|0|滩头空降场|两条河把滩头分成三段。沿海岸争机场，或由内陆桥群迂回。
caucasus|高加索山脉|大高加索|1942–43|山地|999e8e|1|雪线油站|山脊横贯战区，三条主山道可以穿越。抢占中线油站，留意两翼绕行。
falklands|马岛海战|南大西洋|1982|港湾|8a916d|0|圣卡洛斯机场|长海峡两岸分兵。往北争夺跨海通道，或从南方开阔水面调入重舰。
volga|斯大林格勒|伏尔加河|1942–43|河网|a7a396|1|伏尔加油运站|西岸适合沿河纵推，东岸分汊可以包抄。渡口附近的油站值得派步兵守住。
kursk|库尔斯克突出部|东欧平原|1943|陆战|b49b52|0|突出部救护营|河流夹出开阔的装甲走廊。重装部队在中央交锋，轻车可过桥抄后路。
alamein|阿拉曼|埃及北岸|1942|陆战|c6a16b|2|荒漠补给站|北有海岸，南有洼地。沿海推进能得到舰炮支援，穿越沙漠则可直取补给站。
kasserine|凯塞林山口|突尼斯|1943|山地|b78352|2|山口救护站|两道山梁之间的隘口通向后方盆地。先控谷口，再把部队铺开。
messina|墨西拿海峡|西西里岛|1943|海岸|9c9951|0|海峡空降场|海峡北窄南宽。守住北端桥头，用南侧舰队牵制对岸港区。
gallipoli|达达尼尔海峡|加里波利|1915|海岸|a39a64|2|半岛救护所|狭长半岛夹在两片海域之间。双面部署舰船，用医院稳住半岛上的步兵。
guadalcanal|瓜达尔卡纳尔|所罗门群岛|1942–43|海岛|577e44|0|亨德森机场|横穿丛林的河流隔开东西两翼。争取北岸机场，也可沿南岸转移兵力。
okinawa|冲绳岛|西太平洋|1945|海岛|79995e|0|中部航空站|南北两块陆地靠狭腰相连。扼住陆路后，仍要防备从东西海面来的舰队。
leyte|莱特湾|菲律宾|1944|海岛|548953|0|海湾油库|内湾适合封锁，外海留给舰队机动。沿岸争夺油库，向北夺取跨岛通道。
singapore|新加坡海峡|马来半岛|1942|港湾|527c55|0|海峡油站|北侧水道密集，南侧外海开阔。利用跨岛桥投送陆军，舰队从两端夹击。
suez|苏伊士运河|西奈地峡|1973|河网|d1aa74|2|苦湖转运站|长运河与苦湖连成一道屏障。北线可快速渡河，南线争夺湖岸资源。
narvik|纳尔维克|挪威北部|1940|港湾|96acb3|1|峡湾矿运站|海湾深入雪山，支湾可藏舰。陆军沿岸迂回，海军抢先封住矿运站外侧。
ardennes|阿登森林|比利时东南|1944–45|山地|859387|1|林间救护所|山脊和曲流分割林区。步兵可沿谷地据守，装甲部队需寻找侧翼渡口。
dunkirk|敦刻尔克|法国北岸|1940|海岸|8f9c71|0|滩头救护站|海岸斜贯全图，运河切开后方。争夺海滩医院，或从内陆截断桥头通道。
arnhem|阿纳姆桥群|荷兰|1944|河网|869752|0|莱茵空降场|三道河防需要连续突破。桥头机场可以补充步兵，沿河横移可换一处渡口。
inchon|仁川登陆场|朝鲜半岛|1950|港湾|808e58|0|潮汐港油库|西侧岛链遮住港口，东侧内陆纵深充足。争夺潮汐港，再从多座桥头展开。
iwo|硫黄岛|小笠原群岛|1945|海岛|92816a|2|火山前进机场|西南火山和东北高地夹出一条低地。沿黑沙海岸推进，争夺腰部机场。
""".strip().splitlines()


# Objective, first pair's intended positions, bridge targets on opposite banks.
# Slots 3..8 are spread over the remaining connected ground automatically.
FRONTS = {
    14: ((127,96), (106,88),(157,103),[(141,97),(131,63)]),
    15: ((141,77), (112,55),(171,79),[(83,129),(125,62),(161,67),(146,103),(228,107)]),
    16: ((139,104),(116,91),(164,102),[(148,103)]),
    17: ((132,102),(106,111),(161,99),[(130,90),(144,118),(86,90)]),
    18: ((144,88),(115,79),(177,87),[(79,100),(84,144),(211,115),(217,161)]),
    19: ((129,104),(122,81),(142,133),[]),
    20: ((147,57),(112,45),(158,70),[(126,53),(134,41)]),
    21: ((148,83),(139,72),(158,98),[(169,45),(143,88),(107,149),(202,96),(167,122)]),
    22: ((138,87),(111,81),(169,94),[(49,40),(164,42),(237,34),(77,130),(176,132),(264,145)]),
    23: ((143,76),(108,80),(178,76),[]),
    24: ((139,82),(114,60),(160,102),[]),
    25: ((143,52),(122,48),(166,58),[(144,56),(137,69)]),
    26: ((152,74),(128,87),(168,91),[(158,84),(196,54),(120,136)]),
    27: ((139,65),(118,59),(158,57),[(140,69),(150,106)]),
    28: ((130,106),(108,130),(152,93),[]),
    29: ((94,64),(91,46),(91,88),[(91,27),(111,37),(161,57)]),
    30: ((151,58),(130,41),(162,69),[(119,44),(170,58),(204,72)]),
    31: ((150,94),(124,81),(156,104),[(161,27),(136,84),(180,158)]),
    32: ((140,87),(120,78),(137,109),[(133,92),(106,71),(137,120)]),
    33: ((150,96),(126,106),(165,78),[(46,51),(30,91),(92,67),(150,96),(220,133)]),
    34: ((105,84),(83,81),(119,77),[(99,92),(166,86),(170,145)]),
    35: ((141,63),(127,47),(153,79),[(56,77),(144,58),(229,89),(141,117),(72,120),(155,154),(244,151)]),
    36: ((169,81),(153,70),(188,90),[(169,85),(151,37),(166,124),(81,97)]),
    37: ((97,100),(79,121),(116,87),[]),
}



def stroke(width, *points):
    """A chain of round-ended segments, in 16-cell survey pixels."""
    hit = np.zeros(X.shape, bool)
    for (x, z), (u, v) in zip(points, points[1:]):
        a, b = u - x, v - z
        f = np.clip(((X - x) * a + (Z - z) * b) / (a*a + b*b), 0, 1)
        hit |= (X - x - f*a)**2 + (Z - z - f*b)**2 < width**2
    return hit


def oval(x, z, a, b, angle=0):
    ca, sa = math.cos(angle), math.sin(angle)
    return (((X-x)*ca + (Z-z)*sa)/a)**2 + (((Z-z)*ca - (X-x)*sa)/b)**2 < 1


def terrain(i):
    rng = np.random.default_rng(i)
    def noise(scale):
        v = nd.gaussian_filter(rng.standard_normal(X.shape), scale)
        return v / v.std()
    h = survey(i) if i in SURVEYS else noise(8) * 14 + noise(2) * 5
    land = h > .5
    # Preserve recognizable outlines, widen narrow water for ship paths and
    # carve playable corridors through alpine terrain. Game scale is nonlinear.
    if i == 14:
        lake = stroke(5, (78,39),(112,67),(138,73),(143,102),(158,124),(170,139))
        lake |= stroke(6, (120,10),(137,51),(138,79),(171,61),(202,61),(212,42))
        lake |= stroke(3, (150,115),(136,127),(121,146))
        land &= ~lake
    if i == 15:
        # Two flooded reef rims, a central islet chain and three offshore banks.
        land = (oval(81,83,70,46,-.42) & ~oval(79,78,52,31,-.42))
        land &= ~stroke(11,(5,40),(73,82))
        land &= ~stroke(8,(59,91),(75,148))
        land |= oval(206,98,64,39,-.55) & ~oval(204,99,49,25,-.55)
        land &= ~stroke(10,(208,93),(263,128))
        for a in [(143,77,14,12),(139,108,11,7),(151,46,13,9),(193,29,24,9,-.2),
                  (77,78,14,8,-.4),(28,153,18,6,.15),(262,39,14,6,-.4),(222,157,23,6,-.2)]:
            land |= oval(*a)
    if i == 16:
        r = np.hypot((X-140)/121, (Z-88)/74)
        land = (r < 1) & (r > .87) & ((Z < 59) | (X < 31) | (X > 248))
        land &= ~stroke(7,(154,0),(129,52))
        land |= oval(96,110,56,32,-.28) | oval(64,125,19,21)
        land &= ~oval(125,142,40,16,-.2)
        land |= oval(201,111,46,19,.33) | oval(187,99,24,17)
        land |= oval(148,72,14,8,.07) | oval(97,43,18,5,-.3)
    if i == 17:
        land = h > 1.85
        harbor = stroke(11,(154,182),(153,143),(144,118),(126,99),(79,94),(58,63))
        harbor |= oval(133,104,47,24,.42) | oval(91,90,43,14,-.15)
        harbor |= stroke(7,(98,94),(89,60),(64,45)) | stroke(8,(142,100),(155,77),(194,86))
        harbor |= stroke(6,(105,91),(114,59),(129,48)) | oval(207,171,49,20)
        land = (land & ~harbor) | oval(133,102,19,9,.43)
    if i == 18:
        land &= ~stroke(2.3,(87,66),(78,112),(96,128),(76,180))
        land &= ~stroke(1.8,(206,76),(202,105),(222,131),(214,184))
    if i == 19:
        land[:] = True
    if i == 20:
        land &= ~stroke(2.8,(149,39),(127,50),(130,72),(114,95))
    if i == 21:
        land = h > -20
        river = stroke(7,(165,-5),(172,45),(139,92),(120,113),(107,145),(102,181))
        river |= stroke(4,(170,42),(189,60),(207,101),(243,131),(265,180))
        river |= stroke(3,(125,106),(161,125),(200,120),(231,130))
        land &= ~river
    if i == 22:
        land &= ~stroke(2.5,(-5,34),(35,42),(78,38),(97,54),(148,45),(178,42),(214,45),(253,29),(291,32))
        land &= ~stroke(2,(-4,133),(72,135),(107,117),(124,131),(165,122),(183,132),(233,130),(293,157))
    if i == 23:
        land = (h > 0) | (Z > 81)
    if i == 26:
        land &= ~stroke(3,(90,169),(121,144),(154,98),(155,78),(195,55),(235,-4))
    if i == 27:
        land &= ~stroke(1.8,(144,42),(140,68),(155,80),(144,98),(153,142))
    if i == 28:
        land = nd.binary_closing(land, iterations=2)
    if i == 30:
        land &= ~stroke(2.5,(46,119),(61,83),(110,50),(135,42),(171,57),(214,78),(256,102))
    if i == 31:
        land &= ~stroke(3,(174,-5),(159,48),(134,70),(135,105),(152,135),(195,170),(198,182))
        land &= ~oval(149,131,19,34,-.6)
    if i == 32:
        land = h > 25
        land &= ~stroke(7,(-5,101),(60,88),(106,101),(145,92),(169,63))
        land &= ~stroke(4,(101,99),(103,68),(74,54),(69,29))
        land &= ~stroke(4,(129,96),(142,130),(159,140),(191,145))
    if i == 33:
        land &= ~stroke(2.5,(43,-3),(40,20),(55,34),(47,72),(20,99),(27,134),(1,156))
        land &= ~stroke(1.9,(49,68),(81,54),(93,72),(127,70),(152,97),(184,108),(201,137),(240,129),(292,157))
    if i == 34:
        # Below-sea-level polders are protected. Keep the seaward edge only.
        land = Z > np.argmax(nd.gaussian_filter(h,1) > 1.8, axis=0)
        land &= ~stroke(2.5,(87,65),(95,92),(138,99),(169,119),(171,178))
        land &= ~stroke(2,(140,72),(164,88),(221,67),(249,71),(289,47))
    if i == 35:
        land &= ~stroke(3,(-3,82),(51,81),(81,63),(123,66),(159,55),(202,68),(218,85),(250,94),(292,87))
        land &= ~stroke(3,(-3,126),(47,132),(78,118),(138,117),(181,98),(213,96),(251,94),(292,87))
        land &= ~stroke(2,(91,182),(121,156),(161,154),(182,143),(224,163),(292,134))
    if i == 36:
        land &= ~stroke(3,(151,10),(160,38),(179,62),(163,98),(178,132),(186,180))
    if i == 37:
        land = h > 3
    if i in (14,15,16,17,21,22,30,31,32,33,34,35):
        land = nd.map_coordinates(land, [Z+noise(4)*1.25, X+noise(3)*1.15], order=0, mode="nearest")
    land = nd.gaussian_filter(land.astype(float), .85) > .47
    # Drop specks too small to use and isolated one-cell puddles.
    for solid in [True, False]:
        a, count = nd.label(land == solid)
        land[(a > 0) & (np.bincount(a.ravel())[a] < 32)] = not solid
    relief = nd.gaussian_filter(h, 1)
    low, high = np.percentile(relief[land], [1,99.5])
    height = np.clip((relief-low) / (high-low), 0, 1) * 185
    if i in (14,19,23,24,32,33,37):
        ridge = nd.gaussian_filter(height, 1.1)
        if i == 23:
            ridge = nd.gaussian_filter(-h, 2) + (Z-120)*1.35
            ridge[Z < 107] = -100
        cut = {14:77,19:65,23:84,24:73,32:81,33:84,37:90}[i]
        lo = np.percentile(ridge[land], cut)
        height = np.interp(ridge, [ridge[land].min(),lo,ridge[land].max()],[0,200,255])
        passes = {
            14: [[(22,80),(106,77),(138,96),(181,95),(246,52)],[(62,156),(86,115),(135,102),(190,143),(261,149)]],
            19: [[(42,-4),(50,66),(32,96),(71,121),(70,179)],[(108,-4),(131,85),(126,116),(145,147),(146,180)],[(246,-4),(220,71),(241,109),(223,183)]],
            24: [[(-3,63),(99,58),(132,84),(160,102),(301,138)],[(71,159),(124,91),(163,75),(243,26)]],
            32: [[(53,39),(161,71),(197,117),(213,147)]],
            33: [[(208,20),(210,58),(164,91),(193,121),(271,125)]],
        }
        for path in passes.get(i, []):
            height = np.minimum(height, 90 + 11 * nd.distance_transform_edt(~stroke(2,*path)))
        if i == 23:
            height = np.where(Z<100,np.clip((h-low)/(high-low),0,1)*111,height)
    height = np.clip(height, 0, 255)
    height[~land] = 0
    return land, height


def connections(land, height, targets):
    ground = land & (height < 197)
    labels, n = nd.label(ground)
    areas = np.bincount(labels.ravel())
    candidates = []
    for vertical in (0, 1):
        rows = land.T if vertical else land
        labels0 = labels.T if vertical else labels
        for j, row in enumerate(rows):
            if j < 2 or j >= len(rows) - 2:
                continue
            edges = np.flatnonzero(np.diff(row))
            for a, b in zip(edges, edges[1:]):
                if not row[a] or b-a > 35 or a < 3 or b > len(row)-5:
                    continue
                left, right = labels0[j, a], labels0[j, b+1]
                if not left or not right or min(areas[left],areas[right]) < 80:
                    continue
                if not (labels0[j,a-2:a+1].all() and labels0[j,b+1:b+4].all()):
                    continue
                x,z = ((j,(a+b+1)/2) if vertical else ((a+b+1)/2,j))
                candidates.append((b-a,x,z,vertical,left,right))
    groups = np.arange(n+1)
    built = []
    def add(c):
        gap,x,z,vertical,a,b = c
        if any(math.hypot(u-x,v-z) < 10+(k+gap)/3 for k,u,v,_ in built):
            return False
        built.append((gap,x,z,vertical))
        groups[groups==groups[b]] = groups[a]
        return True
    for u,v in targets:
        for c in sorted(candidates,key=lambda c: math.hypot(c[1]-u,c[2]-v)+.3*c[0]):
            if math.hypot(c[1]-u,c[2]-v) > 16 or add(c):
                break
    # Span only short breaks between meaningful pieces of land. No bridge to
    # tiny, unoccupied rocks. Endpoints overlap flat land on both banks.
    for c in sorted(candidates):
        a,b = c[-2:]
        if groups[a]!=groups[b] and min(areas[a],areas[b])>=380:
            add(c)
    weight = np.bincount(groups, weights=areas)
    weight[0] = 0
    playable = groups[labels] == weight.argmax()
    bridges = []
    for k,x,z,d in built:
        if not playable[int(z+(k+1)/2*d),int(x+(k+1)/2*(1-d))]:
            continue
        bridges.append([*point(x,z),d,int(k*8+12),14])
    return playable, bridges


def point(x,z):
    return [round((float(x)-144)*16),round((float(z)-88)*16)]


def pack(values):
    return base64.b64encode(values.tobytes()).decode("ascii")


def build(i):
    key,name,region,year,category,tint,theme,title,intro = FIELDS[i-14].split("|")
    focus,alpha,beta,targets = FRONTS[i]
    land,height = terrain(i)
    playable,bridges = connections(land, height, targets)
    shore = nd.distance_transform_edt(land)
    coast = np.where(land, shore-.5, .5-nd.distance_transform_edt(~land))
    relief = np.rint(height).astype("u1")
    field = (playable & (X>6) & (X<282) & (Z>5) & (Z<171) &
             (nd.distance_transform_edt(height<200)>3))
    for x,z,vert,half,width in bridges:
        dx,dz = abs((X-144)*16-x),abs((Z-88)*16-z)
        field &= (dx>(half+58 if not vert else 45)) | (dz>(half+58 if vert else 45))
    dry = field & (shore>=2)
    coastal = category in ("海岸","港湾","海岛","河网")
    seats = dry.copy()
    if coastal:
        # Favor sites where the HQ can place a dock in its construction radius.
        sea,n = nd.label(~land)
        navigable = np.bincount(sea.ravel())[sea] >= 150
        seats &= (shore==2) & (nd.distance_transform_edt(~(navigable & ~land))==2)
    def nearest(mask, pos):
        x,z=pos
        assert mask.any(), (name,pos)
        a,b=np.unravel_index(np.argmin(np.where(mask,(X-x)**2+(Z-z)**2,np.inf)),X.shape)
        return int(b),int(a)
    spawns, mines, sites = [], [], []
    rng = np.random.default_rng(690+i)
    spacing = np.full(X.shape,1e6)
    for j in range(8):
        if j < 2:
            x,z = nearest(seats, (alpha,beta)[j])
        else:
            score = spacing * rng.uniform(.8,1,X.shape)
            z,x = map(int,np.unravel_index(np.argmax(score*seats),X.shape))
        assert seats[z,x], (name,j)
        spacing=np.minimum(spacing,np.hypot(X-x,Z-z))
        seats &= spacing>=19
        dry &= spacing>5
        a,b=point(x,z)
        if coastal:
            for dx,dz in [(1,0),(-1,0),(0,1),(0,-1)]:
                if not land[z+2*dz,x+2*dx]:
                    a+=9*dx
                    b+=9*dz
                    break
        spawns.append([a,b])
        # Alternate two flanking seams near every HQ, with a clear center.
        choices = []
        for dx in range(-2,3):
            for dz in range(-2,3):
                if (dx or dz) and playable[z+dz,x+dx] and shore[z+dz,x+dx]>=2:
                    u,v = point(x+dx,z+dz)
                    choices.append((u,v))
        for radius,ore in [(24,"gold"),(38,"gold")]:
            u,v=min(choices,key=lambda p:abs(math.hypot(p[0]-a,p[1]-b)-radius)
                    + (max(0,43-math.dist(p,mines[-1][:2])) if radius==38 else 0))
            mines.append([u,v,ore])
    def put(target,kind):
        nonlocal dry
        x,z=nearest(dry,target)
        dry &= (X-x)**2+(Z-z)**2>7
        if kind in ("gold","diamond"):
            mines.append([*point(x,z),kind])
        else:
            sites.append([kind,*point(x,z)])
    main = "hospital" if "救护" in title else "airfield" if ("空" in title or "机场" in title) else "refinery"
    put(focus,main)
    for dx,dz in ((-4,1),(4,-1),(1,-5)):
        put((focus[0]+dx,focus[1]+dz),"diamond")
    for j,(x,z,d,r,_) in enumerate(bridges):
        for side in (-1,1):
            p=(144+(x+side*(r+54)*(1-d))/16,88+(z+side*(r+54)*d)/16)
            put(p,("hospital","refinery","airfield")[j%3] if side==1 else "diamond")
    kinds=["gold","diamond","gold","refinery","hospital","airfield",main]
    patches = {15:42,16:38,20:43,22:55,23:37,24:41,25:50,30:49,31:39,33:53,35:56,37:35}.get(i,46)
    while len(mines) < patches or len(sites)<24:
        kind = str(rng.choice(kinds))
        if kind in kinds[:2] and len(mines)<patches or kind in kinds[3:] and len(sites)<24:
            put((rng.integers(14,274),rng.integers(17,159)),kind)
    print(i,key, "land", round(land.mean(),2), "ridge", round((height>=200).mean(),2),
          "bridges",len(bridges), "front",spawns[:2],sites[0],flush=True)
    return dict(format="dawn-map/1",id=f"{i}-{key}",name=name,location=region,date=year,
                description=intro,theme=int(theme),seed=690+i,size=[4608,2816],
                theater=dict(kind=category,tint=tint,landmark=title,spans=bridges,
                             coast=pack(np.clip(np.rint(coast*16),-127,127).astype("i1")),
                             height=pack(relief)),
                spawns=spawns,facilities=sites,mines=mines,groves=[],roads=[])


if __name__ == "__main__":
    for i in range(14,38):
        data = build(i)
        path = Path(__file__).resolve().parents[1]/"maps"/(data["id"]+".json")
        path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n", encoding="utf-8")
