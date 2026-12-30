"""Månesegl 02. Build Luna's vehicle with Blender 4.3. Driver added at runtime."""
import sys
from functools import partial
from pathlib import Path
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import sweep, material, hull, rib, blade, lathe, origins, export_kart

# A sharper chine than the rounded bodywork of Sprint and Rødlyn.
hull=partial(hull,curve=((.73,0),(1,.18),(1,.58),(.862,.9),(.55,1)))

lilac=material('Paint',(.27,.18,.84),.41,.2,coat=1)
violet=material('Amethyst',(.126,.024,.434),.36,.196,coat=.95)
ink=material('Indigo',(.009,.009,.041),.34,.34)
pearl=material('Moonstone',(.77,.85,1),.29,.21,coat=.87)
chrome=material('Titanium',(.34,.41,.62),.82,.22)
gold=material('Champagne',(1,.577,.157),.56,.225,coat=.4)
rubber=material('Rubber',(.011,.013,.028),.03,.82)
glass=material('Sapphire',(.018,.138,.31),.48,.105,coat=1)
light=material('Ice',(.25,.95,1),.12,.18,1.45)
plasma=material('MoonDrive',(.06,.68,1),.16,.22,1.0)
tail=material('TailLamps',(1,.013,.129),.05,.14,.71)


def ribbon(mat,points,d,group='Chassis'):
    """Loft a narrow inlay between two curves, with a solid backing."""
    sweep(mat,[[a,b,tuple(v+w for v,w in zip(b,d)),tuple(v+w for v,w in zip(a,d))]
               for a,b in points],group=group)


def crest(project,d,r,main=gold):
    # A true crescent in local coordinates and a tiny four-point pole star.
    edge=[]
    for i in range(19):
        u=(i/18-.5)*4.52
        x,y=-cos(u),sin(u)
        a=(i/18-.5)*2.12
        edge.append((project(x*r,y*r),project((1.05-.89*cos(a))*r,.89*sin(a)*r)))
    ribbon(main,edge,d)
    star=[(0,.44),(.10,.12),(.39,0),(.10,-.1),(0,-.44),(-.10,-.1),(-.39,0),(-.10,.12)]
    blade(light,[project((x+.652)*r,y*r) for x,y in star],d)


# Twin-keel floor, deep cockpit, wraparound cockpit lip, yoke and aeroscreen.
hull(ink,[(-1.37,0,.61,.163,.545),(-1.16,0,.713,.106,.613),
          (-.74,0,.597,.119,.642),(-.33,0,.646,.13,.603),(.32,0,.626,.124,.545),
          (.94,0,.508,.137,.507),(1.39,0,.277,.157,.381),(1.57,0,.115,.179,.295)])
hull(violet,[(-1.29,0,.607,.309,.732),(-.91,0,.65,.22,.883),(-.514,0,.533,.2,.868),
             (-.123,0,.482,.242,.643),(.458,0,.499,.23,.684),(.91,0,.483,.212,.541)])
hull(ink,[(-.665,0,.26,.61,1.008),(-.54,0,.358,.51,1.064),
          (-.405,0,.393,.41,.734),(.268,0,.374,.47,.681),(.48,0,.32,.49,.739)])
hull(lilac,[(-1.29,0,.258,.573,.774),(-1.064,0,.357,.625,.852),
            (-.725,0,.374,.655,1.02),(-.604,0,.327,.687,1.096),(-.56,0,.275,.766,1.091)])
rib(chrome,(0,.57,.45),(0,.978,.365),.034)
rib(ink,(-.23,.978,.365),(.23,.978,.365),.033,8)
rib(gold,(0,.978,.366),(0,.978,.401),.06,10)
for i in range(16):
    def handle(a):
        return (.235*cos(a),.978+.152*sin(a),.365+.092*sin(a))
    rib(light if i in (3,4) else ink,handle(i*tau/16),handle((i+1)*tau/16),.026,6)
hull(glass,[(.402,0,.406,.666,.812),(.463,0,.383,.677,.887),
            (.535,0,.334,.675,.892),(.623,0,.245,.643,.773),(.68,0,.124,.65,.732)])

# Tapered violet centre spine between two separate pearl pontoons.
hood=[(.321,0,.419,.406,.708),(.551,0,.439,.363,.761),(.692,0,.415,.319,.721),
      (1.234,0,.338,.231,.531),(1.406,0,.244,.204,.433),(1.535,0,.147,.219,.345),
      (1.595,0,.053,.257,.302)]
hull(lilac,hood)
# Rounded medallion and crescent set flush to the sloping bonnet.
def bonnet(x,y,depth):
    z=.947-y*.944
    return (x,.721-(z-.692)*.190/.542+depth,z)


for mat,r,h in [(gold,.188,.009),(violet,.173,.015)]:
    blade(mat,[bonnet(r*cos(i*tau/28),r*sin(i*tau/28),h) for i in range(28)],(0,-.019,0))
crest(lambda x,y:bonnet(x,y,.029),(0,-.018,0),.126,pearl)

for s in [-1,1]:
    # The silver tips frame the nose but leave the front wheels fully exposed.
    for z in [.77,-.76]:
        rib(chrome,(s*.264,.342,z),(s*.83,.35,z),.052,8)
    rib(ink,(s*.427,.37,.398),(s*.815,.35,.77),.047,8)
    rib(violet,(s*.457,.494,.51),(s*.82,.36,.78),.037,8)
    hull(ink,[(.493,.442,.119,.267,.563),(.998,.478,.144,.186,.458),
              (1.176,.58,.303,.151,.407),(1.291,.58,.41,.13,.364),
              (1.446,.46,.346,.134,.3),(1.56,.246,.165,.161,.27)],s)
    hull(violet,[(1.136,.681,.244,.156,.211),(1.26,.643,.386,.121,.207),
                 (1.382,.559,.376,.136,.208),(1.546,.341,.273,.159,.219)],s)
    ribbon(plasma,[((s*x,.193,z), (s*x,.162,z)) for x,z in
                   [(.284,1.561),(.618,1.561),(.945,1.392),(1.04,1.269)]],(-s*.022,0,-.045))
    hull(pearl,[(.178,.404,.125,.489,.689),(.566,.492,.119,.462,.726),
                (.968,.531,.119,.38,.639),(1.148,.613,.184,.324,.572),
                (1.269,.62,.284,.257,.522),(1.412,.521,.241,.205,.415),
                (1.527,.36,.15,.198,.306),(1.57,.246,.055,.22,.253)],s)
    # Wrapped lens, dark bezel and outboard daytime running light.
    lens=[(.295,.302,1.574,.052),(.438,.366,1.547,.112),
          (.673,.449,1.473,.151),(.832,.491,1.385,.127),(.928,.505,1.316,.064)]
    for mat,t,b,d,depth in [(ink,0,1,0,.108),(light,.203,.536,.009,.012),(plasma,.689,.805,.008,.013)]:
        ribbon(mat,[((s*x,y-t*w,z+d),(s*x,y-b*w,z+d)) for x,y,z,w in lens],
               (-s*depth*.45,-.003,-depth))
    # Fine gold piping follows the converging bonnet seams.
    ribbon(gold,[((s*w*.49,y+.006,z),(s*w*.55,y+.006,z)) for z,_,w,_,y in hood[1:]],(0,-.015,0))

    # Sculpted side intake with a scalloped sill and recessed horizontal slats.
    hull(violet,[(-.405,.682,.265,.191,.725),(-.293,.694,.292,.144,.746),
                 (-.059,.681,.262,.127,.64),(.196,.664,.215,.132,.467),
                 (.37,.599,.13,.182,.34)],s)
    hull(ink,[(-.335,.869,.124,.224,.651),(-.203,.825,.147,.185,.599),
              (.08,.808,.133,.178,.42),(.329,.737,.073,.189,.276)],s)
    for i in range(3):
        length=.25-.107*i
        rib(chrome,(s*.986,.289+.109*i,-.277),(s*(.899+.032*i),.243+.06*i,length),.016,6)
    hull(pearl,[(-.401,.78,.228,.186,.303),(-.244,.817,.205,.131,.244),
                (.065,.792,.19,.132,.219),(.345,.682,.181,.169,.254)],s)
    ribbon(plasma,[((s*x,y,z),(s*x,y-.026,z)) for x,y,z in
                    [(.982,.28,-.38),(1.024,.213,-.242),(.99,.201,.06),(.858,.228,.347)]],(-s*.044,0,0))
    # Rear wheel pods sweep into the cockpit rails.
    hull(lilac,[(-1.377,.712,.196,.424,.651),(-1.241,.743,.296,.294,.762),
                (-1.127,.787,.269,.486,.819),(-.91,.774,.267,.72,.893),
                (-.704,.769,.271,.746,.909),(-.488,.755,.267,.614,.852),
                (-.369,.729,.283,.402,.814),(-.153,.684,.269,.55,.776),
                (.194,.502,.123,.493,.709),(.438,.434,.087,.49,.68)],s)
    hull(pearl,[(-1.317,.791,.153,.594,.697),(-1.146,.865,.206,.665,.823),
                (-.831,.866,.195,.776,.922),(-.648,.866,.195,.75,.911),
                (-.443,.818,.231,.628,.87),(-.272,.78,.231,.572,.778),
                (.086,.653,.174,.519,.722),(.256,.543,.105,.582,.696)],s)
    # Side crest faces outward just ahead of the rear tyre.
    lathe(ink,'x',(0,.654,-.22),[(s*.919,.163),(s*1.054,.152)],22,closed=False)
    lathe(gold,'x',(0,.654,-.22),[(s*.993,.163),(s*1.063,.144),(s*1.063,.132),(s*.99,.129)],22)
    crest(lambda x,y:(s*1.071,.654+y,-.22+s*x),(-s*.022,0,0),.104,pearl)

# Diffuser, triangular light signatures and the oval pulse engines.
hull(violet,[(-1.431,0,.776,.211,.692),(-1.34,0,.961,.186,.776),
             (-1.262,0,.97,.181,.819),(-1.07,0,.82,.267,.763)])
hull(ink,[(-1.485,0,.651,.121,.211),(-1.381,0,.879,.113,.243),(-1.122,0,.725,.154,.287)])
hull(ink,[(-1.456,0,.581,.523,.73),(-1.339,0,.815,.496,.772)])
for x in [-.645,-.308,-.163,0,.163,.308,.645]:
    blade(chrome,[(x,.085,-1.517),(x,.216,-1.504),(x,.215,-1.15),(x,.139,-1.16)],(.018,0,0))
for s in [-1,1]:
    def engine(mat,profile,close=True):
        sweep(mat,[[(s*.511+r*cos(tau*i/20)*1.264,.383+r*sin(tau*i/20)*.816,z)
                    for i in range(20)] for z,r in profile],close)
    engine(ink,[(-1.23,.25),(-1.409,.255),(-1.476,.217),(-1.474,.174),(-1.32,.161)])
    engine(chrome,[(-1.42,.258),(-1.482,.24),(-1.516,.208),(-1.511,.185),(-1.437,.211)])
    engine(plasma,[(-1.504,.2),(-1.524,.182),(-1.519,.144),(-1.46,.136)])
    engine(ink,[(-1.497,.151),(-1.467,.144)],False)
    engine(plasma,[(-1.492,.071),(-1.506,.056)],False)
    for j in [-1,0,1]:
        rib(glass,(s*.383,.383+.051*j,-1.501),(s*.639,.383+.051*j,-1.501),.009,6)
    for mat,b,h,z in [(ink,.706,.165,-1.463),(tail,.686,.061,-1.477),(tail,.608,.024,-1.474)]:
        ribbon(mat,[((s*x,b+y,z+dz),(s*x,b+y-w,z+dz)) for x,y,dz,w in
                    [(.331,-.072,0,.008),(.499,-.02,0,h*.837),
                     (.808,.036,.048,h),(.972,.034,.137,.01)]],(-s*.046,0,.091 if mat==ink else .021))
    # Cooler inset between the two engines.
    blade(ink,[(0,.518,-1.449),(s*.226,.518,-1.449),(s*.137,.26,-1.449),(0,.223,-1.449)],(0,0,.03))
    for j in range(3):
        y=.317+j*.065
        rib(chrome,(0,y,-1.454),(s*(.116+j*.026),y+.033,-1.454),.012,5)
    # Small centre pedestal and an articulated crescent wing at each shoulder.
    rib(ink,(s*.27,.675,-1.19),(s*.36,.881,-1.281),.081,10)
    pivot='Sail_L' if s<0 else 'Sail_R'
    origins[pivot]=(s*.341,.865,-1.273)
    lathe(gold,'z',(s*.342,.856,0),[(-1.31,.069),(-1.365,.054),(-1.366,.038),(-1.278,.045)],12)
    # Centreline, height, fore-aft sweep, chord and thickness in hinge space.
    arc=[(-.182,.035,-.028,.116,.067),(.004,.012,0,.181,.084),
         (.232,.013,.032,.224,.098),(.468,.085,.044,.219,.1),
         (.67,.199,.028,.189,.09),(.816,.356,-.008,.145,.076),
         (.889,.504,-.068,.104,.055),(.914,.65,-.157,.045,.026),
         (.909,.712,-.199,.007,.006)]
    def wing(mat,shape):
        sweep(mat,[[(s*(x+dx*r),y+dy*r,z+dz*w) for dx,dy,dz in shape]
                   for x,y,z,w,r in arc],group=pivot)
    wing(violet,[(0,-.84,-.83),(0,-.64,-1),(0,.12,-1),(.1,.65,-.56),
                 (0,.86,.206),(0,.59,.892),(0,-.11,1),(0,-.75,.65)])
    wing(pearl,[(0,.02,-.847),(-.19,.47,-.994),(-.33,.906,-.497),
                (-.28,1.016,.226),(-.13,.804,.93),(0,.039,1.026),(0,-.31,.91)])
    wing(plasma,[(0,-.34,-1.042),(0,.092,-1.04),(0,.23,-.92),(0,-.33,-.887)])
    wing(gold,[(0,.64,.879),(-.062,.224,1.037),(0,-.024,1.077),(0,.264,.865)])
    wing(lilac,[(0,-.86,-.72),(.16,-1.277,-.14),(.12,-1.072,.526),(0,-.4,.719)])
# The crescent medallion conceals the roots of the two moving airfoils.
lathe(ink,'z',(0,.893,0),[(-1.28,.177),(-1.474,.207),(-1.492,.193)],22,closed=False)
lathe(gold,'z',(0,.893,0),[(-1.47,.204),(-1.503,.184),(-1.503,.168),(-1.462,.168)],22)
crest(lambda x,y:(-x,.893+y,-1.512),(0,0,.028),.137,pearl)

# Recessed aero wheels with five swept turbine spokes and a luminous rim.
for front,z in [(True,.77),(False,-.76)]:
    for s in [-1,1]:
        wheel='Wheel_'+('F' if front else 'R')+('L' if s<0 else 'R')
        origins[wheel]=(s*.83,.35,z)
        def tyre(mat,profile,n=20,closed=True):
            lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
        w=.15 if front else .186
        tyre(rubber,[(-w,.212),(-w,.298),(-w*.63,.342),(-w*.13,.342),
                     (0,.334),(w*.13,.342),(w*.63,.342),(w,.298),(w,.212)])
        tyre(ink,[(-w,.225),(w-.027,.231)],10,False)
        tyre(violet,[(w-.04,.244),(w+.011,.251),(w+.019,.207),(w-.031,.192)])
        tyre(plasma,[(w+.017,.232),(w+.023,.224),(w+.021,.211),(w+.009,.205)])
        for j in range(5):
            a=tau*j/5
            blade(pearl,[(s*(w+.021),r*cos(a+b),r*sin(a+b)) for r,b in
                         [(.045,-.37),(.161,.021),(.218,.438),(.209,.86),(.132,.454),(.057,.405)]],
                  (-s*.039,0,0),wheel)
        tyre(gold,[(w,.063),(w+.031,.083),(w+.052,.054)],10,False)
        tyre(glass,[(w+.037,.048),(w+.061,.043)],10,False)

export_kart('maanesegl')
