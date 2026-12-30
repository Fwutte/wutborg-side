"""Bjørn's Isbryder 06. Blender 4.3, Y up, nose along +Z."""
import sys
from pathlib import Path
from math import sin, cos, tau
from functools import partial

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import (material, sweep, hull, rib, blade, lathe, origins,
                       sprint_cockpit, wheel_pivots, export_kart)

hull=partial(hull,curve=((.794,0),(1,.19),(1,.78),(.798,1)))
blue=material('Paint',(.089,.295,.807),.39,.223,coat=.95)
white=material('Accent',(.658,.836,1),.29,.251,coat=.8)
navy=material('Basalt',(.009,.021,.055),.397,.284)
steel=material('Steel',(.192,.284,.406),.758,.24)
silver=material('Alloy',(.62,.774,.872),.74,.22)
orange=material('Rescue',(.979,.136,.01),.31,.248,coat=.77)
tyre=material('Rubber',(.011,.013,.024),.057,.742)
ice=material('PolarLight',(.055,.719,1),.119,.201,1.18)
lamp=material('Lamp',(.967,.94,.691),.17,.142,1.8)
tail=material('TailLamps',(1,.023,.047),.136,.16,.48)

# Reinforced tub, stepped bonnet and split cooling grille.
sprint_cockpit(navy,navy,orange,steel)
hull(navy,[(-1.322,0,.843,.187,.624),(-.994,0,.821,.147,.687),
           (-.408,0,.658,.138,.526),(.452,0,.626,.144,.492),
           (1.13,0,.749,.152,.594),(1.322,0,.667,.205,.486)])
hull(blue,[(-1.31,0,.732,.451,.877),(-1.171,0,.742,.48,.896),
           (-.74,0,.626,.448,1.021),(-.429,0,.58,.369,.791),
           (.359,0,.524,.355,.664),(.629,0,.484,.32,.802)])
hull(blue,[(.332,0,.416,.403,.723),(.596,0,.552,.342,.922),
           (.974,0,.566,.354,.931),(1.222,0,.574,.351,.839),(1.322,0,.496,.386,.737)])
hull(white,[(.566,0,.246,.821,.92),(.96,0,.284,.867,.945),(1.248,0,.162,.792,.847)])
hull(navy,[(.659,0,.172,.914,.953),(.869,0,.211,.92,1.012),(.958,0,.184,.922,.987)])
rib(ice,(-.131,.959,.96),(.131,.959,.96),.014,6)
hull(silver,[(1.275,0,.471,.447,.79),(1.341,0,.438,.455,.78)])
hull(navy,[(1.339,0,.413,.48,.758),(1.357,0,.391,.49,.746)])
for i in range(-4,5):
    x=i*.078
    rib(steel,(x,.499,1.354),(x,.739,1.354),.015,6)

# Faceted snowflake emblem. A second, larger emblem caps the rear spare.
def flake(y,z,r,sign):
    for j in range(6):
        a=tau*j/6
        shape=[(-.059,.04),(-.063,.421),(-.312,.607),(-.253,.717),
               (-.075,.598),(-.075,.904),(0,1.03),(.075,.904),(.075,.598),
               (.253,.717),(.312,.607),(.063,.421),(.059,.04)]
        blade(white,[(r*(u*cos(a)+v*sin(a)),y+r*(v*cos(a)-u*sin(a)),z)
                     for u,v in shape],(0,0,-sign*.017))
    rib(ice,(0,y,z-sign*.025),(0,y,z+sign*.012),r*.185,6)

rib(blue,(0,.638,1.341),(0,.638,1.38),.153,12)
flake(.638,1.392,.127,1)
for s in [-1,1]:
    def front(mat,profile,closed=True):
        lathe(mat,'z',(s*.643,.665,0),profile,14,closed=closed)
    # Brushed bonnet vents on either side of the centre stripe.
    for j in range(3):
        z=.708+.086*j
        rib(steel,(s*.33,.931,z),(s*.422,.931,z),.015,6)
    # Floating headlamp rings and high cut arches.
    hull(blue,[(.219,.559,.122,.413,.671),(.491,.702,.248,.635,.804),
               (.69,.747,.276,.746,.86),(.954,.76,.275,.731,.871),
               (1.152,.726,.265,.454,.857),(1.308,.675,.204,.419,.803)],s)
    hull(white,[(.439,.748,.209,.676,.787),(.644,.801,.247,.757,.871),
                (.974,.82,.253,.753,.892),(1.199,.789,.228,.739,.85)],s)
    front(navy,[(1.233,.199),(1.344,.201),(1.36,.178)],False)
    front(silver,[(1.329,.184),(1.385,.172),(1.391,.143),(1.323,.135)])
    front(ice,[(1.362,.151),(1.406,.136),(1.409,.114),(1.357,.106)])
    front(lamp,[(1.368,.116),(1.427,.093),(1.435,.047)],False)

    # Concave V-plough, orange cutting edge, corner rails and tow loops.
    def plough(mat,x0,x1,profile):
        sweep(mat,[[(s*x,y,1.561-.226*x+dz) for y,dz in profile] for x in (x0,x1)])
    plough(steel,0,1.072,[(.121,.036),(.173,-.031),(.348,-.119),(.468,-.085),
                           (.474,-.013),(.347,-.045),(.219,.002),(.138,.067)])
    plough(silver,0,1.091,[(.439,-.054),(.449,.009),(.505,.027),(.496,-.029)])
    plough(orange,0,1.094,[(.107,.023),(.117,.081),(.179,.053),(.151,-.016)])
    for x in [.034,.936]:
        plough(navy,x,x+.078,[(.161,.043),(.244,-.022),(.444,-.048),
                              (.445,.001),(.277,.015),(.181,.059)])
    for x in [.237,.474,.711]:
        plough(white,x,x+.129,[(.213,-.014),(.219,.026),(.38,-.019),(.373,-.068)])
    rib(steel,(s*.688,.295,1.153),(s*.768,.321,1.367),.066,6)
    lathe(orange,'z',(s*.514,.291,0),[(1.395,.094),(1.514,.089),(1.527,.055),(1.38,.054)],10)

    # Door armour and rock sliders carry a mountain silhouette.
    hull(navy,[(-.396,.639,.198,.155,.559),(-.218,.714,.228,.143,.661),
               (.228,.714,.216,.151,.621),(.421,.618,.151,.216,.497)],s)
    hull(blue,[(-.5,.598,.212,.328,.826),(-.276,.729,.203,.277,.764),
               (.252,.708,.224,.269,.706),(.445,.557,.161,.371,.689)],s)
    blade(white,[(s*.946,y,z) for z,y in [(-.273,.354),(-.113,.685),(.002,.501),
          (.099,.606),(.258,.354)]],(-s*.106,0,0))
    blade(blue,[(s*.953,y,z) for z,y in [(-.174,.352),(-.103,.517),(.004,.352)]],(-s*.025,0,0))
    rib(silver,(s*.968,.247,-.276),(s*.968,.247,.268),.041,8)
    for end in [-1,1]:
        rib(orange,(s*.958,.246,end*.241),(s*.783,.211,end*.339),.052,6)

    # Separate raised searchlights swivel into turns.
    hull(blue,[(-1.354,.694,.269,.384,.795),(-1.192,.735,.304,.472,.862),
               (-.962,.752,.311,.748,.898),(-.568,.748,.301,.739,.886),
               (-.311,.628,.163,.415,.742)],s)
    hull(white,[(-1.277,.766,.256,.76,.899),(-1.054,.807,.277,.798,.986),
                (-.549,.802,.277,.781,.946),(-.303,.728,.196,.575,.764)],s)
    rib(navy,(s*.624,.593,-.342),(s*.701,1.26,-.697),.064,8)
    rib(navy,(s*.824,.812,-1.211),(s*.701,1.26,-.697),.064,8)
    rib(orange,(s*.642,.694,-.396),(s*.667,.899,-.507),.071,8)
    rib(silver,(s*.816,.834,-1.187),(s*.777,.964,-1.041),.073,8)
    rib(orange,(s*.701,1.249,-.697),(s*.701,1.384,-.697),.071,8)
    group='SpotL' if s<0 else 'SpotR'
    origins[group]=(s*.701,1.406,-.697)
    def spot(mat,profile,closed=True):
        lathe(mat,'z',(0,0,0),profile,14,group,closed)
    spot(navy,[(-.176,.076),(-.113,.162),(.105,.175),(.139,.15)],False)
    spot(orange,[(.071,.177),(.149,.177),(.171,.148),(.104,.145)])
    spot(silver,[(-.12,.153),(-.098,.177),(-.074,.174),(-.094,.151)])
    spot(lamp,[(.146,.146),(.181,.121),(.194,.068)],False)
    spot(ice,[(-.191,.046),(-.162,.069)],False)

    # Hexagonal cryo outlets and brake lamps.
    hull(navy,[(-1.418,.691,.256,.257,.746),(-1.265,.742,.289,.218,.818)],s)
    hull(navy,[(-1.439,.671,.254,.595,.826),(-1.362,.701,.266,.532,.81)],s)
    for j in range(3):
        x=.494+j*.154
        rib(tail,(s*x,.677,-1.443),(s*(x+.074),.807,-1.443),.039,6)
    def port(mat,profile,closed=True):
        lathe(mat,'z',(s*.687,.414,0),profile,8,closed=closed)
    port(silver,[(-1.326,.203),(-1.486,.223),(-1.535,.189),(-1.513,.147),(-1.324,.168)])
    port(ice,[(-1.497,.169),(-1.54,.166),(-1.537,.122),(-1.491,.134)])
    port(navy,[(-1.502,.134),(-1.461,.148)],False)
    for j in [-1,0,1]:
        w=.104 if j else .128
        rib(steel,(s*.687-w,.414+j*.056,-1.513),(s*.687+w,.414+j*.056,-1.513),.011,5)
    rib(silver,(s*.307,.218,-1.325),(s*.927,.235,-1.309),.048,6)

# Full-size spare, orange beadlock and frosted blue hub.
hull(navy,[(-1.496,0,.356,.159,.372),(-1.238,0,.541,.176,.508)])
def spare(mat,profile,closed=True):
    lathe(mat,'z',(0,.727,0),profile,22,closed=closed)
spare(tyre,[(-1.165,.225),(-1.191,.327),(-1.291,.372),(-1.439,.378),(-1.495,.337),(-1.498,.231)])
spare(orange,[(-1.458,.289),(-1.517,.28),(-1.52,.244),(-1.436,.236)])
spare(blue,[(-1.52,.244),(-1.42,.253)],False)
spare(steel,[(-1.497,.253),(-1.53,.237),(-1.531,.224),(-1.492,.217)])
for j in range(18):
    a=tau*j/18
    sweep(navy,[[(r*cos(a+b+t),.727+r*sin(a+b+t),z) for b,r in
                [(-.127,.351),(-.117,.391),(.117,.391),(.127,.351)]]
                for z,t in [(-1.263,0),(-1.438,.042),(-1.46,.047)]])
    if j%3==0:
        x,y=.263*cos(a),.727+.263*sin(a)
        rib(silver,(x,y,-1.516),(x,y,-1.532),.017,6)
flake(.727,-1.544,.212,-1)

for wheel,s,front in wheel_pivots(steel):
    w=.205 if front else .223
    def ring(mat,profile,n=22,closed=True):
        lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
    ring(tyre,[(-w,.188),(-w,.287),(-.802*w,.316),(.802*w,.316),(w,.287),(w,.188)])
    for j in range(14):
        a=tau*j/14
        sweep(navy,[[(s*d,r*cos(a+b+t),r*sin(a+b+t)) for b,r in
              [(-.157,.293),(-.133,.344),(.121,.344),(.157,.293)]]
              for d,t in [(-w,-.056),(w,.056)]],group=wheel)
    ring(silver,[(w-.021,.221),(w+.018,.228),(w+.026,.184),(w-.01,.18)])
    ring(navy,[(-w,.193),(w-.021,.189)],12,False)
    for j in range(6):
        a=tau*j/6
        blade(white,[(s*(w+.026),r*cos(a+b),r*sin(a+b)) for r,b in
                     [(.061,-.27),(.187,-.16),(.187,.16),(.061,.27)]],(-s*.042,0,0),wheel)
        rib(steel,(s*(w+.026),.146*cos(a),.146*sin(a)),
            (s*(w+.034),.146*cos(a),.146*sin(a)),.015,6,wheel)
    ring(orange,[(w,.089),(w+.047,.075)],8,False)
    ring(steel,[(w+.044,.049),(w+.062,.036)],6,False)

export_kart('isbryder')
