"""Otto's Tordentyr 04. Build with Blender 4.3. Y up, nose along +Z."""
import sys
from pathlib import Path
from math import sin, cos, tau, sqrt
from functools import partial

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import material, sweep, hull, rib, blade, lathe, origins, export_kart

hull=partial(hull,curve=((.78,0),(1,.19),(1,.762),(.77,1)))
paint=material('Paint',(.875,.5,.055),.345,.236,coat=.95)
cream=material('Accent',(1,.847,.475),.15,.236,coat=.52)
ochre=material('Amber',(.987,.25,.006),.44,.253,coat=.6)
steel=material('Gunmetal',(.081,.123,.164),.7,.26)
black=material('Onyx',(.009,.015,.022),.41,.295)
rubber=material('Rubber',(.013,.016,.026),.025,.771)
rim=material('Titanium',(.547,.673,.767),.78,.197)
lamp=material('Lamp',(.817,1,.965),.04,.177,2.1)
tail=material('TailLamps',(1,.012,.02),.08,.203,.51)
heat=material('Dynamo',(.023,.931,.906),.26,.205,1.22)
gold=material('Bronze',(.921,.462,.072),.69,.211)
red=material('TowRed',(.81,.021,.009),.33,.24)

# Deep box frame, low bucket and padded steering wheel.
hull(black,[(-1.438,0,.603,.162,.443),(-1.197,0,.873,.126,.543),
            (-.251,0,.656,.134,.594),(.589,0,.587,.139,.546),
            (1.25,0,.674,.187,.435),(1.386,0,.537,.197,.379)])
hull(paint,[(-1.355,0,.765,.455,.831),(-.98,0,.729,.476,.866),
            (-.566,0,.595,.422,.933),(-.374,0,.541,.322,.663),
            (.19,0,.513,.346,.648),(.526,0,.566,.321,.793)])
hull(black,[(-.665,0,.344,.621,1.082),(-.512,0,.399,.603,1.148),
            (-.314,0,.445,.535,.731),(.366,0,.391,.541,.713)])
rib(steel,(0,.624,.431),(0,.978,.365),.039,8)
rib(gold,(-.224,.978,.365),(.224,.978,.365),.026,6)
rib(ochre,(0,.978,.364),(0,.978,.413),.069,8)
def handle(a):
    return (.235*cos(a),.978+.152*sin(a),.365+.092*sin(a))
for i in range(16):
    rib(paint if i in (3,4) else black,handle(tau*i/16),handle(tau*(i+1)/16),.03,6)

# Angular hood, a double race stripe and a three-port blower intake.
hull(paint,[(.302,0,.49,.451,.676),(.523,0,.612,.394,.852),
            (.808,0,.569,.336,.882),(1.224,0,.579,.332,.801),
            (1.371,0,.529,.368,.719)])
for s in [-1,1]:
    sweep(black,[[(s*x,y+dy,z) for x,dy in [(.041,-.021),(.22,-.021),(.22,.005),(.041,.005)]]
                 for z,y in [(.489,.827),(.523,.852),(.808,.882),(1.224,.801),(1.372,.719)]])
hull(steel,[(.547,0,.237,.786,.914),(.735,0,.263,.806,.973),(.913,0,.24,.853,.929)])
hull(rim,[(.537,0,.209,.897,.943),(.692,0,.297,.89,1.063),(.929,0,.312,.905,1.067)])
hull(black,[(.925,0,.281,.916,1.044),(.944,0,.276,.918,1.042)])
for i in [-1,0,1]:
    rib(heat,(.162*i-.049,.98,.951),(.162*i+.049,.98,.951),.013,6)

# Grille, layered sump guard and bull bar. Each front corner wraps round
# the headlight recess and clears the tyre at full steering lock.
hull(steel,[(1.266,0,.512,.293,.693),(1.381,0,.511,.327,.722)])
hull(black,[(1.372,0,.458,.351,.697),(1.397,0,.414,.362,.68)])
for i in range(-4,5):
    x=i*.085
    rib(steel,(x,.386,1.398),(x,.66,1.398),.015,5)
hull(steel,[(1.229,0,.73,.147,.298),(1.395,0,.677,.178,.317),(1.474,0,.482,.207,.324)])
rib(rim,(-.443,.346,1.453),(.443,.346,1.453),.042,8)
# Black shield with a gold, split horn crest.
def shield(mat,w,h,z):
    blade(mat,[(w*x,.539+h*y,z) for x,y in [(-1,.8),(0,1),(1,.8),(.788,-.34),(0,-1),(-.788,-.34)]],(0,0,-.045))
shield(gold,.181,.173,1.445)
shield(black,.155,.145,1.454)
for s in [-1,1]:
    blade(paint,[(s*x,y,1.465) for x,y in [(0,.471),(.044,.499),(.049,.554),(.095,.571),
          (.131,.628),(.076,.601),(0,.596)]],(0,0,-.02))
    for j in range(3):
        x=.109+j*.12
        rib(black,(s*x,.207,1.466),(s*x,.292,1.486),.024,5)
    rib(rim,(s*.42,.346,1.453),(s*.556,.551,1.389),.043,8)
    rib(rim,(s*.556,.551,1.389),(s*.933,.558,1.188),.043,8)
    rib(black,(s*.501,.402,1.413),(s*.635,.217,1.289),.054,6)
    hull(black,[(1.108,.758,.289,.224,.487),(1.294,.714,.252,.245,.521),
                (1.395,.65,.165,.298,.413)],s)
    hull(ochre,[(1.152,.85,.205,.251,.357),(1.292,.762,.223,.261,.364),
                (1.409,.635,.194,.295,.355)],s)
    rib(steel,(s*.658,.309,1.34),(s*.658,.309,1.416),.044,8)
    lathe(red,'z',(s*.658,.269,0),[(1.38,.074),(1.426,.078),(1.433,.047),(1.376,.043)],10)
    # Front and rear wheel arches have a black inset lip below the paint.
    def arch(z,sections):
        for mat,off,widen in [(black,-.041,.014),(paint,0,0)]:
            hull(mat,[(z+d,.769,w+widen,y+off,y+off+h) for d,w,y,h in sections],s)
    arch(.77,[(-.527,.193,.446,.14),(-.33,.227,.612,.128),(-.202,.258,.737,.088),
              (.056,.261,.766,.11),(.306,.265,.641,.186),(.46,.238,.486,.272),
              (.512,.195,.515,.182)])
    # Canted headlamp eyebrows and twin shafts of cold light.
    def face(mat,profile,depth,thick):
        blade(mat,[(s*x,y,depth-.173*(x-.531)) for x,y in profile],(0,0,-thick))
    face(black,[(.413,.694),(.985,.819),(1.008,.678),(.901,.534),(.542,.544)],1.391,.144)
    face(lamp,[(.503,.671),(.96,.775),(.914,.69),(.586,.618)],1.405,.026)
    face(heat,[(.63,.606),(.891,.661),(.866,.607),(.673,.577)],1.403,.022)
    face(paint,[(.41,.699),(.802,.817),(.995,.837),(.966,.783),(.502,.682)],1.415,.212)
    arch(-.76,[(-.573,.216,.512,.238),(-.352,.301,.649,.231),(-.12,.314,.762,.186),
               (.125,.312,.774,.213),(.326,.276,.625,.228),(.511,.217,.43,.211)])
    # Amber side markers and end caps at the rocker bar.
    blade(ochre,[(s*1.019,y,z) for y,z in [(.674,1.117),(.727,1.1),(.795,.98),(.734,.996)]],(-s*.024,0,0))
    for end in (-1,1):
        rib(steel,(s*.96,.227,end*.239),(s*.858,.282,end*.343),.047,8)
    # Chamfered side protection, ceramic sill stripe and angled cooling gills.
    hull(steel,[(-.411,.623,.251,.191,.412),(-.226,.651,.3,.151,.428),
                (.223,.669,.275,.154,.426),(.418,.559,.201,.217,.433)],s)
    hull(paint,[(-.494,.536,.223,.341,.782),(-.252,.61,.298,.289,.766),
                (.233,.607,.289,.314,.631),(.433,.549,.243,.388,.676)],s)
    rib(rim,(s*.961,.227,-.25),(s*.953,.227,.24),.036,6)
    for j in range(3):
        z=.075-j*.126
        blade(black,[(s*.916,y,z+d) for y,d in [(.385,0),(.601,.112),(.61,.036),(.414,-.072)]],(-s*.056,0,0))
    rib(steel,(s*.447,.353,-.76),(s*.84,.35,-.76),.051,6)
    rib(steel,(s*.447,.353,.77),(s*.84,.35,.77),.051,6)

# Tapered porcelain horns with gold cuffs. A ring perpendicular to the
# tangent at every station keeps the curled tips circular in silhouette.
for s in [-1,1]:
    horn=[(.609,.868,.178),(.665,1.011,.185),(.782,1.076,.164),(.867,1.099,.14),
          (.944,1.13,.119),(1.013,1.169,.101),(1.074,1.214,.085),
          (1.124,1.274,.068),(1.163,1.342,.052),(1.192,1.428,.034),(1.214,1.535,.004)]
    def section(i,k=1):
        a,b=horn[max(i-1,0)],horn[min(i+1,len(horn)-1)]
        x,y,r=horn[i]
        dx,dy=b[0]-a[0],b[1]-a[1]
        d=sqrt(dx*dx+dy*dy)
        return [(s*(x-r*k*dy*cos(t)/d),y+r*k*dx*cos(t)/d,-.817-.22*(x-.61)+r*k*sin(t))
                for t in (tau*j/14 for j in range(14))]
    sweep(black,[section(0,1.21),section(1,1.12)])
    sweep(gold,[section(1,1.145),section(2,1.079)])
    sweep(cream,[section(i) for i in range(2,9)])
    sweep(gold,[section(8,1.035),section(9),section(10)])
    rib(steel,(s*.38,.759,-.968),(s*.624,.913,-.84),.119,8)

# Rear bulkhead, split LED tail lights, central flywheel and twin tailpipes.
hull(black,[(-1.428,0,.859,.275,.756),(-1.353,0,.934,.263,.815),(-1.107,0,.919,.3,.802)])
hull(paint,[(-1.436,0,.51,.729,.957),(-1.259,0,.602,.736,1.068),(-.846,0,.543,.755,.952)])
hull(black,[(-1.447,0,.377,.736,.916),(-1.399,0,.399,.702,.913)])
for s in [-1,1]:
    # The tonneau repeats the bonnet stripe behind the cockpit.
    sweep(black,[[(s*x,y+dy,z) for x,dy in [(.041,-.021),(.22,-.021),(.22,.005),(.041,.005)]]
                 for z,y in [(-1.432,.96),(-1.259,1.068),(-.846,.952)]])
    hull(paint,[(-1.437,.734,.237,.516,.807),(-1.352,.735,.294,.437,.882),(-1.179,.712,.318,.524,.91)],s)
    hull(black,[(-1.452,.715,.244,.567,.796),(-1.39,.715,.27,.546,.794)],s)
    for j in range(3):
        x=.521+.149*j
        blade(tail,[(s*(x+d),y,-1.469) for d,y in [(-.039,.602),(.038,.602),(.102,.76),(.026,.76)]],(0,0,.035))
    hull(black,[(-1.463,.472,.303,.145,.218),(-1.32,.481,.376,.133,.322),
                (-1.106,.439,.323,.162,.312)],s)
    rib(steel,(s*.247,.151,-1.375),(s*.862,.21,-1.37),.061,6)
    rib(steel,(s*.862,.21,-1.37),(s*.86,.34,-1.274),.061,6)
    for j in range(2):
        x=.283+.467*j
        rib(ochre,(s*x,.119,-1.319),(s*x,.234,-1.498),.047,5)
    def pipe(mat,profile):
        lathe(mat,'z',(s*.52,.378,0),profile,16)
    pipe(rim,[(-1.29,.17),(-1.531,.19),(-1.58,.164),(-1.566,.139),(-1.363,.137)])
    pipe(black,[(-1.338,.151),(-1.551,.145),(-1.554,.121),(-1.336,.107)])
    pipe(heat,[(-1.521,.133),(-1.539,.124),(-1.533,.09),(-1.513,.093)])
    rib(black,(s*.52,.378,-1.446),(s*.52,.378,-1.48),.112,12)

lathe(steel,'z',(0,.459,0),[(-1.384,.279),(-1.458,.279),(-1.492,.248),(-1.489,.206),(-1.39,.208)],22)
lathe(heat,'z',(0,.459,0),[(-1.47,.226),(-1.498,.231),(-1.501,.203),(-1.455,.192)],22)
origins['Flywheel']=(0,.459,-1.505)
for j in range(5):
    a=tau*j/5
    blade(gold,[(r*cos(a+b),r*sin(a+b),0) for r,b in [(.062,0),(.204,.353),(.204,.687),(.079,.638)]],
          (0,0,.046),'Flywheel')
lathe(steel,'z',(0,0,0),[(-.013,.071),(.024,.108),(.054,.098)],12,'Flywheel',False)
lathe(ochre,'z',(0,0,0),[(-.03,.047),(-.007,.06)],6,'Flywheel',False)

# Deep-dish five spoke wheels, bevelled shoulder blocks and bronze hex nuts.
for front,z in [(True,.77),(False,-.76)]:
    for s in [-1,1]:
        wheel='Wheel_'+('F' if front else 'R')+('L' if s<0 else 'R')
        origins[wheel]=(s*.83,.35,z)
        w=.182 if front else .216
        def ring(mat,profile,n=28,closed=True):
            lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
        ring(rubber,[(-w,.192),(-w,.281),(-w*.8,.327),(w*.8,.327),(.96*w,.302),
                     (w,.279),(w,.192)])
        ring(steel,[(w-.005,.259),(w+.005,.256),(w+.006,.245),(w-.009,.243)])
        for j in range(14):
            a=tau*j/14
            sweep(black,[[(s*d,r*cos(a+b+t),r*sin(a+b+t)) for b,r in [
                (-.134,.311),(-.105,.343),(.105,.343),(.134,.311)]] for d,t in
                [(-.815*w,0),(0,.083),(.815*w,0)]],group=wheel)
        ring(paint,[(w-.011,.249),(w+.012,.233),(w+.013,.205),(w-.017,.197)])
        ring(steel,[(-w,.219),(w-.041,.214)],14,False)
        for j in range(5):
            a=tau*j/5
            blade(rim,[(s*(w+.014),r*cos(a+b),r*sin(a+b)) for r,b in [
                (.061,-.301),(.193,-.202),(.211,.199),(.127,.12),(.064,.413)]],(-s*.05,0,0),wheel)
            rib(steel,(s*(w+.011),.155*cos(a),.155*sin(a)),
                (s*(w+.023),.155*cos(a),.155*sin(a)),.014,6,wheel)
        ring(black,[(w,.089),(w+.03,.076)],12,False)
        ring(gold,[(w+.024,.06),(w+.062,.045)],6,False)

export_kart('tordentyr')
