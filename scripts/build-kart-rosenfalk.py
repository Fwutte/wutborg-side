"""Rosenfalk 03. An air racer for Freja. Build in Blender 4.3.
All stations and local axes are in game coordinates, positive Z forward.
"""
import sys
from pathlib import Path
from functools import partial
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import material, sweep, hull, rib, blade, lathe, origins, export_kart

# The aircraft body uses elliptical stations. The smaller undertray rails
# need only four corners on each side.
hull=partial(hull,curve=((.71,0),(1,.19),(1,.69),(.713,1)))
pink=material('Paint',(.875,.216,.392),.3,.19,coat=1)
ruby=material('Raspberry',(.615,.012,.099),.32,.219,coat=.8)
cream=material('Accent',(1,.87,.667),.18,.215,coat=.7)
navy=material('Midnight',(.008,.025,.048),.49,.288)
brass=material('Brass',(1,.529,.099),.65,.197,coat=.44)
alloy=material('Aluminium',(.415,.513,.613),.795,.206)
tyre=material('Rubber',(.012,.014,.026),.019,.795)
glass=material('Sky',(.028,.247,.352),.42,.121,coat=1)
lamp=material('Lamp',(1,.859,.469),.09,.182,2.1)
tail=material('TailLamps',(1,.008,.038),.15,.22,.52)
ember=material('Afterburner',(1,.047,.224),.23,.168,1.1)


def pod(mat,sections,side=1,n=18):
    """Fuselage stations: Z, centre X, centre Y, half-beam and height radius."""
    sweep(mat,[[(side*(x+w*sin(a*tau/n)),y+h*cos(a*tau/n),z) for a in range(n)]
               for z,x,y,w,h in sections])


def disk(mat,x,y,profile,n=20,closed=True):
    lathe(mat,'z',(x,y,0),profile,n,closed=closed)


def star(project,r,offset,mat=cream):
    pts=[]
    for j in range(10):
        a=tau*j/10
        d=r*(.43 if j%2 else 1)
        pts.append(project(d*sin(a),d*cos(a)))
    blade(mat,pts,offset)


# Tapered hull and open cockpit. An uninterrupted lower chine connects
# the power unit to the circular engine cowl.
hull(navy,[(-1.415,0,.517,.142,.352),(-1.146,0,.628,.114,.407),
           (-.452,0,.621,.119,.445),(.35,0,.563,.121,.437),(1.208,0,.323,.162,.378)])
pod(ruby,[(-1.39,0,.491,.492,.333),(-.98,0,.543,.675,.416),
          (-.519,0,.46,.567,.337),(.31,0,.457,.525,.301),
          (1.021,0,.513,.405,.329),(1.227,0,.526,.353,.331)],n=14)
pod(pink,[(-1.365,0,.544,.49,.304),(-1.04,0,.603,.638,.388),
          (-.737,0,.622,.593,.426),(-.556,0,.619,.526,.456),
          (-.463,0,.532,.522,.282),(.19,0,.526,.513,.211),
          (.473,0,.553,.475,.25),(.766,0,.566,.436,.307),
          (1.129,0,.53,.399,.357),(1.27,0,.527,.372,.344)],n=20)
hull(navy,[(-.605,0,.266,.628,1.074),(-.516,0,.352,.551,1.065),
           (-.392,0,.414,.52,.751),(.308,0,.39,.53,.717),(.491,0,.335,.586,.779)])
rib(alloy,(0,.603,.48),(0,.978,.365),.036,8)
rib(brass,(-.23,.978,.365),(.23,.978,.365),.028,6)
rib(ruby,(0,.978,.364),(0,.978,.4),.065,10)
for j in range(16):
    def handle(a):
        return (.235*cos(a),.978+.152*sin(a),.365+.092*sin(a))
    rib(cream if j in (3,4) else navy,handle(tau*j/16),handle(tau*(j+1)/16),.027,6)
pod(glass,[(.415,0,.759,.382,.078),(.486,0,.781,.383,.164),
           (.58,0,.785,.311,.136),(.677,0,.779,.202,.078)],n=14)
for s in [-1,1]:
    rim=[(s*.384,.781,.486),(s*.342,.852,.486),(s*.239,.911,.486),
         (s*.131,.932,.486),(0,.946,.486)]
    for a,b in zip(rim,rim[1:]):
        rib(brass,a,b,.012,6)

# Cream engine band, inset radial cylinders, three swept propeller blades
# with ivory safety tips, and a polished rotating spinner.
cy=.533
disk(cream,0,cy,[(1.06,.394),(1.107,.419),(1.283,.419),(1.335,.385),
                 (1.327,.344),(1.265,.332),(1.1,.333)],24)
disk(brass,0,cy,[(1.097,.414),(1.113,.423),(1.14,.422),(1.14,.408)],24)
disk(ruby,0,cy,[(1.154,.419),(1.18,.422),(1.22,.422),(1.221,.408)],24)
disk(brass,0,cy,[(1.319,.399),(1.358,.373),(1.352,.337),(1.296,.346)],24)
disk(navy,0,cy,[(1.269,.354),(1.305,.353)],12,False)
for j in range(9):
    a=tau*j/9
    def rad(r,z):
        return (r*sin(a),cy+r*cos(a),z)
    rib(alloy,rad(.121,1.311),rad(.28,1.311),.039,5)
    rib(navy,rad(.235,1.318),rad(.331,1.318),.065,6)
    rib(brass,rad(.275,1.319),rad(.293,1.319),.068,6)
origins['Propeller']=(0,cy,1.404)
for j in range(3):
    a=tau*j/3-.17
    def foil(mat,sections):
        sweep(mat,[[(r*sin(a)+v*cos(a),r*cos(a)-v*sin(a),v*.21+d)
                    for v,d in [(x-w,-.017),(x-w,.006),(x,.023),(x+w,.009),(x+w,-.017)]]
                   for r,x,w in sections],group='Propeller')
    foil(navy,[(.069,0,.028),(.186,.012,.056),(.295,.041,.065),(.382,.07,.052)])
    foil(brass,[(.38,.07,.052),(.407,.079,.047)])
    foil(cream,[(.406,.079,.047),(.448,.1,.036),(.465,.107,.008)])
lathe(brass,'z',(0,0,0),[(-.104,.118),(.037,.135),(.101,.104),(.14,.059),(.154,.018)],20,'Propeller',False)
lathe(ruby,'z',(0,0,0),[(.046,.134),(.069,.127),(.072,.117),(.041,.125)],20,'Propeller')

for s in [-1,1]:
    # The strut and the front bumper carry a pair of classic nacelle lamps.
    for z in [.77,-.76]:
        rib(alloy,(s*.285,.35,z),(s*.86,.35,z),.055,8)
    rib(navy,(s*.377,.469,.403),(s*.84,.356,.748),.043,8)
    hull(ruby,[(1.105,.478,.176,.216,.323),(1.193,.626,.409,.178,.296),
               (1.309,.664,.391,.185,.294),(1.36,.636,.184,.198,.25)],s)
    hull(brass,[(1.234,.955,.079,.216,.254),(1.32,.763,.287,.208,.248),
                (1.367,.656,.189,.205,.251)],s)
    pod(pink,[(.646,.469,.544,.129,.125),(.936,.562,.506,.128,.16),
              (1.17,.648,.481,.174,.198),(1.293,.686,.479,.178,.174)],s,12)
    disk(navy,s*.686,.479,[(1.274,.161),(1.341,.138)],16,False)
    disk(brass,s*.686,.479,[(1.278,.181),(1.356,.163),(1.37,.129),(1.32,.119)],20)
    disk(lamp,s*.686,.479,[(1.338,.136),(1.387,.119),(1.403,.064)],20,False)
    # Streamlined steps, side fairings and short header pipes.
    hull(navy,[(-.399,.609,.302,.178,.396),(-.208,.67,.308,.133,.322),
               (.17,.626,.271,.131,.309),(.408,.527,.141,.161,.284)],s)
    hull(cream,[(-.364,.751,.215,.198,.286),(-.186,.749,.25,.152,.236),
                (.217,.708,.188,.161,.24),(.354,.589,.139,.199,.262)],s)
    pod(pink,[(-.436,.626,.516,.274,.261),(-.212,.642,.506,.285,.259),
              (.079,.614,.48,.263,.213),(.337,.511,.478,.215,.16),
              (.591,.406,.486,.119,.079)],s,12)
    for j in range(3):
        z=.173-j*.119
        rib(alloy,(s*.546,.389,z+.146),(s*.912,.318,z),.048,6)
        rib(navy,(s*.908,.318,z),(s*.951,.313,z-.032),.041,6)
    # Pilot wings, feathered in three tiers on a dark blue roundel.
    for j in range(3):
        y=.659-j*.062
        blade(cream,[(s*.947,y,-.211),(s*.947,y+.063,.281-.076*j),
                     (s*.947,y-.003,.19-.054*j),(s*.947,y-.047,-.176)],(-s*.126,0,0))
    def medal(mat,profile,closed=True):
        lathe(mat,'x',(0,.571,-.172),[(s*d,r) for d,r in profile],16,closed=closed)
    medal(brass,[(.866,.174),(.964,.177),(.979,.16),(.97,.14),(.891,.138)])
    medal(navy,[(.881,.151),(.98,.15)],False)
    star(lambda x,y:(s*.988,.571+y,-.172+x),.134,(-s*.017,0,0))

    # Streamlined rear spats with rounded shoulders and a cream spear.
    pod(pink,[(-1.384,.737,.506,.159,.217),(-1.237,.752,.516,.266,.313),
              (-1.132,.762,.622,.269,.229),(-.957,.776,.79,.267,.119),
              (-.745,.754,.821,.275,.109),(-.469,.708,.73,.279,.136),
              (-.363,.663,.579,.29,.238),(-.031,.561,.564,.222,.153)],s,12)
    pod(cream,[(-1.369,.802,.624,.203,.074),(-1.171,.831,.688,.204,.077),
               (-.92,.867,.794,.181,.067),(-.668,.847,.816,.129,.033)],s,12)

# One recessed tail engine with a visible rotating impeller and a fluted
# brass lip. Its centre also provides the origin of the single boost plume.
hull(navy,[(-1.419,0,.811,.209,.71),(-1.34,0,.931,.175,.734),
           (-1.133,0,.835,.156,.736)])
jy=.458
disk(ruby,0,jy,[(-1.27,.352),(-1.444,.369),(-1.504,.315),(-1.485,.268),(-1.38,.29)],24)
disk(brass,0,jy,[(-1.453,.363),(-1.503,.349),(-1.539,.305),(-1.523,.272),(-1.461,.297)],24)
disk(ember,0,jy,[(-1.511,.297),(-1.544,.288),(-1.543,.235),(-1.489,.232)],24)
disk(navy,0,jy,[(-1.49,.244),(-1.44,.245)],12,False)
origins['Impeller']=(0,jy,-1.518)
for j in range(12):
    a=j*tau/12
    blade(alloy,[(r*cos(a+b),r*sin(a+b),z) for r,b,z in [
        (.063,0,0),(.221,.206,.003),(.234,.476,.017),(.105,.397,.013)]],(0,0,.012),'Impeller')
lathe(brass,'z',(0,0,0),[(-.052,.068),(-.024,.103),(.02,.096)],16,'Impeller',False)
lathe(ember,'z',(0,0,0),[(-.068,.046),(-.045,.055)],12,'Impeller',False)
for s in [-1,1]:
    disk(brass,s*.734,.493,[(-1.326,.181),(-1.446,.162),(-1.456,.121),(-1.379,.106)],16)
    disk(tail,s*.734,.493,[(-1.417,.135),(-1.477,.123),(-1.495,.069)],14,False)
    for j in range(2):
        rib(tail,(s*.439,.421+j*.084,-1.433),(s*.598,.455+j*.084,-1.433),.021,6)
    rib(alloy,(s*.298,.234,-1.426),(s*.91,.26,-1.421),.041,6)
    rib(brass,(s*.844,.26,-1.421),(s*.986,.287,-1.36),.045,8)

# Staggered biplane aerofoils, ribbed side plates and diagonal flying wires.
def wing(y,z,w,h,chord):
    def section(x,scale,extra=0):
        return [(x,y+(.032*abs(x))+v*(h*scale+extra),z-.058*abs(x)+u*(chord*scale+extra))
                for u,v in [(-1,-.72),(-1,.614),(-.6,.862),(.36,1),(.872,.672),
                            (1,.042),(.867,-.681),(-.45,-.77)]]
    sweep(pink,[section(w*u,k) for u,k in [(-1,.316),(-.971,.814),(-.906,1),(0,1),
                                          (.906,1),(.971,.814),(1,.316)]])
    for s in [-1,1]:
        for mat,lo,hi in [(ruby,.465,.585),(cream,.594,.822),(ruby,.83,.908)]:
            sweep(mat,[section(s*w*u,1,.005) for u in (lo,hi)])
        rib(brass,(0,y+.026,z+chord),(s*w*.902,y+.032*w+.011,z+chord-.058*w),.015,6)


wing(.748,-1.292,1.103,.074,.187)
wing(1.116,-1.159,1.242,.104,.239)
for s in [-1,1]:
    for x in [.446,.958]:
        for dz in [-.114,.114]:
            rib(navy,(s*x,.762,-1.34+dz),(s*(x+.046),1.147,-1.219+dz),.035,6)
    for a,b in [(.501,.929),(.929,.501)]:
        rib(brass,(s*a,.797,-1.404),(s*b,1.133,-1.266),.012,5)
    fin=[(-.859,.871),(-.864,1.171),(-1.093,1.321),(-1.463,1.375),
         (-1.535,1.304),(-1.479,.762),(-1.252,.653)]
    blade(ruby,[(s*1.065,y,z) for z,y in fin],(-s*.076,0,0))
    blade(pink,[(s*1.076,.997+(y-.997)*.895,-1.201+(z+1.201)*.89) for z,y in fin],(-s*.021,0,0))
    blade(cream,[(s*1.085,y,z) for z,y in [(-.927,.943),(-1.437,1.319),(-1.458,1.187),
                                         (-1.011,.852)]],(-s*.018,0,0))
    star(lambda x,y:(s*1.097,.958+y,-1.114+x),.089,(-s*.026,0,0),navy)
    rib(brass,(s*1.023,.774,-1.489),(s*1.023,1.311,-1.539),.021,6)

# Whitewall tyres with three polished swept spokes like the nose propeller.
for front,z in [(True,.77),(False,-.76)]:
    for s in (-1,1):
        wheel='Wheel_'+('F' if front else 'R')+('L' if s<0 else 'R')
        origins[wheel]=(s*.83,.35,z)
        def ring(mat,profile,n=18,closed=True):
            lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
        w=.15 if front else .186
        ring(tyre,[(-w,.207),(-w,.288),(-.77*w,.33),(-.38*w,.342),(.38*w,.342),
                   (.77*w,.33),(w,.288),(w,.207)])
        ring(cream,[(w-.012,.295),(w+.008,.282),(w+.012,.226)])
        ring(brass,[(w,.235),(w+.021,.219),(w+.014,.191)])
        ring(navy,[(-w,.228),(w-.011,.212)],12,False)
        for j in range(3):
            a=tau*j/3
            blade(cream,[(s*(w+.021),r*cos(a+b),r*sin(a+b)) for r,b in [
                (.054,-.52),(.147,-.231),(.206,.22),(.19,.664),(.132,.451),(.062,.47)]],
                (-s*.039,0,0),wheel)
        ring(ruby,[(w,.081),(w+.032,.107),(w+.048,.081)],12,False)
        ring(brass,[(w+.048,.056),(w+.073,.033)],10,False)

export_kart('rosenfalk')
