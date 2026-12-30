"""Alma's Solhale 07. Blender 4.3, Y up, nose along +Z."""
import sys
from pathlib import Path
from math import sin, cos, tau, sqrt
from functools import partial

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from kart_mesh import (material, sweep, hull, rib, blade, lathe, origins,
                       sprint_cockpit, wheel_pivots, export_kart)

hull=partial(hull,curve=((.64,0),(.93,.126),(1,.48),(.918,.836),(.62,1)))
paint=material('Paint',(.938,.264,.051),.32,.194,coat=1)
ivory=material('Accent',(1,.781,.494),.179,.227,coat=.8)
coral=material('Hibiscus',(.831,.026,.097),.365,.197,coat=1)
plum=material('Aubergine',(.044,.009,.048),.336,.261)
tyre=material('Rubber',(.017,.014,.028),.039,.685)
gold=material('Champagne',(1,.551,.131),.733,.192,coat=.45)
chrome=material('Chrome',(.763,.774,.787),.804,.161)
glass=material('Peacock',(.026,.291,.392),.429,.123,coat=1)
sun=material('Sunrise',(1,.377,.022),.104,.219,1.1)
tail=material('TailLamps',(1,.017,.041),.13,.207,.551)
lamp=material('Lamp',(1,.875,.538),.075,.174,1.7)


def oval(mat,stations,s=1,n=16):
    sweep(mat,[[(s*(x+w*sin(a*tau/n)),y+h*cos(a*tau/n),z) for a in range(n)]
               for z,x,y,w,h in stations])


def star(mat,project,r,offset,group='Chassis'):
    blade(mat,[project(r*f*sin(i*tau/8),r*f*cos(i*tau/8))
               for i,f in enumerate((1,.32,.78,.32,1,.32,.78,.32))],offset,group)


# Dropped convertible chassis. The cockpit sill dips towards the doors.
sprint_cockpit(plum,ivory,coral,gold)
hull(plum,[(-1.417,0,.574,.199,.517),(-1.169,0,.794,.126,.541),
           (-.681,0,.638,.112,.522),(.638,0,.57,.119,.496),
           (1.176,0,.676,.158,.481),(1.392,0,.474,.211,.429)])
oval(coral,[(-1.411,0,.506,.546,.269),(-1.151,0,.533,.787,.374),
            (-.63,0,.497,.601,.332),(.057,0,.445,.562,.224),
            (.769,0,.438,.536,.265),(1.234,0,.486,.497,.208)])
oval(paint,[(-1.368,0,.618,.584,.243),(-1.161,0,.642,.751,.382),
            (-.828,0,.624,.694,.404),(-.555,0,.523,.551,.391),
            (-.304,0,.462,.504,.195),(.336,0,.463,.456,.164)])
oval(paint,[(.227,0,.527,.403,.148),(.457,0,.549,.529,.214),
            (.736,0,.526,.537,.312),(1.015,0,.499,.532,.316),
            (1.253,0,.496,.535,.244),(1.387,0,.513,.413,.162)],n=22)
oval(glass,[(.412,0,.698,.373,.093),(.492,0,.779,.411,.176),
            (.617,0,.784,.331,.122),(.698,0,.748,.209,.081)],n=18)
for s in [-1,1]:
    # Polished top rail of the flyscreen.
    pts=[(.412,.783),(.387,.847),(.305,.903),(.185,.939),(0,.959)]
    for (x,y),(u,v) in zip(pts,pts[1:]):
        rib(gold,(s*x,y,.492),(s*u,v,.492),.013,6)
    # Pinstripe spears from the windscreen down to the grille.
    sweep(ivory,[[(s*x,y+d,z) for x,d in [(a,-.04),(b,-.04),(b,.008),(a,.008)]]
                 for z,y,a,b in [(.69,.832,.012,.08),(.743,.84,.019,.101),
                                 (1.015,.816,.033,.112),(1.252,.74,.025,.089),
                                 (1.387,.674,.011,.029)]])

# Fluted chrome grille and floating sun badge.
hull(chrome,[(1.266,0,.542,.247,.577),(1.408,0,.578,.281,.612),(1.463,0,.495,.345,.574)])
hull(plum,[(1.411,0,.523,.314,.589),(1.476,0,.479,.341,.559)])
for j in range(3):
    w=.387+.057*(1-abs(j-1))
    rib(gold,(-w,.387+j*.067,1.481),(w,.387+j*.067,1.481),.013,6)
rib(coral,(0,.455,1.479),(0,.455,1.51),.126,16)
star(ivory,lambda x,y:(x,.455+y,1.518),.102,(0,0,-.013))
rib(gold,(0,.708,1.308),(0,.804,1.288),.026,8)
lathe(gold,'z',(0,.829,0),[(1.265,.088),(1.308,.086),(1.312,.064),(1.266,.064)],16)
star(sun,lambda x,y:(x,.829+y,1.313),.075,(0,0,-.02))
for s in [-1,1]:
    # Teardrop nacelles and inset circular headlights.
    oval(paint,[(.209,.514,.473,.123,.164),(.491,.522,.541,.135,.197),
                (.834,.554,.611,.131,.198),(1.062,.604,.61,.189,.205),
                (1.219,.688,.557,.257,.244),(1.334,.713,.542,.229,.215)],s)
    def light(mat,profile,closed=True):
        lathe(mat,'z',(s*.701,.563,0),profile,18,closed=closed)
    light(chrome,[(1.293,.207),(1.343,.217),(1.419,.196),(1.422,.144),(1.284,.156)])
    light(plum,[(1.361,.17),(1.43,.168),(1.452,.138),(1.322,.112)])
    light(lamp,[(1.413,.148),(1.474,.136),(1.504,.081),(1.512,.021)],False)
    rib(chrome,(s*.287,.271,1.431),(s*.781,.273,1.428),.051,8)
    rib(chrome,(s*.772,.273,1.427),(s*.981,.286,1.217),.05,8)
    rib(coral,(s*.63,.201,1.397),(s*.63,.372,1.444),.043,8)
    # Bumper return, mounting stay and streamlined top moulding.
    rib(chrome,(s*.981,.286,1.217),(s*.9,.347,1.178),.049,8)
    rib(plum,(s*.882,.33,1.182),(s*.712,.429,1.231),.066,8)
    rib(plum,(s*.47,.269,1.43),(s*.47,.312,1.311),.043,8)
    oval(gold,[(.933,.589,.764,.013,.012),(1.084,.631,.8,.034,.046),
               (1.209,.713,.788,.038,.03),(1.296,.753,.736,.016,.022)],s,8)

    # Coral running boards, pearl side panels and raised waistline.
    oval(coral,[(-.476,.633,.331,.16,.133),(-.269,.741,.29,.221,.143),
                (.126,.742,.263,.187,.122),(.412,.573,.298,.137,.094)],s,12)
    oval(paint,[(-.637,.583,.637,.225,.296),(-.357,.621,.526,.263,.263),
                (-.044,.664,.438,.246,.209),(.267,.586,.437,.242,.201),
                (.472,.486,.527,.117,.146)],s)
    ribbon=[(-.481,.868,.617,.131),(-.261,.907,.522,.112),(-.047,.922,.449,.079),
            (.129,.881,.434,.041),(.296,.801,.491,.007)]
    sweep(ivory,[[(s*(x+d),y+f*h,z) for d,f in [(-.146,-1),(0,-1),(.014,0),(0,1),(-.144,1)]]
                 for z,x,y,h in ribbon])
    for (z,x,y,h),(v,u,k,g) in zip(ribbon,ribbon[1:]):
        rib(gold,(s*x,y+h,z),(s*u,k+g,v),.018,6)
    rib(chrome,(s*.901,.226,-.259),(s*.895,.197,.139),.035,8)
    rib(chrome,(s*.901,.226,-.259),(s*.843,.264,-.333),.034,6)
    rib(chrome,(s*.895,.197,.139),(s*.814,.216,.218),.034,6)
    star(coral,lambda u,v:(s*.948,.519+v,-.23+u),.103,(-s*.041,0,0))
    # Curved rear fenders rising to a pair of rocket tail lights.
    oval(paint,[(-1.388,.765,.559,.183,.239),(-1.191,.752,.652,.274,.261),
                (-.998,.755,.795,.291,.142),(-.766,.742,.828,.29,.135),
                (-.572,.718,.784,.263,.147),(-.359,.641,.59,.229,.172),
                (-.162,.568,.501,.184,.141)],s)
    oval(ivory,[(-1.344,.838,.639,.153,.106),(-1.171,.882,.722,.17,.126),
                (-.964,.946,.801,.12,.099),(-.747,.951,.857,.093,.069),
                (-.552,.913,.81,.053,.025)],s,12)
    def rear(mat,profile,closed=True):
        lathe(mat,'z',(s*.816,.641,0),profile,16,closed=closed)
    rear(gold,[(-1.272,.162),(-1.424,.169),(-1.471,.125),(-1.306,.115)])
    rear(tail,[(-1.407,.132),(-1.479,.122),(-1.561,.078),(-1.597,.022)],False)
    rib(chrome,(s*.308,.201,-1.426),(s*.876,.28,-1.365),.047,8)
    rib(chrome,(s*.876,.28,-1.365),(s*.91,.38,-1.256),.046,8)
    rib(plum,(s*.85,.35,-1.29),(s*.799,.443,-1.298),.066,6)

    # Hinged swept fins with a cream comet and a bright leading edge.
    group='FinL' if s<0 else 'FinR'
    origins[group]=(s*.781,.803,-.936)
    shape=[(.494,-.084),(.295,.099),(.102,.242),(-.219,.49),(-.527,.675),
           (-.68,.741),(-.771,.732),(-.673,.547),(-.552,.041),(-.391,-.157)]
    def fin(mat,profile,offset,depth):
        blade(mat,[(s*(offset+.213*y),y,z) for z,y in profile],(-s*depth,0,0),group)
    fin(coral,shape,.071,.142)
    fin(paint,[(z*.933,.212+(y-.212)*.901) for z,y in shape],.082,.164)
    fin(ivory,[(.223,.012),(-.138,.254),(-.666,.651),(-.492,.328),(-.157,.13)],.089,.178)
    for (z,y),(v,u) in zip(shape,shape[1:7]):
        rib(gold,(s*.213*y,y,z),(s*.213*u,u,v),.036,6,group)
    rib(gold,(s*.153,.722,-.755),(s*.13,.596,-.693),.029,6,group)
    for face in [-1,1]:
        star(coral,lambda x,y:(s*(.213*(y+.348)+face*.102),y+.348,-.372+x),
             .106,(-s*face*.024,0,0),group)
    rib(sun,(s*.117,.56,-.704),(s*.032,.142,-.578),.027,6,group)

# Sunset medallion and a pair of fluted exhausts on the rear valance.
hull(coral,[(-1.452,0,.464,.189,.739),(-1.328,0,.734,.137,.787),(-1.061,0,.72,.166,.784)])
hull(plum,[(-1.481,0,.321,.221,.444),(-1.421,0,.411,.183,.49)])
lathe(gold,'z',(0,.687,0),[(-1.312,.298),(-1.467,.311),(-1.498,.276),(-1.411,.238)],24)
lathe(plum,'z',(0,.687,0),[(-1.489,.278),(-1.436,.277)],24,closed=False)
for j in range(12):
    a=tau*j/12
    blade(ivory,[(r*cos(a+b),.687+r*sin(a+b),-1.503) for r,b in
                 [(.181,-.163),(.258,0),(.181,.163)]],(0,0,.021))
for j in range(5):
    lo,hi=-.155+j*.064,-.105+j*.064
    x,y=sqrt(.171**2-lo**2),sqrt(.171**2-hi**2)
    blade(sun if j>1 else tail,[(-x,.687+lo,-1.509),(x,.687+lo,-1.509),
                               (y,.687+hi,-1.509),(-y,.687+hi,-1.509)],(0,0,.031))
for s in [-1,1]:
    def pipe(mat,profile,closed=True):
        lathe(mat,'z',(s*.514,.385,0),profile,18,closed=closed)
    pipe(chrome,[(-1.214,.239),(-1.423,.236),(-1.537,.193),(-1.528,.147),(-1.301,.156)])
    pipe(sun,[(-1.477,.166),(-1.554,.162),(-1.566,.121),(-1.459,.124)])
    pipe(plum,[(-1.491,.156),(-1.321,.152)],False)
    blade(coral,[(s*x,y,z) for x,y,z in [(.219,.543,-1.461),(.654,.585,-1.391),
             (.693,.876,-1.385),(.221,.811,-1.461)]],(0,0,.203))
    for j in range(3):
        y=.618+j*.073
        rib(ivory,(s*.253,y,-1.468),(s*.634,y+.056,-1.408),.018,6)

for wheel,s,front in wheel_pivots(plum):
    w=.154 if front else .186
    def ring(mat,profile,n=22,closed=True):
        lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
    ring(tyre,[(-w,.199),(-w,.276),(-.74*w,.332),(-.374*w,.342),
               (.374*w,.342),(.74*w,.332),(w,.276),(w,.199)])
    ring(ivory,[(w-.023,.307),(w+.011,.281),(w+.02,.202),(w-.022,.179)])
    ring(chrome,[(w-.012,.216),(w+.034,.202),(w+.057,.154)])
    ring(coral,[(-w,.184),(w+.053,.17),(w+.074,.107)],18,False)
    for j in range(8):
        a=tau*j/8
        blade(gold,[(s*(w+.076),r*cos(a+b),r*sin(a+b)) for r,b in
                    [(.064,-.23),(.149,0),(.066,.295)]],(-s*.036,0,0),wheel)
    ring(gold,[(w+.058,.083),(w+.096,.067),(w+.111,.027)],12,False)

export_kart('solhale')
