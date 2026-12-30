"""Jadevinge 05 for Nova. Build with Blender 4.3. Y up, nose along +Z."""
import sys
from pathlib import Path
from math import sin, cos, tau
from functools import partial

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import material, sweep, hull, rib, blade, lathe, origins, export_kart

hull=partial(hull,curve=((.64,0),(.96,.2),(1,.61),(.84,.9),(.46,1)))
jade=material('Paint',(.061,.56,.331),.33,.209,coat=.95)
mint=material('Accent',(.626,1,.831),.195,.214,coat=.69)
deep=material('Malachite',(.005,.174,.137),.447,.214,coat=1)
ink=material('Indigo',(.009,.014,.052),.415,.27)
gold=material('Sunlight',(.974,.577,.143),.684,.199,coat=.5)
rubber=material('Rubber',(.011,.013,.027),.015,.72)
glass=material('Lagoon',(.016,.143,.26),.441,.122,coat=1)
uv=material('Iris',(.256,.05,.611),.23,.211,.366,coat=.9)
silk=material('Opal',(1,1,1),.26,.224,coat=.7)
glow=material('Lucent',(.065,1,.629),.13,.175,1.08)
lamp=material('Lamp',(.797,1,.929),.14,.135,2.1)
tail=material('TailLamps',(1,.017,.127),.1,.221,.5)


def pod(mat,stations,s=1,n=14):
    """Elliptical cross sections in the XY plane."""
    sweep(mat,[[(s*(x+w*sin(a*tau/n)),y+h*cos(a*tau/n),z) for a in range(n)]
               for z,x,y,w,h in stations])


def gem(mat,x,y,z,w,h,d):
    # Offset apex catches a flash as the camera passes the bevel.
    sweep(mat,[[(x+w*u*k,y+h*v*k+rise,z+depth) for u,v in
                 [(0,1),(.67,.32),(1,0),(.67,-.32),(0,-1),(-.67,-.32),(-1,0),(-.67,.32)]]
               for depth,k,rise in [(0,1,0),(d*.52,.79,0),(d,.281,.125*h)]])


# Wrapped monocoque, low seat and a two-tone oval steering yoke.
hull(ink,[(-1.424,0,.467,.168,.459),(-1.184,0,.784,.126,.495),
          (-.373,0,.693,.104,.492),(.454,0,.594,.117,.421),
          (1.194,0,.383,.18,.412),(1.444,0,.107,.232,.36)])
pod(deep,[(-1.398,0,.482,.398,.242),(-1.19,0,.524,.724,.384),
          (-.555,0,.444,.611,.362),(.121,0,.428,.538,.271),
          (.677,0,.518,.502,.207),(1.209,0,.413,.363,.19),(1.411,0,.333,.105,.044)])
hull(ink,[(-.687,0,.257,.577,1.108),(-.536,0,.372,.591,1.143),
          (-.381,0,.405,.56,.715),(.415,0,.403,.524,.711)])
rib(ink,(0,.615,.499),(0,.978,.365),.041,8)
rib(gold,(-.218,.975,.366),(.218,.975,.366),.026,6)
gem(glow,0,.978,.34,.067,.067,.061)
def handle(a):
    return (.236*cos(a),.978+.151*sin(a),.366+.091*sin(a))
for i in range(16):
    rib(mint if i in (3,4,11,12) else deep,handle(tau*i/16),handle(tau*(i+1)/16),.03,6)

# Long leaf nose. The pearl keel and gold midrib follow the crown.
nose=[(.283,0,.41,.42,.675),(.496,0,.496,.363,.818),(.754,0,.471,.273,.777),
      (1.035,0,.419,.233,.706),(1.295,0,.328,.231,.563),
      (1.484,0,.171,.265,.427),(1.539,0,.071,.291,.363)]
hull(jade,nose)
for mat,k,h in [(mint,.352,.008),(gold,.057,.016)]:
    sweep(mat,[[(a*k*w,y+b,z) for a,b in [(-1,-.027),(1,-.027),(1,h),(-1,h)]]
               for z,x,w,low,y in nose[1:]])
pod(glass,[(.421,0,.751,.366,.074),(.51,0,.784,.411,.167),
           (.615,0,.778,.345,.148),(.721,0,.748,.179,.095)],n=18)
# The inlaid jewel sits tangent to the central ridge.
for mat,w,length,h in [(gold,.106,.151,.02),(uv,.078,.115,.043)]:
    sweep(mat,[[(x*k,.763-.254*t*k+rise,.893+t*k)
                for x,t in [(0,-length),(w,0),(0,length),(-w,0)]]
               for k,rise in [(1,-.034),(1,h),(.64,h+.015)]])
for s in [-1,1]:
    # The recessed lights and flared splitter wrap the exposed front wheels.
    for z in [.77,-.76]:
        rib(ink,(s*.36,.35,z),(s*.834,.35,z),.053,8)
    hull(ink,[(.945,.431,.155,.191,.318),(1.174,.711,.336,.174,.341),
              (1.287,.598,.438,.161,.274),(1.433,.348,.316,.194,.298),
              (1.526,.117,.124,.241,.335)],s)
    hull(gold,[(1.161,1.008,.043,.241,.311),(1.296,.945,.105,.174,.223),
               (1.447,.527,.183,.194,.246),(1.533,.139,.155,.249,.3)],s)
    pod(jade,[(.378,.481,.452,.128,.081),(.737,.532,.54,.116,.147),
              (1.034,.539,.478,.172,.191),(1.171,.568,.446,.223,.201),
              (1.312,.552,.422,.198,.155)],s)
    # Almond-shaped headlamp housings with a luminous lower lid.
    def lens(mat,scale,d):
        outline=[(-.202,.014),(-.144,.088),(-.047,.133),(.107,.164),(.225,.151),
                 (.176,.019),(.087,-.069),(-.021,-.088),(-.145,-.057)]
        sweep(mat,[[(s*(.582+u*k),.411+v*k,z-.31*u*k) for u,v in outline]
                   for k,z in [(scale,1.244),(scale,1.396+d),(scale*.855,1.421+d)]])
    lens(gold,1.047,-.021)
    lens(ink,.978,.001)
    lens(lamp,.747,.017)
    # Three nested leaves build the shoulder. The inner lip frames the cockpit.
    pod(jade,[(-.912,.525,.687,.268,.256),(-.524,.563,.569,.217,.327),
              (-.232,.57,.493,.182,.238),(.128,.551,.456,.164,.186),
              (.414,.482,.471,.127,.181),(.635,.414,.498,.087,.124)],s)
    pod(mint,[(-.585,.646,.719,.141,.111),(-.232,.664,.59,.121,.09),
              (.113,.623,.555,.102,.056),(.433,.51,.616,.059,.03)],s,10)
    hull(ink,[(-.467,.637,.193,.233,.473),(-.235,.659,.191,.141,.428),
              (.127,.647,.17,.146,.39),(.462,.483,.084,.193,.391)],s)
    hull(jade,[(-.411,.775,.111,.366,.647),(-.209,.792,.174,.225,.566),
               (.065,.773,.168,.206,.462),(.3,.646,.129,.229,.351),
               (.434,.549,.046,.263,.304)],s)
    # Inset vents. Each vane is keyed into the curved side panel.
    for j in range(3):
        z=-.256+j*.111
        x=.979-j*.008
        blade(gold,[(s*x,y,z+dz) for y,dz in [
            (.314,.036),(.315,.069),(.54-j*.04,.003),(.533-j*.04,-.026)]],(-s*.116,0,0))
    blade(deep,[(s*x,y,z) for x,y,z in [(.91,.201,-.22),(.914,.258,-.22),
                                       (.853,.233,.192),(.845,.184,.19)]],(-s*.142,0,0))
    rib(glow,(s*.92,.215,-.183),(s*.866,.205,.157),.015,6)
    # Swept rear wheel fairing, following the arc of the tyre.
    pod(jade,[(-1.361,.674,.536,.139,.156),(-1.21,.713,.636,.223,.189),
              (-.987,.751,.793,.251,.116),(-.761,.767,.835,.258,.108),
              (-.519,.737,.763,.24,.103),(-.342,.704,.602,.192,.149),
              (-.123,.639,.448,.128,.109)],s)
    pod(deep,[(-1.362,.701,.509,.126,.117),(-1.187,.789,.618,.205,.135),
              (-.965,.879,.771,.138,.093),(-.708,.943,.812,.089,.067),
              (-.431,.882,.679,.094,.084)],s,10)
    # Pearl slash around the outer edge, tapered towards the front.
    sweep(mint,[[(s*(x+d),y+h*w,z) for d,h in [(-.123,-1),(.001,-1),(.014,0),(.001,1),(-.123,1)]]
                for z,x,y,w in [(-1.342,.856,.601,.015),(-1.18,.988,.721,.052),
                                (-.969,1.022,.818,.046),(-.744,1.032,.864,.033),
                                (-.55,.976,.804,.004)]])

# A cut emerald with a nested gold bezel, two hexagonal thrusters and
# bright lozenge-shaped brake lights. The wings pivot above this casing.
pod(jade,[(-1.371,0,.663,.421,.247),(-1.211,0,.681,.679,.331),
          (-.978,0,.681,.689,.366),(-.671,0,.683,.522,.411),(-.501,0,.676,.365,.357)])
hull(ink,[(-1.463,0,.338,.291,.526),(-1.383,0,.534,.189,.724),(-1.29,0,.617,.188,.801)])
gem(gold,0,.741,-1.364,.282,.252,-.083)
gem(ink,0,.741,-1.446,.236,.21,-.019)
gem(glow,0,.741,-1.468,.185,.179,-.079)
gem(mint,0,.771,-1.539,.046,.091,-.021)
for s in [-1,1]:
    for j in range(3):
        x,y=s*(.356+.163*j),.638+.041*j
        gem(ink,x,y,-1.282,.102,.105,-.145)
        gem(tail,x,y,-1.424,.076,.083,-.026)
    def port(mat,profile,closed=True):
        lathe(mat,'z',(s*.465,.361,0),profile,8,closed=closed)
    port(deep,[(-1.167,.227),(-1.424,.246),(-1.532,.202),(-1.505,.139),(-1.26,.144)])
    port(gold,[(-1.487,.228),(-1.542,.204),(-1.554,.169),(-1.46,.171)])
    port(glow,[(-1.523,.174),(-1.561,.172),(-1.559,.131),(-1.491,.132)])
    port(ink,[(-1.515,.156),(-1.398,.153)],False)
    port(uv,[(-1.522,.089),(-1.515,.109)],False)
    rib(gold,(s*.241,.191,-1.414),(s*.688,.22,-1.302),.026,6)
    rib(ink,(s*.285,.81,-1.086),(s*.521,.987,-1.027),.117,10)
    rib(gold,(s*.431,.944,-1.138),(s*.431,.944,-.97),.106,12)

# Local wing coordinates run along each spar and across the airfoil.
# Both faces carry enamel panels so the contours read from either camera.
def wing(side,upper):
    name=('Crown' if upper else 'Petal')+('L' if side<0 else 'R')
    origins[name]=(side*.431,.959 if upper else .927,-1.021 if upper else -1.089)
    angle=.943 if upper else .255
    length=1.135 if upper else .953
    width=.196 if upper else .151
    def point(u,v,d=0):
        a,b=u*length,v*width
        return (side*(a*cos(angle)-b*sin(angle)),a*sin(angle)+b*cos(angle),d-u*(.422 if upper else .339)+b*.37)
    outline=[(.001,.131),(.157,.531),(.351,.92),(.529,1.108),(.71,1.057),
             (.872,.787),(.963,.492),(1,.206),(.967,-.128),(.856,-.49),
             (.636,-.793),(.42,-.76),(.215,-.447),(.032,-.165)]
    def panel(mat,k,depth,shape=outline):
        blade(mat,[point(.512+(u-.512)*k,v*k,depth) for u,v in shape],(0,0,-2*depth),name)
    panel(ink,1,.03)
    panel(gold,.967,.035)
    panel(silk,.899,.041)
    # Scalloped veins and a jewel near the tip, with mint leading edge.
    for sign in (-1,1):
        def inlay(mat,shape,d):
            blade(mat,[point(u,v,sign*d) for u,v in shape],(0,0,-sign*.009),name)
        inlay(deep,[(.081,.018),(.38,.34),(.65,.46),(.859,.376),
                    (.626,.286),(.395,.213),(.168,.017)],.046)
        inlay(deep,[(.291,.185),(.494,.28),(.617,-.591),(.46,.057)],.046)
        inlay(mint,[(.204,.511),(.409,.886),(.581,.929),(.735,.864),
                    (.565,.79),(.445,.738)],.049)
        inlay(ink,[(.57,.289),(.754,.671),(.878,.294),(.772,-.391)],.051)
        inlay(glow,[(.64,.282),(.756,.511),(.835,.281),(.768,-.175)],.055)
        inlay(mint,[(.845,.539),(.864,.616),(.89,.479),(.869,.452)],.047)
for side in [-1,1]:
    wing(side,True)
    wing(side,False)

# Gold-rimmed turbines with swept leaf spokes.
for front,z in [(True,.77),(False,-.76)]:
    for s in [-1,1]:
        wheel='Wheel_'+('F' if front else 'R')+('L' if s<0 else 'R')
        origins[wheel]=(s*.83,.35,z)
        w=.15 if front else .186
        def ring(mat,profile,n=20,closed=True):
            lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
        ring(rubber,[(-w,.213),(-w,.272),(-.843*w,.322),(-.483*w,.342),
                     (.483*w,.342),(.843*w,.322),(w,.272),(w,.213)])
        ring(gold,[(w-.01,.262),(w+.014,.239),(w+.011,.213),(w-.022,.211)])
        ring(ink,[(-w,.226),(w-.029,.233)],16,False)
        ring(glow,[(w-.025,.216),(w-.012,.209),(w-.028,.195)])
        for j in range(5):
            a=tau*j/5
            blade(jade,[(s*(w+.014),r*cos(a+b),r*sin(a+b)) for r,b in [
                (.054,-.371),(.146,-.232),(.219,.314),(.155,.433),(.107,.298),(.06,.232)]],
                (-s*.039,0,0),wheel)
        ring(gold,[(w,.089),(w+.036,.076),(w+.046,.057)],12,False)
        ring(uv,[(w+.044,.055),(w+.072,.024)],8,False)

export_kart('jadevinge')
