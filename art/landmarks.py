"""Generate the editable landmark collection and its compact web meshes.
blender -b --factory-startup --python-exit-code 1 --python art/landmarks.py
All measurements are tactical game units. In the editor Z is up.
"""
import bpy, bmesh, sys
from math import sin, cos, pi, sqrt
from mathutils import Vector
from pathlib import Path

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
from export_landmarks import export_scene

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
paints, palette = {}, []
cream=0xe0cfae
ivory=0xf0dfb8
stone=0xb4aba0
slate=0x414852
gold=0xd39a35
sun=0xf2bd58
timber=0x833827
red=0xb03323
jade=0x26635a
blue=0x1a527c
dark=0x20262b
glass=0x38586e
iron=0x644f42
sides=(-1,1)

def start(name):
    global points, cells, colors, key
    key=name
    points,cells,colors=[],[],[]

def solid(c,vertices,faces):
    if c not in paints:
        m=bpy.data.materials.new("Paint %06X"%c)
        m.diffuse_color=tuple(((c>>i & 255)/255)**2.2 for i in [16,8,0])+(1,)
        paints[c]=m
        palette.append(c)
    base=len(points)
    points.extend((x,-z,y) for x,y,z in vertices)
    for face in faces:
        cells.append(tuple(base+i for i in face))
        colors.append(palette.index(c))

def cap(c,rings):
    n=len(rings[0])
    faces=[tuple(reversed(range(n))),tuple(range(n*(len(rings)-1),n*len(rings)))]
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j
            b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    solid(c,[p for ring in rings for p in ring],faces)

def ring(x,y,z,w,d,lip=0):
    return [(x+u*w*.5,y+lip,z+v*d*.5) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]

def box(x,y,z,w,h,d,c):
    cap(c,[ring(x,y-h*.5,z,w,d),ring(x,y+h*.5,z,w,d)])

def roundel(x,y,z,r,h,c,n=12,tip=None):
    top=tip if tip is not None else r
    cap(c,[[(x+s*cos(2*pi*j/n),a,z+s*sin(2*pi*j/n)) for j in range(n)] for a,s in [(y-h/2,r),(y+h/2,top)]])

def rod(a,b,width,c,n=4,top=None):
    a,b=Vector(a),Vector(b)
    direction=(b-a).normalized()
    u=direction.orthogonal().normalized()
    v=direction.cross(u)
    cap(c,[[p+(u*cos((j+.5)*2*pi/n)+v*sin((j+.5)*2*pi/n))*r for j in range(n)] for p,r in ((a,width*.5),(b,(top or width)*.5))])

def end():
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(points,[],cells)
    for m in paints.values(): mesh.materials.append(m)
    for p,slot in zip(mesh.polygons,colors): p.material_index=slot
    assert not mesh.validate(),key
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY')
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),key
    assert all(f.calc_area()>1e-8 for f in bm.faces),key
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj=bpy.data.objects.new(key,mesh)
    scene.collection.objects.link(obj)
    index = len(scene.objects)-1
    obj.location=(index%5*22,index//5*20,0)

def eaves(y,w,d,h,c):
    # A doubly curved hip with curled corners, solid soffit and ceramic ribs.
    def edge(side,t):
        u,v=[(t,-1),(1,t),(-t,1),(-1,-t)][side]
        return u,v
    def pt(side,t,k):
        u,v=edge(side,t)
        rise=h*(.45*k+.55*k*k)+.33*(abs(u*v)**3)*(1-k)**2
        return (u*w*.5*(1-.56*k),y+rise,v*d*.5*(1-.922*k))
    rings=[]
    for k in (0,.25,.58,1.):
        rings.append([pt(side,j/8-1,k) for side in range(4) for j in range(16)])
    # A non-planar bottom loop needs a lowered closure, not a paper-thin strip.
    rings.insert(0,[(x,y-.148,z) for x,_,z in rings[0]])
    cap(c,rings)
    for s in range(4):
        for j in range(16):
            t=j/8-1
            line=[pt(s,t,k) for k in (0,.25,.58,1)]
            for a,b in zip(line,line[1:]):
                rod(a,b,.14 if j==0 else .056,sun if c==gold else 0x647484)
            rod(line[0],pt(s,t+.125,0),.119,c)
        for j in range(4):
            x,u,z=pt(s,-1,.08*j)
            roundel(x,u+.108,z,.068,.217,sun,6,.028)
    box(0,y+h+.045,0,w*.49,.148,d*.086,c)

def chinese(name):
    start(name)
    gate=name in ("gate","drum","seoulgate","gwang","wallgate")
    c=blue if name=="mausoleum" else slate if name in ("seoulgate","gwang","wallgate","pagoda") else gold
    if name=="drum": c=0x52624d
    if gate:
        single=name in ("wallgate","seoulgate","drum")
        material=red if name in ("gate","drum") else 0x807f77 if name=="wallgate" else stone
        box(0,1.41,0,12.9,2.83,5.22,material)
        arches=(-4.87,-2.435,0,2.435,4.87) if name=="gate" else (0,) if single else (-3.5,0,3.5)
        for s in sides:
            if name in ("wallgate","seoulgate","gwang"):
                for i in range(9):
                    box(0,.32*i+.19,2.612*s,12.86,.023,.013,0x686153)
                for i in range(-9,10):
                    box(.674*i,3.11,2.64*s,.358,.39,.28,material)
            if name=="drum":
                for u in (-4.28,-2.16,2.16,4.28):
                    box(u,1.67,2.633*s,.81,1.09,.11,timber)
                    for i in range(5):box(u+.133*(i-2),1.67,2.701*s,.043,1.07,.032,cream)
            if name=="gate":
                for sign in sides:
                    for i in range(4):
                        u=sign*(4.51+.54*i)
                        box(u,3.56,s*2.57,.041,1.41,.044,cream)
                        box(u+.181,3.961,s*2.57,.384,.423,.048,0xe9351b)
                    box(sign*3.54,2.447,s*2.675,4.27,.43,.132,0xa22418)
                    for i in range(8):
                        box(sign*(1.92+.464*i),2.447,s*2.76,.178,.212,.051,sun)
            for u in arches:
                box(u,.747,2.628*s,1.57,1.52,.11,dark)
                rod((u,1.48,2.584*s),(u,1.48,2.7*s),1.57,dark,24)
                for j in range(13):
                    def pos(t): return (u+.856*cos(t),1.48+.856*sin(t),s*2.688)
                    rod(pos(j*pi/13),pos((j+1)*pi/13),.214,cream)
        base=2.975
        box(0,2.9,0,13.43,.23,5.64,cream)
    else:
        base=1.15
        for j in range(3):box(0,j*.38+.19,0,13.36-j*.59,.402,9.85-j*.54,ivory)
        for j in range(8):box(0,.078*(j+1),5.78-.256*j,3.1,.156*(j+1),.285,stone)
        for s in sides:
            for i in range(-11,12):
                if abs(i)<4:continue
                box(i*.515,1.427,4.214*s,.105,.627,.10,ivory)
            for u in sides:box(u*3.87,1.633,4.214*s,3.96,.115,.14,cream)
    count=5 if name=="pagoda" else 3 if name=="drum" else 1 if name in ("wallgate","mausoleum") else 2
    for i in range(count):
        w=(7-i*.68) if count==5 else (11.96-1.74*i)
        if name=="drum":w-=1.76-.54*i
        if name=="seoulgate":w-=1.95
        if name=="wallgate":w-=3.11
        d=w if count==5 else ((5.8 if gate else 7.27)-.97*i)
        h=1.37 if count==5 else 2.65 if name=="mausoleum" else 1.74
        y=base+i*(2.35 if count==5 else 2.53)
        box(0,y+h*.45,0,w*.795,h*.98,d*.69,cream if name=="mausoleum" else timber)
        if name in ("gwang","seoulgate"):
            for s in sides:
                box(0,y+.24,s*d*.398,w*.91,.38,.251,jade)
                box(0,y+.51,s*d*.404,w*.92,.063,.233,red)
        for j in range(9):
            x=(j-4)*w*.097
            for s in sides:
                roundel(x,y+h*.47,s*d*.351,.117,h*1.02,red,8)
                roundel(x,y+h*.04,s*d*.351,.149,.159,cream,8)
                box(x,y+h*.826,s*d*.37,.432,.145,.314,jade)
                box(x,y+h*.896,s*d*.377,.591,.072,.421,sun)
                if j!=8:
                    u=x+w*.0485
                    box(u,y+h*.45,s*d*.346,w*.069,h*.63,.061,0x354347)
                    box(u,y+h*.45,s*(d*.346+.037),.041,h*.63,.054,gold)
                    box(u,y+h*.44,s*(d*.346+.043),w*.069,.053,.058,gold)
        for s in sides:
            box(0,y+h-.111,s*d*.406,w*.914,.216,.256,jade)
            box(0,y+h-.049,s*d*.424,w*.943,.059,.132,cream)
        eaves(y+h+.086,w,d,1.18 if count==5 else 1.46,c)
    if count==5: roundel(0,base+13.62,0,.18,3.83,gold,10,.029)
    end()

for name in ("palace","gate","drum","gwang","seoulgate","mausoleum","pagoda","wallgate"):
    chinese(name)


start("heaven")
for j in range(3):
    roundel(0,.21+j*.41,0,5.42-j*.46,.436,ivory,64)
    for i in range(36):
        a=i*pi/18
        r=5.25-j*.46
        roundel(r*cos(a),.59+j*.41,r*sin(a),.065,.43,stone,6)
for i in range(3):
    y=1.208+i*3.075
    r=4.56-.742*i
    roundel(0,y+.75,0,r*.779,1.62,timber,36)
    for j in range(24):
        a=j*pi/12
        roundel(r*.8*cos(a),y+.79,r*.8*sin(a),.10,1.68,red,8)
    for j,c in enumerate([jade,gold,jade,blue]):
        roundel(0,y+1.41+j*.127,0,r*(.886+j*.031),.137,c,48)
    for j in range(3):
        roundel(0,y+2.05+j*.486,0,r*(1-j*.171),.493,blue,48,r*(.827-j*.171))
    roundel(0,y+1.795,0,r,.111,gold,48)
roundel(0,11,0,1.67,1.46,blue,48,.194)
roundel(0,12.08,0,.31,.94,gold,16,.128)
end()

def lattice(name):
    start(name)
    paris=name=="eiffel"
    steel=0x765642 if paris else 0xc34025
    levels=[(0,4.57),(1.87,3.78),(3.9,3.03),(5.86,2.22),(7.67,1.64),
            (9.39,1.21),(11.41,.902),(13.12,.711),(15.38,.5),(17.42,.345),(18.86,.298)]
    def corner(a,b,w,h):return (a*w,h,b*w)
    for x in sides:
        for z in sides:box(4.58*x,.24,4.58*z,1.87,.559,1.87,stone)
    for j,((y,u),(h,v)) in enumerate(zip(levels,levels[1:])):
        c=steel if paris or j%4<2 else ivory
        for x in sides:
            for z in sides:
                r=.089*u+.061
                for dx,dz in [(1,1),(1,-1),(-1,1),(-1,-1)]:
                    rod((x*u+dx*r,y,z*u+dz*r),(x*v+dx*r*.82,h,z*v+dz*r*.82),.026+u*.037,c)
                for k in range(4):
                    m=y+(h-y)*k*.25
                    a=u+(v-u)*k*.25
                    rx=r*(1-k*.045)
                    for s in sides:
                        rod((x*a+s*rx,m,z*a-rx),(x*a+s*rx,m,z*a+rx),.078,c)
                        rod((x*a-rx,m,z*a+s*rx),(x*a+rx,m,z*a+s*rx),.078,c)
                if j>=2:
                    for swap in [True,False]:
                        def pt(a,b,y):return corner(b,a,1,y) if swap else corner(a,b,1,y)
                        rod(pt(x*u,z*u,y),pt(-x*v,z*v,h),.094,c)
                        rod(pt(x*v,z*v,h),pt(0,z*v,h),.14,c)
                else:
                    for s in sides:
                        rod((x*u+s*r,y,z*u+r),(x*v-s*r*.82,h,z*v+r*.82),.116,c)
                        rod((x*u+r,y,z*u+s*r),(x*v+r*.82,h,z*v-s*r*.82),.116,c)
        if j in (1,3,9):
            w=2*v+.77
            box(0,h,0,w,.329,w,c)
            box(0,h+.302,0,w-.51,.35,w-.51,0x374048)
            box(0,h+.52,0,w-.276,.186,w-.276,c)
            for s in sides:
                for i in range(12):
                    a=(i/11-.5)*(w-.38)
                    box(a,h+.312,s*(w-.442)/2,.091,.41,.12,c)
                    box(s*(w-.445)/2,h+.31,a,.12,.408,.095,c)
    for s in sides:
        for swap in [True,False]:
            def foot(x):
                y=sqrt(max(0,1-(x/4.08)**2))*3.29
                z=s*(4.59-y*.401)
                return (x,y,z) if not swap else (z,y,x)
            for j in range(24):
                u=foot((j-12)*.34)
                v=foot((j-11)*.34)
                rod(u,v,.256,steel,6)
                if 3<=j<=21:
                    rod(u,(u[0] if not swap else s*3.08,3.92,s*3.08 if not swap else u[2]),.089,steel)
    for j in range(5):roundel(0,19.51+j*.626,0,.177-j*.026,.63,steel if paris or j%2 else ivory,8)
    end()

lattice("eiffel")
lattice("tokyo")

def skyscraper(name):
    start(name)
    chrome=name=="chrysler"
    c=0xbfb8a6 if chrome else 0xcab696
    tiers=[(8.8,6.4,2.36),(7.16,5.44,2.07),(5.44,4.71,2.24),(4.18,3.8,7.35),(3.29,3.1,1.58)]
    y=0
    for j,(w,d,h) in enumerate(tiers):
        box(0,y+h*.5,0,w,h+.02,d,c)
        for s in sides:
            for wide in (True,False):
                a,b=(w,d) if wide else (d,w)
                def side(x,l,u,depth,height,thick,tint):
                    if wide:box(x,l,s*(b*.5+u),depth,height,thick,tint)
                    else:box(s*(b*.5+u),l,x,thick,height,depth,tint)
                n=int(a*2)
                for i in range(n):
                    x=(i+.5-n/2)*a/n
                    side(x,y+h*.5,.018,.24,h-.28,.064,glass)
                    side(x-.173,y+h*.515,.057,.085,h-.102,.115,ivory)
                for i in range(1,round(h/.54)):
                    side(0,y+i*.54,.052,a-.119,.094,.08,stone)
        box(0,y+h-.105,0,w+.24,.18,d+.24,cream)
        box(0,y+h+.006,0,w+.02,.069,d+.02,slate)
        y+=h
    if chrome:
        for j in range(6):
            r=1.76-j*.255
            roundel(0,y+.29+j*.53,0,r,.603,stone,12,r-.23)
            roundel(0,y+.109+j*.53,0,r+.064,.139,ivory,12)
    else:
        box(0,y+.58,0,2.18,1.17,2.186,stone)
        for j in range(3):roundel(0,y+1.46+.619*j,0,1.19-.23*j,.644,c,12)
    roundel(0,20.12,0,.37,3.202,stone,12,.124)
    roundel(0,22.17,0,.068,1.47,slate,8,.041)
    end()

skyscraper("empire")
skyscraper("chrysler")

start("westminster")
box(0,2.04,-.38,11.9,4.16,4.41,0xcaa766)
for s in sides:
    for j in range(21):
        x=-5.67+j*.567
        box(x,2.18,-.38+s*2.224,.246,3.33,.095,glass)
        box(x-.18,2.39,-.38+s*2.293,.101,4.466,.169,cream)
        roundel(x-.18,4.729,-.38+s*2.293,.143,.556,gold,6,.028)
    for y in (1.29,2.65,3.922):
        box(0,y,-.38+s*2.29,11.95,.16,.255,ivory)
cap(slate,[ring(0,4.115,-.38,11.93,4.5),ring(0,5.909,-.38,10.15,.28)])
x,z=4.39,1.58
box(x,6.05,z,2.49,12.1,2.492,0xc69955)
for s in sides:
    for j in range(-3,4):
        box(x+j*.32,5.12,z+s*1.255,.203,9.201,.07,0x655547)
        box(x+s*1.258,5.12,z+j*.32,.069,9.201,.203,0x655547)
    for v in sides:
        box(x+s*1.266,6.52,z+v*1.26,.249,13.049,.245,cream)
        roundel(x+s*1.266,13.5,z+v*1.26,.184,.982,gold,6,.027)
for y in (1.12,4.39,7.59,9.83,10.01,12.99,13.19):
    box(x,y,z,2.94,.162,2.94,cream)
box(x,11.45,z,2.766,2.856,2.766,dark)
for j in range(4):
    a=j*pi/2
    def dial(t,r,offset):
        return (x+sin(a)*offset+cos(a)*r*sin(t),11.47+r*cos(t),z+cos(a)*offset-sin(a)*r*sin(t))
    for i,c in enumerate([gold,slate,ivory]):
        rod(dial(0,0,1.36+i*.071),dial(0,0,1.435+i*.071),2.57-.162*i,c,32)
    for i in range(12):
        t=i*pi/6
        rod(dial(t,.812,1.592),dial(t,1.059,1.592),.086,dark)
    for t,r in [(pi*.37,.845),(pi*1.7,.645)]:
        rod(dial(t,0,1.624),dial(t,r,1.624),.111,dark,6)
cap(slate,[ring(x,13.252,z,2.78,2.78),ring(x,15.747,z,1.142,1.142)])
box(x,15.956,z,1.219,.51,1.218,gold)
cap(slate,[ring(x,16.181,z,1.199,1.199),ring(x,18.044,z,.084,.084)])
roundel(x,18.35,z,.093,.777,gold,8)
end()

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/"Landmarks.blend"),compress=True)
export_scene(root/"landmarks.js")
