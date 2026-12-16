"""Run in Blender 3.1+. X forward, Z up. Coordinates are game art, not CAD."""
import bpy, math, random, json, os
from mathutils import Vector, Euler
from math import sin,cos,pi
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
colors={'uniform':'717955','trim':'424b3e','badge':'c83824','vest':'665741','skin':'bc8965','boot':'292823','cloth':'9e997c','black':'182128','rim':'768184','rubber':'242526','glass':'264355','white':'d6ddd6','light':'ffedc0','amber':'ff9b19','rescue':'ef6c19','rock':'847f72','red':'9f3328','blue':'316988','stripe':'d6b364'}
colors.update(ochre='df981a',sand='edb13e',ore='a48650')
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
for k in [14,15,16,29,30,31]:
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
    if k==29:
        box('rescue',(.013,0,1.198),(.392,.476,.374),.048)
        for s in sides:
            box('light',(.214,.14*s,1.218),(.024,.043,.32))
        box('ochre',(.149,.343,.704),(.337,.17,.213),.02,j='arm1')
        ell('ochre',(.04,0,1.691),(.193,.169,.135))
        tube('black',(-.299,.298,.327),(-.298,.298,1.976),.012)
        box('white',(-.298,.298,1.968),(.122,.116,.067),.013)
    if k==30:
        ell('rescue',(.041,0,1.696),(.191,.183,.131))
        for s in sides:
            tube('rim',(-.354,.102*s,.958),(-.354,.102*s,1.49),.094)
            tube('light',(-.021,.304*s,1.136),(-.007,.29*s,1.19),.093,j='arm'+str(s))
            box('light',(.126,.13*s,1.294),(.061,.088,.143))
        box('rescue',(.006,0,1.03),(.396,.501,.088),.022)
    if k==31:
        box('trim',(-.305,0,1.228),(.241,.436,.494),.033)
        for s in sides:
            tube('black',(-.305,.163*s,1.379),(-.37,.163*s,2.015+.143*s),.011)
            box('blue',(.209,.141*s,1.22),(.071,.141,.218))
        ell('blue',(.04,0,1.695),(.181,.166,.125))
        box('black',(.267,0,1.069),(.074,.266,.181),.017,(0,-.33,0))
        box('glass',(.304,0,1.087),(.037,.221,.144),.012,(0,-.33,0))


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
    # Recessed doors, rubber trims and panel hardware. Local face and cab geometry
    # varies with the cowl. The box body and rear wheel arches have separate seams.
    nose=1.558-hood
    for sign in sides:
        tube('black',(nose,-.466*sign,height-.403),(nose+.005,-.166*sign,height-.254),.009)
        tube('black',(nose+.005,-.166*sign,height-.254),(nose+.005,-.437*sign,height-.277),.011)
        box(body,(cab+.34-hood*.45,.565*sign,height-.272),(.033,.023,.405))
        box('rim',(cab,.555*sign,height-.494),(.499,.017,.019))
        box('black',(cab-.135,.567*sign,height-.527),(.102,.023,.029))
        box('rim',(.517,.568*sign,.693),(.022,.015,.221))
        box('rubber',(1.288,.39*sign,.436),(.066,.23,.25))
        box('black',(-1.309,.517*sign,.304),(.046,.218,.375))
        box('red',(-1.469,.453*sign,.551),(.047,.171,.084),.008)
        box('amber',(-1.469,.453*sign,.635),(.047,.171,.058))
        box('rim',(-1.461,.438*sign,1.094),(.021,.029,.858))
        for z in [.707,.913,1.355]:
            box('black',(-1.48,.47*sign,z),(.027,.113,.033))
        for j in range(3):
            box('black',(-1.12+.59*j,.632*sign,1.049),(.142,.025,.031))
            box('light',(-1.239+.59*j,.594*sign,1.455),(.061,.018,.031))
        for x in [-.953,.994]:
            for m in range(14):
                a=m*pi/7
                box('rubber',(x+(.326 if idx==1 else .282)*cos(a),.561*sign,(.334 if idx==1 else .291)+(.326 if idx==1 else .282)*sin(a)),(.055,.153,.033),0,(0,pi*.5-a,0))
        for k in range(5):
            box('black',(1.588,-.334+k*.167,.744),(.018,.019,.21))
        box('white',(1.542,.484*sign,.436),(.054,.153,.047))
    box('trim',(-1.501,0,.391),(.13,1.198,.098),.012)
    box('white',(-1.581,0,.453),(.031,.241,.086))
    box('light',(1.645,0,.47),(.017,.214,.072))
    box('rim',(-1.46,0,1.085),(.024,.024,.922))
    if idx in [1,2,5]:
        box('black',(.431,.38,1.328),(.097,.119,.688),.015)
        tube('rim',(.422,.382,1.533),(.422,.382,1.759),.047)
        box('trim',(.448,.382,1.763),(.143,.119,.043))
    if idx in [0,4]:
        box('white',(1.023,0,height+.064),(.643,1.053,.087),.038,(0,.069,0))
    if idx in [3,5]:
        for x in [.622,1.198]:
            box('black',(x,0,height+.089),(.052,1.113,.048))
        for y in [-.49,.49]:
            box('rim',(.903,y,height+.12),(.725,.04,.047))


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
# Civil utility helicopter. The window layout, high tail and four blades
# distinguish this silhouette from the other rescue aircraft.
begin('bell407',0,20)
loft('white',[(-2.45,2.92,.043,.058),(-2.16,2.90,.085,.088),(-.97,2.8,.161,.142),(-.64,2.697,.339,.351),(-.43,2.615,.445,.428),(.47,2.61,.46,.448),(.99,2.57,.407,.383),(1.31,2.509,.305,.295),(1.46,2.455,.143,.148),(1.49,2.45,.03,.04)],24)
ell('glass',(.99,0,2.656),(.488,.422,.364),n=20)
ell('badge',(-.12,0,3.01),(.763,.318,.232),n=18)
tube('black',(-.093,0,3.099),(-.093,0,3.481),.054)
tube('rim',(-.093,0,3.30),(-.093,0,3.427),.088)
box('badge',(-2.26,0,3.156),(.203,.083,.863),.015,(0,-.276,0))
box('white',(-2.373,0,3.54),(.208,.085,.061))
box('badge',(-1.637,0,2.853),(.225,1.177,.048),.016)
for s in sides:
    box('white',(-1.64,.57*s,2.873),(.238,.045,.315),.015,(0,-.14,0))
    for x in [-.448,.653]:
        tube('rim',(x,.216*s,2.35),(x,.5*s,1.996),.029)
        tube('black',(x-.064,.501*s,1.997),(x+.064,.501*s,1.997),.041)
    tube('black',(-.833,.5*s,1.99),(1.029,.5*s,1.99),.032)
    tube('black',(1.029,.5*s,1.99),(1.233,.5*s,2.119),.032)
    tube('rim',(-.421,.47*s,2.169),(.619,.47*s,2.169),.019)
    for x in [-.328,.032,.405,.767]:
        y=(.45-.02*abs(x))*s
        box('glass',(x,y,2.738),(.333,.043,.319),.021)
        box('rim',(x-.163,y,2.692),(.015,.053,.478))
        box('black',(x+.092,y,2.516),(.072,.023,.021))
    box('badge',(.157,.422*s,2.472),(1.411,.04,.064))
    tube('white',(.751,.402*s,2.565),(.588,.334*s,2.989),.024)
    tube('rim',(-.763,.135*s,3.087),(-.524,.135*s,3.082),.081)
    tube('black',(-.774,.135*s,3.087),(-.76,.135*s,3.087),.061)
    for i in range(5):box('black',(-.482+.055*i,.282*s,3.064),(.02,.031,.094))
for i in range(10):
    a=i*.155
    tube('white',(.991+.494*cos(a),0,2.656+.37*sin(a)),(.991+.494*cos(a+.155),0,2.656+.37*sin(a+.155)),.015)
for i in range(4):
    a=pi*(.25+i*.5)
    box('black',(-.093+1.195*cos(a),1.195*sin(a),3.48),(2.344,.088,.027),0,(0,0,a),'rotor')
    box('light',(-.093+2.311*cos(a),2.311*sin(a),3.48),(.113,.092,.03),0,(0,0,a),'rotor')
    tube('rim',(-.093,0,3.48),(-.093+.241*cos(a),.241*sin(a),3.48),.038,j='rotor')
box('black',(-2.27,-.108,2.916),(.87,.028,.052),0,(0,.66,0),'tail')
tube('rim',(-2.27,-.152,2.916),(-2.27,.063,2.916),.041)
# High-wing, single-engine cargo commuter. Sculpted belly fairing and wing struts.
begin('caravan',6,20)
loft('white',[(-2.46,3.533,.035,.048),(-1.547,3.374,.191,.225),(-1.04,3.265,.295,.342),(-.815,3.267,.339,.351),(.872,3.267,.348,.368),(1.11,3.265,.329,.352),(1.431,3.199,.262,.258),(1.763,3.211,.218,.202),(2.127,3.221,.167,.178),(2.285,3.24,.11,.109)],24)
loft('rim',[(-1.011,2.983,.052,.03),(-.824,2.959,.233,.14),(.773,2.949,.233,.152),(1.107,2.976,.128,.059)])
box('badge',(-2.009,0,3.817),(.476,.089,.884),.028,(0,-.352,0))
box('white',(-2.009,0,3.544),(.472,2.063,.078),.026)
box('white',(.231,0,3.606),(.824,6.238,.122),.041)
for s in sides:
    box('badge',(.225,3.093*s,3.605),(.786,.195,.124),.041)
    box('rim',(-.016,1.78*s,3.666),(.011,2.71,.009))
    box('black',(.637,1.769*s,3.613),(.023,2.69,.044))
    for i in range(7):
        box('glass',(-.828+.255*i,.324*s,3.349),(.191,.038,.183),.017)
        box('rim',(.194,(.493+i*.393)*s,3.668),(.623,.009,.008))
    box('glass',(1.004,.316*s,3.368),(.341,.055,.209),.025)
    box('glass',(1.308,.126*s,3.407),(.199,.273,.106),.018,(0,.61,0))
    box('badge',(.164,.337*s,3.176),(2.16,.023,.048))
    box('blue',(.147,.312*s,3.11),(2.091,.042,.045))
    box('black',(1.792,.223*s,3.215),(.236,.026,.096),.01)
    for x in [-.806,-.329,.716]:
        box('rim',(x,.342*s,3.279),(.011,.012,.452))
    tube('white',(-.16,.23*s,3.008),(.181,1.926*s,3.571),.033)
    tube('rim',(-.551,.167*s,2.999),(-.641,.699*s,2.657),.035)
    tube('rubber',(-.641,.617*s,2.637),(-.641,.769*s,2.637),.149,n=20)
    tube('rim',(-.641,.768*s,2.637),(-.641,.792*s,2.637),.062)
    box('light',(.545,s*3.169,3.61),(.106,.093,.06))
tube('rim',(1.701,0,3.091),(1.71,0,2.649),.039)
tube('rubber',(1.71,-.06,2.629),(1.71,.06,2.629),.139,n=18)
tube('black',(2.149,0,3.235),(2.322,0,3.235),.118,.058)
for i in range(3):
    a=2*pi*i/3
    box('black',(2.283,.304*cos(a),3.235+.304*sin(a)),(.041,.623,.091),0,(a,0,0),'noseProp')
    box('amber',(2.283,.571*cos(a),3.235+.571*sin(a)),(.043,.077,.093),0,(a,0,0),'noseProp')
# Ocean-going harbour tug. Model the fender belt as a continuous curved path.
begin('asd2813',12,20)
def outline(c,rings):
    pts=[];faces=[]
    for z,l,w in rings:
        for k in range(32):
            a=k*pi/16
            pts.append((l*math.copysign(abs(cos(a))**.62,cos(a)),w*math.copysign(abs(sin(a))**.62,sin(a)),z))
            if len(pts)>32:
                i=len(pts)-1;j=i-k+(k+1)%32
                faces.append((i-32,j-32,j,i))
    faces.extend([list(range(32))[::-1],list(range(len(pts)-32,len(pts)))])
    shape(c,pts,faces,(0,0,0))
outline('red',[(-.15,1.702,.691),(.136,2.13,.887)])
outline('blue',[(.131,2.128,.886),(.451,2.257,1.019),(.675,2.283,1.018)])
outline('rubber',[(.434,2.296,1.044),(.621,2.321,1.071)])
outline('rim',[(.682,2.251,.977),(.715,2.25,.976)])
for x in [-1,1]:
    for i in range(6):
        tube('rubber',(x*2.211,(i-3)*.208,.72),(x*2.211,(i-2)*.208,.72),.147,n=16)
    for y in [-.38,.38]:
        tube('black',(x*1.747,y,.692),(x*1.747,y,.944),.089)
        tube('rim',(x*1.747,y,.929),(x*1.747,y,.977),.117)
box('white',(-.062,0,.996),(1.906,1.48,.58),.112)
box('badge',(-.062,0,1.255),(1.953,1.502,.094),.031)
box('white',(.113,0,1.382),(1.447,1.381,.225),.048)
box('glass',(.128,0,1.677),(1.58,1.464,.387),.123)
box('white',(.116,0,1.913),(1.714,1.595,.102),.041)
for s in sides:
    for j in range(5):
        box('white',(.855-.366*j,.736*s,1.702),(.039,.027,.417))
        box('white',(.922,.32*(j-2),1.696),(.038,.043,.411))
    for j in range(8):
        x=-1.547+j*.436
        box('rim',(x,.92*s,.889),(.026,.025,.34))
    for z in [.921,1.051]:box('white',(-.02,.921*s,z),(3.09,.023,.018))
    tube('black',(-.844,.534*s,1.224),(-1.141,.534*s,2.036),.137)
    tube('amber',(-1.034,.534*s,1.753),(-1.103,.534*s,1.949),.144)
    for i in range(3):
        box('glass',(-.342+.389*i,.738*s,1.062),(.25,.045,.157),.013)
    tube('rim',(-1.391,.33*s,.71),(-1.391,.33*s,1.064),.037)
    for x in [-1.811,1.791]:
        tube('rubber',(x,.695*s,.649),(x,.801*s,.649),.183)
    box('amber',(.137,.552*s,2.042),(.099,.086,.163))
for i in range(5):
    tube('cloth',(-1.39,-.234+i*.092,.934),(-1.39,-.144+i*.092,.934),.178,n=18)
tube('white',(-.078,0,1.924),(-.164,0,2.77),.054,.034)
for i in range(3):
    box('rim',(-.117,0,2.16+i*.246),(.067,1.079-i*.21,.052))
    tube('black',(-.092,.231*(i-1),2.168),(-.092,.231*(i-1),2.83),.009)
box('light',(-.167,0,2.811),(.097,.092,.088))


# Off-highway haul trucks. Solid tyre sets, ladders, raised cab and open body.
for idx,name in enumerate(['cat777','hd785']):
    begin(name,-9,20+idx*5)
    yellow='ochre' if not idx else 'sand'
    x0=1.129 if idx else 1.026
    box('black',(0,0,.546),(3.526,.809,.34),.065)
    box(yellow,(.236,0,.817),(3.041,1.256,.286),.053)
    for s in sides:
        for x in [-1.042,x0]:
            tube('rubber',(x,.556*s,.471),(x,.943*s,.471),.467,n=28)
            for i in range(21):
                a=2*pi*i/21
                box('rubber',(x+.466*cos(a),.767*s,.471+.466*sin(a)),(.054,.327,.043),0,(0,.5*pi-a,0))
            for w,r,c in [(.956,.286,yellow),(.972,.214,'black'),(.989,.161,yellow),(1.002,.086,'rim')]:
                tube(c,(x,.923*s,.471),(x,w*s,.471),r,n=18)
            for j in range(7):
                a=2*pi*j/7
                tube('rim',(x+.126*cos(a),.985*s,.471+.126*sin(a)),(x+.126*cos(a),1.002*s,.471+.126*sin(a)),.018,n=6)
        box(yellow,(-.601,.826*s,1.319),(2.481,.124,.583),.045,(0,.068,0))
        box(yellow,(-.602,.839*s,1.657),(2.562,.147,.122),.018,(0,.069,0))
        for j in range(6):
            x=-1.704+.399*j
            box(yellow,(x,.905*s,1.354-.069*x),(.093,.061,.528),.008,(0,-.211,0))
        box('rim',(-.031,.686*s,.543),(.499,.166,.409),.059)
        box('black',(.639,.799*s,.743),(.081,.247,.49))
        tube('rim',(.675,.794*s,1.035),(.675,.794*s,1.856),.052)
        tube('black',(.675,.794*s,1.812),(.675,.794*s,1.944),.054)
        box('light',(1.792,.588*s,1.021),(.058,.199,.104),.014)
        box('red',(-1.72,.449*s,.703),(.071,.165,.082))
    box(yellow,(-.605,0,1.034),(2.496,1.604,.134),.039,(0,.067,0))
    box('rim',(-.651,0,1.104),(2.432,1.557,.036),0,(0,.067,0))
    box(yellow,(.612,0,1.419),(.119,1.788,.92),.027,(0,.135,0))
    box(yellow,(-1.889,0,1.244),(.123,1.769,.434),.034,(0,-.35,0))
    box(yellow,(1.157,0,1.069),(1.263,1.874,.159),.032)
    box('black',(1.754,0,.845),(.066,.923,.591),.028)
    for q in range(8):box('rim',(1.796,0,.61+q*.061),(.017,.836,.019))
    box(yellow,(1.787,0,.474),(.182,1.399,.139),.031)
    box('badge',(1.807,0,1.097),(.041,.789,.099))
    box(yellow,(1.116,.321,1.353),(.787,.765,.46),.046)
    box('glass',(1.136,.321,1.611),(.755,.749,.391),.046)
    for q in [-1,1]:
        for s in [-1,1]:box(yellow,(1.14+q*.351,.321+.346*s,1.636),(.041,.036,.412))
    box(yellow,(1.123,.321,1.839),(.851,.791,.095),.019)
    box(yellow,(1.108,0,1.942),((1.392 if idx else 1.144),1.922,.119),.028,(0,.041,0))
    box('black',(1.125,-.45,1.291),(.586,.62,.301),.031)
    for i in range(7):box('rim',(.921+i*.071,-.462,1.448),(.024,.555,.018))
    for y in [-.757,-.513]:tube(yellow,(1.846,y,.286),(1.846,y,1.423),.018)
    for j in range(8):tube('rim',(1.848,-.757,.393+.124*j),(1.848,-.513,.393+.124*j),.018)
    for y in [-.93,.93]:
        for x in [.872,1.25,1.699]:tube(yellow,(x,y,1.143),(x,y,1.443),.017)
        tube(yellow,(.872,y,1.443),(1.699,y,1.443),.019)
    rng=random.Random(4741)
    for i in range(56):
        x=-1.588+.254*(i%8)+rng.uniform(-.07,.07)
        y=-.581+.189*(i//8)+rng.uniform(-.041,.041)
        pts=[];faces=[]
        for j in range(3):
            for m in range(6):
                angle=m*pi/3+j*.238
                r=rng.uniform(.155,.287)*[.88,1,.53][j]
                pts.append((r*cos(angle),r*sin(angle),j*.137+rng.uniform(-.064,.064)))
                if j:
                    k=len(pts)-1;l=k-m+(m+1)%6
                    faces.extend([(k-6,l-6,l),(l,k,k-6)])
        faces.extend([list(range(6))[::-1],list(range(12,18))])
        shape(['ore','rock','vest','ore','trim'][i%5],pts,faces,(x,y,1.294+.176*(1-abs(y))-.062*x+rng.uniform(-.052,.059)),joint='load')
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
