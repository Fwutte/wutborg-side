"""Freja, Rosenfalk's rose falcon. Blender 4.3, X right, Y up, Z forward."""
import sys
from pathlib import Path
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot, racing_eyes, racing_suit

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             FrejaEyes=(0,1.53,.252),FrejaFeathers=(0,1.916,-.21))
plum,wine,ruby='311331','761c4a','bb1249'
berry,rose,petal='e82d69','ff709e','ffb1b8'
cream,white='ffe9c9','fff9ec'
gold,light,ochre='ffb526','ffeb8a','d56515'
aqua,navy='4ef9ed','132142'

part('PilotHead')
profile([(1.132,-.117,.148,.157,plum),(1.181,-.121,.297,.287,ruby),
         (1.305,-.126,.428,.369,berry),(1.455,-.123,.478,.406,rose),
         (1.598,-.126,.474,.412,rose),(1.754,-.134,.439,.388,rose),
         (1.869,-.162,.343,.337,petal),(1.943,-.184,.233,.237,rose),
         (1.985,-.202,.059,.058,berry)],28)

# Cream chin and heart-shaped facial mask, with swept, layered cheek feathers.
orb((0,1.347,.13),(.36,.208,.202),[cream]*3+[white]*8,22,10)
for s in (-1,1):
    orb((s*.195,1.505,.123),(.232,.235,.141),white,18,9)
    for i in range(3):
        y=1.293+i*.072
        x=.468+i*.049
        stroke([(s*.216,y,.174,.059,.047),(s*.331,y+.018,.136,.096,.073),
                (s*(x-.05),y+.061,.043,.069,.059),(s*x,y+.127,-.109,.002,.003)],
               [cream,white,white,petal if i==2 else cream],10,axis=(0,1,0))
    # Eyebrow and rose falcon markings.
    stroke([(s*.059,1.653,.283,.004),(s*.118,1.691,.27,.025),
            (s*.221,1.713,.248,.024),(s*.307,1.696,.191,.003)],
           wine,8,axis=(0,1,0))
    for k in range(2):
        x=.289+.04*k
        stroke([(s*x,1.424,.26-k*.023,.016),(s*(x+.022),1.399,.259-k*.022,.011),
                (s*(x+.039),1.369,.222-k*.021,.002)],rose,7,axis=(0,0,1))

# Smiling lower bill and curved upper mandible.
orb((0,1.298,.335),(.132,.073,.102),[ochre,ochre,gold,gold,gold,gold,gold],16,6)
orb((0,1.324,.346),(.148,.051,.114),plum,16,6)
orb((0,1.304,.413),(.069,.016,.045),rose,12,4)
stroke([(0,1.382,.257,.117,.072),(0,1.393,.34,.155,.077),
        (0,1.394,.409,.117,.061),(0,1.371,.46,.069,.037),
        (0,1.314,.472,.004,.004)],[ochre,gold,light,gold,ochre],16,'Lacquer')
for s in (-1,1):
    orb((s*.057,1.444,.411),(.014,.011,.022),ochre,8,4)

# Leather flying goggles with two domed, gradient glass lenses and brass rims.
profile([(1.66,-.139,.466,.419,wine),(1.675,-.14,.483,.423,gold),
         (1.699,-.14,.484,.427,plum),(1.762,-.14,.459,.418,plum),
         (1.777,-.14,.458,.403,gold),(1.785,-.14,.449,.396,wine)],32,'Lacquer')
stroke([(-.108,1.838,.217,.034),(0,1.849,.256,.024),(.108,1.838,.217,.034)],
       gold,9,'Lacquer',axis=(0,1,0))
for s in (-1,1):
    rings=[]
    colors=[]
    for r,d,c in [(.151,-.099,plum),(.175,-.048,wine),(.174,-.009,gold),
                  (.167,.009,light),(.145,.013,gold),(.132,.012,plum),
                  (.124,.019,navy),(.098,.036,None),(.055,.05,None),(.006,.055,'234990')]:
        ring=[]
        tint=[]
        for i in range(22):
            u,v=cos(i*tau/22),sin(i*tau/22)
            ring.append((s*(.204+r*u+.28*d),1.871+.832*r*v+.456*d,
                         .182+d-.48*r*v-.38*r*u))
            tint.append('22bebb' if v<-.33 else '265ca5' if v<.32 else navy)
        rings.append(ring)
        colors.append(c or tint)
    loft(rings,colors,'Lacquer')
    stroke([(s*.156,1.946,.22,.006),(s*.193,1.964,.203,.012),
            (s*.233,1.962,.189,.003)],'c7ffff',7,'Glow',axis=(0,1,0))
    # Brass ear discs with raised stars.
    x=.453*s
    orb((x,1.666,-.093),(.063,.116,.122),plum,12,6)
    orb((s*.493,1.666,-.093),(.038,.092,.094),gold,12,6,'Lacquer')
    patch([(s*.535,1.666+r*cos(tau*i/10),-.093+r*sin(tau*i/10))
           for i in range(10) for r in [.069 if i%2==0 else .031]],(-s*.024,0,0),white)
    # Wing insignia on the back of the cap.
    for j in range(3):
        y=1.594-j*.061
        x=.399-.061*j
        stroke([(s*.039,y-.063,-.555,.029),(s*.182,y,-.525,.046,.023),
                (s*x,y+.079,-.546+x*x*1.08,.003)],white if j<2 else light,8,axis=(0,1,0))
orb((0,1.554,-.529),(.135,.138,.047),wine,16,8)
patch([(r*sin(i*tau/10),1.554+r*cos(i*tau/10),-.584) for i in range(10)
       for r in [.12 if i%2==0 else .056]],(0,0,.043),gold,'Lacquer')

part('FrejaFeathers')
for s in (-1,1,0):
    y=2.132 if s else 2.273
    stroke([(s*.082,1.87,-.172,.092,.074),(s*.122,1.979,-.221,.108,.088),
            (s*.191,y-.09,-.327,.105,.069),(s*.248,y-.014,-.52,.066,.042),
            (s*.272,y,-.661,.003,.003)],
           [wine,ruby,berry,rose,light] if s else [ruby,berry,rose,petal,cream],12)
    stroke([(s*.122,1.967,-.139,.019),(s*.19,y-.029,-.308,.028),
            (s*.243,y+.022,-.506,.015),(s*.272,y,-.662,.001)],cream,7)
part('FrejaEyes')
racing_eyes(.189,1.53,.297,.147,.162,.151,('b4fff3','21e5ca','08799c','122147'),True)
racing_suit(berry,cream,gold,plum,wine,.945)


def detail(name,mat):
    return {'FrejaFeathers':.33,'PilotHead':.265,'FrejaEyes':.273}.get(name,.167)


export_pilot('freja',origins,detail,(.92,.93,.82,1))
