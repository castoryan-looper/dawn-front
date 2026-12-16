"""Run in Blender 3.1+. X forward, Z up. Coordinates are game art, not CAD."""
import bpy, math, random, json, os
from mathutils import Vector, Euler
from math import sin,cos,pi
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
colors={'uniform':'717955','trim':'424b3e','badge':'c83824','vest':'665741','skin':'bc8965','boot':'292823','cloth':'9e997c','black':'182128','rim':'768184','rubber':'242526','glass':'264355','white':'d6ddd6','light':'ffedc0','amber':'ff9b19','rescue':'ef6c19','rock':'847f72','red':'9f3328','blue':'316988','stripe':'d6b364'}
mats={}
for key,h in colors.items():
    m=bpy.data.materials.new(key)
    m.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
    m.metallic=.38 if key in ['rim','glass'] else .05
    m.roughness=.22 if key=='glass' else .63
    mats[key]=m
models={}
def begin(name,x,y):
    global col,offset,objects
    col=bpy.data.collections.new(name)
    scene.collection.children.link(col)
    offset=Vector((x,y,0));objects=[]
    models[name]=objects
def shape(key,verts,faces,loc,rot=(0,0,0),b=0,smooth=False,joint='body'):
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mats[key]);mesh.update()
    for p in mesh.polygons:p.use_smooth=smooth
    obj=bpy.data.objects.new(joint+'_'+key,mesh);col.objects.link(obj)
    obj.location=offset+Vector(loc);obj.rotation_euler=rot
    if b:
        mod=obj.modifiers.new('Rolled edge','BEVEL');mod.width=b;mod.segments=2;mod.limit_method='ANGLE'
    obj['joint']=joint;col['offset']=list(offset)
    objects.append((obj,joint,key,offset))
    return obj
def box(c,p,d,b=0,r=(0,0,0),j='body'):
    x,y,z=[a*.5 for a in d]
    pts=[(a*x,l*y,h*z) for h in [-1,1] for a,l in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    shape(c,pts,[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)],p,r,b,joint=j)
def tube(c,p,q,r,s=None,n=12,j='body'):
    p,q=Vector(p),Vector(q);s=s or r
    v=(q-p);mat=v.to_track_quat('Z','Y').to_matrix()
    pts=[mat@Vector((rad*cos(i*2*pi/n),rad*sin(i*2*pi/n),z)) for z,rad in [(0,r),(v.length,s)] for i in range(n)]
    shape(c,pts,[list(range(n))[::-1],list(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],p,joint=j)
def ell(c,p,d,r=(0,0,0),j='body',n=14):
    pts=[];faces=[]
    for row in range(9):
        a=pi*(row/8-.5)
        for i in range(n):
            t=2*pi*i/n
            pts.append((d[0]*cos(a)*cos(t),d[1]*cos(a)*sin(t),d[2]*sin(a)))
            if row:
                k=(row-1)*n+i;l=(row-1)*n+(i+1)%n
                faces.append((k,l,l+n,k+n))
    shape(c,pts,faces,p,r,smooth=True,joint=j)
def loft(c,sections,n=16):
    # Ordered elliptical cross-sections along the local X axis.
    pts=[];faces=[]
    for x,z,w,h in sections:
        for i in range(n):
            a=i*2*pi/n
            pts.append((x,w*cos(a),z+h*sin(a)))
            k=len(pts)-1;l=k-i+(i+1)%n
            if k>=n:faces.append((k-n,l-n,l,k))
    faces.extend([list(range(n))[::-1],list(range(len(pts)-n,len(pts)))])
    shape(c,pts,faces,(0,0,0),smooth=True)
sides=[-1,1]
for k in [14,15,16]:
    begin('person'+str(k),(k-14)*2,-6)
    ell('uniform',(0,0,.865),(.183,.215,.186))
    ell('uniform',(.018,0,1.174),(.166,.253,.319))
    box('vest',(.014,0,1.174),(.354,.45,.4),.065)
    box('trim',(0,0,.945),(.368,.46,.093),.023)
    for i in range(4):box('cloth',(.2,(i-1.5)*.096,1.1),(.072,.085,.17),.014)
    tube('skin',(0,0,1.352),(.04,0,1.488),.075)
    ell('skin',(.061,0,1.56),(.116,.104,.15))
    ell('skin',(.171,0,1.54),(.022,.025,.021))
    ell('black',(.153,0,1.585),(.045,.115,.038))
    ell('trim',(.034,0,1.66),(.162,.151,.113))
    ell('amber' if k==16 else 'uniform',(.046,0,1.69),(.171,.155,.115))
    box('badge',(.069,-.152,1.69),(.084,.013,.051))
    box('trim',(-.226,0,1.198),(.188,.381,.382),.037)
    box('cloth',(-.266,0,1.32),(.155,.394,.099),.024)
    for s in sides:
        y=.124*s
        leg='thigh'+str(s);shin='shin'+str(s);arm='arm'+str(s)
        tube('uniform',(0,y,.86),(.028,y,.483),.123,.084,j=leg)
        ell('trim',(.06,y,.476),(.094,.085,.09),j=shin)
        box('vest',(-.006,y*1.72,.673),(.139,.063,.152),.02,j=leg)
        tube('uniform',(.02,y,.481),(-.025,y,.16),.081,.075,j=shin)
        tube('boot',(-.024,y,.234),(-.025,y,.077),.081,.083,j=shin)
        box('boot',(.023,y,.068),(.258,.162,.129),.034,j=shin)
        ell('uniform',(.016,.269*s,1.331),(.103,.101,.115),j=arm)
        tube('uniform',(.018,.267*s,1.35),(-.036,.305*s,1.05),.098,.071,j=arm)
        tube('badge',(.015,.27*s,1.31),(0,.285*s,1.24),.103,.098,j=arm)
        tube('uniform',(-.036,.305*s,1.06),(.141,.263*s,.893),.075,.056,j=arm)
        ell('boot',(.157,.259*s,.882),(.068,.061,.081),j=arm)
        box('cloth',(.121,s*.139,1.353),(.172,.066,.134),.015)
    # Helmet band, ear pads, waist pouches and boot lacing
    ell('trim',(.043,0,1.661),(.178,.164,.038))
    box('trim',(.199,0,1.707),(.05,.087,.064),.011)
    box('boot',(.169,0,1.498),(.009,.047,.006),.001)
    box('black',(.18,0,.954),(.051,.12,.068),.008)
    for s in sides:
        y=.124*s
        tube('trim',(.023,.109*s,1.567),(.023,.149*s,1.567),.065,n=14)
        tube('boot',(.033,.103*s,1.571),(.09,.077*s,1.446),.012)
        box('black',(.073,.158*s,1.392),(.119,.057,.021),.006)
        box('cloth',(-.11,.206*s,1.021),(.127,.093,.151),.012)
        box('rubber',(.045,y,.027),(.278,.16,.035),.008,j='shin'+str(s))
        for i in range(3):
            box('cloth',(.058+i*.006,y,.149+.023*i),(.016,.097,.01),j='shin'+str(s))
            box('vest',(.222,.099*s,1.192+i*.051),(.024,.129,.012))
        tube('black',(.084,.274*s,.939),(.099,.274*s,.922),.069,j='arm'+str(s))
    if k==15:
        for x in [.214,-.327]:
            box('white',(x,0,1.235),(.035,.251,.223),.014)
            for h,w in [(.166,.052),(.052,.166)]:box('blue',(x*1.09,0,1.235),(.026,w,h))
    if k==16:
        box('amber',(.168,.375,.691),(.391,.141,.247),.026,j='arm1')
        box('black',(.168,.375,.826),(.119,.052,.058),.009,j='arm1')
    if k==14:
        tube('black',(-.183,.159,1.347),(-.253,.159,1.836),.009)
        for s in sides:tube('black',(.204,s*.057,1.306),(.21,s*.057,1.178),.041)
# Two-axle service bodies. Cab silhouette and hood length differ by truck family.
for idx,truck in enumerate(['aumark','unimog','kamaz','boxvan','elf','tata']):
    begin(truck,(idx%3)*5,(idx//3)*4)
    hood=[.02,.439,.03,.34,.015,.28][idx]
    cab=1.02-hood*.47
    height=[1.42,1.615,1.526,1.38,1.39,1.351][idx]
    body=['white','uniform','rescue','trim','white','blue'][idx]
    box('black',(0,0,.413),(2.88,.84,.226),.048)
    box('white',(-.529,0,1.042),(1.832,1.135,1.047),.055)
    box('rim',(-.529,0,1.583),(1.91,1.169,.062),.02)
    for side in sides:
        box('uniform',(-.529,side*.574,.87),(1.821,.025,.549))
        box('badge',(-.529,side*.595,1.23),(1.799,.023,.101))
        for i in range(3):
            box('rim',(-1.121+i*.59,side*.595,.908),(.526,.026,.421),.009)
            for h in range(5):box('trim',(-1.121+i*.59,side*.615,.828+h*.045),(.497,.015,.012))
        box('black',(cab+.24,side*.66,height-.28),(.096,.063,.174),.018)
        tube('black',(cab+.21,side*.61,height-.4),(cab+.24,side*.69,height-.31),.014)
        for x in [-.954,.994]:
            r=.334 if idx==1 else .291
            for c,rad,w in [('rubber',r,.635),('rim',r*.65,.656),('black',r*.46,.666),('rim',r*.25,.678)]:
                tube(c,(x,.41*side,r),(x,w*side,r),rad,n=20)
            for m in range(6):
                a=m*pi/3
                tube('white',(x+.105*cos(a),.667*side,r+.105*sin(a)),(x+.105*cos(a),.681*side,r+.105*sin(a)),.013,n=6)
            box('trim',(x,side*.557,r*2+.04),(.731,.205,.069),.021)
    box(body,(cab,0,(height+.538)/2),(1.001-hood,1.102,height-.538),.07)
    box('glass',(cab,0,height-.269),(.979-hood,1.124,.378),.064)
    box('glass',(1.513-hood,0,height-.267),(.081,.99,.381),.031,(0,-.098,0))
    box(body,(cab-.015,0,height),(.995-hood,1.155,.078),.032)
    if hood>.06:box(body,(1.513-hood*.45,0,.86),(hood+.073,1.033,.288),.064)
    box('black',(1.54,0,.727),(.099,.821,.244),.028)
    for i in range(4):box('rim',(1.603,0,.652+i*.051),(.029,.727,.018))
    box('trim',(1.543,0,.44),(.191,1.177,.134),.024)
    for side in sides:
        box('light',(1.565,.468*side,.696),(.053,.163,.143),.013)
        box('amber',(cab,.362*side,height+.084),(.117,.119,.099),.018)
        box(body,(cab-.23,side*.564,height-.263),(.042,.05,.419))
    box('trim',(-.805,0,1.642),(.674,.787,.099),.031)
    for i in range(6):box('rim',(-1.028+i*.089,0,1.7),(.043,.678,.021))
begin('h125',0,10)
loft('white',[(-2.37,2.86,.064,.073),(-.72,2.704,.204,.219),(-.396,2.624,.482,.427),(.389,2.604,.538,.476),(.986,2.543,.399,.375),(1.36,2.461,.155,.159),(1.422,2.434,.022,.022)])
ell('glass',(.805,0,2.658),(.581,.486,.386))
ell('rescue',(-.112,0,3.005),(.671,.379,.257))
tube('black',(-.093,0,3.053),(-.093,0,3.484),.047)
for s in sides:
    for x in [-.38,.611]:tube('rim',(x,.228*s,2.365),(x,.498*s,1.978),.028)
    tube('black',(-.82,.494*s,1.955),(.944,.494*s,1.955),.034)
    tube('black',(.944,.494*s,1.955),(1.15,.494*s,2.049),.034)
    box('glass',(.002,.505*s,2.699),(.539,.049,.397),.022)
    box('badge',(.196,.501*s,2.425),(.952,.04,.084))
    tube('white',(.56,.418*s,2.412),(.45,.36*s,3.003),.026)
tube('white',(1.351,0,2.559),(.843,0,3.018),.022)
box('rescue',(-2.239,0,3.029),(.27,.108,.893),.027,(0,-.221,0))
box('rescue',(-1.673,0,2.909),(.267,1.142,.058))
for i in range(3):
    a=i*2*pi/3
    box('black',(-.093+1.127*cos(a),1.127*sin(a),3.48),(2.216,.087,.031),0,(0,0,a),'rotor')
    box('amber',(-.093+2.166*cos(a),2.166*sin(a),3.48),(.142,.094,.034),0,(0,0,a),'rotor')
box('black',(-2.27,-.108,2.916),(.812,.039,.051),0,(0,.673,0),'tail')
# Cabin framing, doors and fairings
for s in sides:
    for x in [-.25,.199]:
        box('rim',(x,.527*s,2.721),(.025,.024,.383))
    box('black',(-.03,.528*s,2.479),(.117,.023,.024))
    box('white',(.429,.492*s,2.733),(.061,.043,.494),.015,(0,.118,0))
    box('rim',(-.128,.423*s,2.316),(.723,.062,.049),.012)
    tube('rubber',(-.343,.176*s,3.096),(-.901,.172*s,3.162),.076)
    for i in range(6):box('trim',(-.402+i*.069,.336*s,3.055),(.032,.021,.112),r=(0,.3,0))
    tube('rim',(-.303,.366*s,2.176),(.632,.366*s,2.176),.015)
tube('rim',(-.093,0,3.29),(-.093,0,3.449),.105)
for i in range(10):
    a=i*.151
    tube('white',(.805+.588*cos(a),0,2.658+.392*sin(a)),(.805+.588*cos(a+.151),0,2.658+.392*sin(a+.151)),.017)
begin('otter',6,11)
loft('white',[(-2.722,3.626,.057,.106),(-1.232,3.316,.33,.359),(1.273,3.316,.348,.375),(1.823,3.296,.311,.343),(2.374,3.223,.168,.179),(2.524,3.219,.027,.04)])
box('white',(.218,0,3.668),(.895,6.67,.142),.067)
box('badge',(-2.289,0,4.026),(.56,.096,1.025),.041,(0,-.342,0))
box('white',(-2.29,0,3.67),(.556,2.14,.098),.036)
for s in sides:
    box('rescue',(.22,3.235*s,3.674),(.864,.238,.152),.048)
    box('badge',(.2,.338*s,3.251),(2.72,.024,.085))
    for i in range(8):box('glass',(-1.066+i*.294,.333*s,3.444),(.159,.024,.137),.011)
    box('glass',(1.625,.282*s,3.446),(.44,.063,.179),.029)
    box('glass',(1.957,.116*s,3.46),(.123,.299,.18),.029,(0,-.461,0))
    tube('rim',(-.341,.236*s,3.058),(.013,1.842*s,3.615),.034)
    tube('rim',(-.452,.211*s,3.131),(-.561,.671*s,2.737),.026)
    tube('rubber',(-.56,.604*s,2.713),(-.56,.738*s,2.713),.142)
    tube('rescue',(-.392,1.102*s,3.636),(1.139,1.102*s,3.636),.121,.213)
    ell('black',(1.168,1.102*s,3.636),(.152,.114,.114))
    for i in range(3):
        a=2*pi*i/3
        box('black',(1.17,1.102*s+.352*cos(a),3.636+.352*sin(a)),(.037,.706,.091),0,(a,0,0),'prop'+str(s))
tube('rim',(1.618,0,3.055),(1.618,0,2.72),.032)
tube('rubber',(1.616,-.057,2.713),(1.616,.057,2.713),.133)
for s in sides:
    box('black',(.631,1.819*s,3.693),(.054,2.632,.068),.022)
    box('rim',(-.112,1.941*s,3.715),(.017,2.427,.049))
    for i in range(5):
        box('rim',(.266,(.632+i*.56)*s,3.74),(.71,.008,.006))
    for x in [-1.197,-.35,1.174]:
        box('rim',(x,.342*s,3.317),(.012,.015,.268))
    tube('rim',(-.56,.733*s,2.713),(-.56,.752*s,2.713),.069)
    box('light',(.629,3.026*s,3.69),(.065,.183,.066))
    box('white',(-2.297,.058*s,4.183),(.49,.024,.079))
begin('tug',12,10)
loft('trim',[(-1.961,.396,.62,.352),(-1.417,.352,.816,.402),(1.265,.401,.822,.492),(1.897,.496,.423,.49)],12)
box('rim',(0,0,.736),(3.744,1.502,.146),.061)
box('rescue',(.017,0,1.041),(1.818,1.142,.59),.073)
box('white',(.284,0,1.39),(1.433,1.26,.235),.065)
box('glass',(.296,0,1.674),(1.448,1.244,.357),.069)
box('white',(.3,0,1.893),(1.63,1.411,.126),.04)
tube('white',(.061,0,1.921),(.061,0,2.671),.045)
box('rim',(.061,0,2.416),(.069,.926,.048))
for s in sides:
    tube('black',(-.77,s*.471,1.266),(-.922,s*.471,1.916),.112)
    for i in range(6):
        x=-1.561+.597*i
        tube('rubber',(x,s*.711,.596),(x,s*.872,.596),.246)
        tube('trim',(x,s*.856,.596),(x,s*.892,.596),.122)
        box('white',(x,s*.696,.947),(.023,.028,.321))
    box('white',(0,s*.694,1.085),(3.498,.024,.023))
    for i in range(4):box('white',(-.293+i*.423,s*.621,1.663),(.04,.032,.413))
    box('badge',(.026,.577*s,1.102),(.737,.034,.256))
    box('black',(s*1.896,0,.674),(.244,1.317,.325),.083)
for s in sides:
    for i in range(4):
        box('white',(1.022,.324*s*i/2,1.667),(.031,.039,.379))
    tube('amber',(-.87,.475*s,1.746),(-.906,.475*s,1.849),.125)
    box('white',(-.433,.62*s,1.15),(.321,.047,.459),.012)
    box('glass',(-.432,.65*s,1.244),(.226,.033,.174),.01)
    for i in range(4):box('rim',(-1.29,.621*s,1.022+i*.107),(.222,.043,.036))
    for x in [-1.673,1.423]:tube('black',(x,.4*s,.79),(x,.4*s,.974),.078)
    box('amber',(.461,.482*s,2.025),(.087,.076,.144))
box('white',(.081,0,2.731),(.298,.067,.079))
# Jagged granite headlands with stepped strata
rng=random.Random(51)
for i in range(3):
    begin('crag'+str(i),i*5,-11)
    for j in range(7):
        pts=[];faces=[]
        x,y=rng.uniform(-.6,.6),rng.uniform(-.62,.62)
        h=rng.uniform(.4,1.55);w=rng.uniform(.334,.75)
        for level in range(5):
            for n in range(9):
                a=n*2*pi/9
                r=w*(1-.113*level)*rng.uniform(.75,1.29)
                pts.append((x+r*cos(a)+.067*level,y+r*sin(a),level*.25*h+rng.uniform(-.122,.122)-.065))
                if level:
                    k=level*9+n;l=level*9+(n+1)%9
                    faces.append((k-9,l-9,l,k))
        faces.append(list(range(36,45)))
        shape('rock',pts,faces,(0,0,0),b=.021)

# Shared civilian scenery. Keep the capture ring and ownership colors in JS.
begin('quarry',-6,3)
tube('rim',(0,0,-.07),(0,0,.13),2.57,n=24)
tube('trim',(0,0,.13),(0,0,.17),2.45,n=24)
for i in range(15):
    a=2*pi*i/15
    box('amber',(2.36*cos(a),2.36*sin(a),.19),(.139,.62,.044),r=(0,0,a))
for x in [-.61,.61]:
    for y in [-.58,.58]:
        tube('amber',(x*1.42,y*1.43,.18),(x*.63,y*.75,3.053),.086,n=8)
        for i in range(4):
            z=.243+i*.65
            tube('rim',(x*(1.42-.18*i),y*(1.42-.15*i),z),(-x*(1.24-.18*i),y*(1.27-.15*i),z+.65),.038,n=7)
    tube('rim',(x*.71,-.477,2.976),(x*.71,.477,2.976),.056)
box('rubber',(0,0,2.957),(1.361,1.306,.185),.018)
for y in [-.48,.48]:
    tube('amber',(0,y-.079,3.34),(0,y+.079,3.34),.418,n=18)
    tube('black',(0,y-.101,3.34),(0,y+.101,3.34),.305)
    tube('rim',(0,y-.155,3.34),(0,y+.155,3.34),.127)
    tube('black',(0,y,3.737),(-1.907,y,.703),.031)
box('uniform',(-1.39,.063,.69),(1.064,1.772,1.022),.045)
box('rim',(-1.392,.063,1.223),(1.168,1.933,.083),.013)
box('glass',(-1.39,-.823,.929),(.873,.047,.247))
for i in range(6):box('trim',(-1.965,-.177+i*.106,.762),(.096,.064,.617))
for j in sides:
    box('rim',(1.272,.39*j,.564),(.289,.179,.797))
    box('amber',(1.176,.39*j,.912),(1.71,.078,.156),r=(0,.62,0))
box('black',(1.236,0,.843),(1.792,.721,.103),r=(0,.623,0))
for i in range(7):box('trim',(i*.218+.584,0,1.36-i*.159),(.044,.741,.061))
begin('beacon',-6,10)
tube('rock',(0,0,0),(0,0,.71),2.13,1.56,n=11)
for i in range(6):
    tube('white' if i%2==0 else 'red',(0,0,.59+i*.628),(0,0,1.218+i*.628),.834-.067*i,.767-.067*i,n=20)
tube('rim',(0,0,4.343),(0,0,4.523),.829,n=24)
tube('light',(0,0,4.532),(0,0,5.113),.465,n=20)
tube('red',(0,0,5.113),(0,0,5.58),.614,.069,n=20)
tube('black',(0,0,5.58),(0,0,6.029),.025)
for i in range(12):
    a=i*pi/6;b=a+pi/6
    tube('black',(.472*cos(a),.472*sin(a),4.515),(.472*cos(a),.472*sin(a),5.134),.025,n=5)
    tube('rim',(.8*cos(a),.8*sin(a),4.491),(.8*cos(a),.8*sin(a),4.813),.017,n=5)
    tube('rim',(.8*cos(a),.8*sin(a),4.813),(.8*cos(b),.8*sin(b),4.813),.017,n=5)
box('white',(.752,-.284,1.174),(1.256,1.398,1.177),.043)
box('red',(.752,-.284,1.781),(1.377,1.476,.149),.025)
box('black',(1.383,-.286,1.014),(.027,.519,.73))
begin('containers',-6,-5)
for i,(x,y,h) in enumerate([(0,0,0),(.151,1.122,0),(-.39,-1.082,0),(-.15,0,1)]):
    colr=['blue','red','uniform','rescue'][i]
    box(colr,(x,y,.495+h),(3.768,.972,.986),.033)
    for s in sides:
        for j in range(18):box(colr,(x-1.77+j*.208,y+.49*s,.49+h),(.096,.058,.889),.014)
        for j in [-.291,.291]:box('rim',(x+1.886*s,y+j,.488+h),(.031,.028,.883))
    for j in range(15):box(colr,(x-1.686+j*.241,y,1+h),(.14,.896,.034),.012)


# Flatten evaluated meshes per animation joint. Preserve vertex normals, material
# keys and local coordinates. The web loader reuses buffers for every instance.
scene.render.engine='BLENDER_EEVEE'
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
scene['palette']=json.dumps(colors)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Dawn.blend'),compress=True)
exec(compile(open(os.path.join(root,'export.py'),encoding='utf-8-sig').read(),'export.py','exec'))
