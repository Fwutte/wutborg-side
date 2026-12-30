"""Alma, Solhale's golden lion pilot. Blender 4.3, X right, Y up, Z forward."""
import sys
from pathlib import Path
from math import cos, sin, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot, racing_eyes, racing_suit

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             AlmaEyes=(0,1.549,.265),AlmaTuft=(0,1.874,-.214))
plum,wine,ruby='311632','762440','b93946'
rust,orange,honey='d0502b','f68134','ffba42'
wheat,gold,cream='e6a25f','ffcf6e','fff2cb'
blush,ink='fb9e8a','361a2d'

part('PilotHead')
# Broad scalloped mane behind the face. Outer rays extend further along the sides.
profile([(1.136,-.247,.228,.24,wine),(1.209,-.29,.418,.274,ruby),
         (1.355,-.316,.526,.304,rust),(1.526,-.313,.558,.325,orange),
         (1.698,-.308,.555,.33,orange),(1.848,-.288,.49,.289,honey),
         (1.98,-.272,.377,.227,orange),(2.05,-.265,.221,.145,rust)],24)
for i in [-5,-4,-3,-2,-1,1,2,3,4,5,6]:
    a=tau*i/12
    x,y=sin(a),cos(a)
    k=1 if i%2 else .93
    stroke([(x*.222,1.606+y*.194,-.251,.095,.075),
            (x*.435,1.613+y*.388,-.28,.157,.142),
            (x*.57,1.614+y*.498,-.297,.14,.123),
            (x*.655*k+.04,1.617+y*.596*k,-.395,.078,.09),
            (x*.699*k+.054,1.634+y*.664*k,-.476,.003)],
           [wine,ruby,rust,orange,honey if i%2 else gold],11,axis=(0,0,1))
    stroke([(x*.53,1.616+y*.469,-.401,.021),
            (x*.62+.018,1.616+y*.547,-.414,.027),
            (x*.697*k+.046,1.63+y*.659*k,-.481,.001)],
           [rust,honey,gold],7,axis=(0,0,1))
# Face is warm gold with a pale muzzle, chin and eye masks.
profile([(1.114,-.106,.151,.152,wheat),(1.166,-.107,.306,.25,honey),
         (1.272,-.119,.396,.32,gold),(1.424,-.138,.448,.403,gold),
         (1.593,-.139,.45,.406,gold),(1.736,-.147,.391,.369,honey),
         (1.843,-.145,.322,.292,gold),(1.901,-.152,.184,.174,wheat)],26)
orb((0,1.245,.235),(.228,.105,.15),[wheat,wheat,gold,cream,cream,gold,gold],18,6)
orb((0,1.298,.287),(.211,.068,.134),ink,18,6)
orb((0,1.27,.383),(.062,.014,.039),blush,12,4)
for s in (-1,1):
    orb((s*.115,1.354,.287),(.19,.109,.147),[wheat,gold,cream,cream,cream,cream,gold],16,6)
    for dx,dy in [(0,0),(.04,.023),(.078,-.015)]:
        orb((s*(.147+dx),1.348+dy,.425-.53*dx),(.012,.012,.008),wine,8,4)
    stroke([(s*.06,1.679,.269,.006),(s*.127,1.719,.268,.025),
            (s*.223,1.741,.249,.031),(s*.31,1.712,.171,.005)],wine,9,axis=(0,1,0))
    orb((s*.427,1.829,-.127),(.13,.129,.114),honey,14,7)
    orb((s*.438,1.834,-.038),(.083,.081,.046),blush,12,6)
    orb((s*.433,1.786,.014),(.052,.026,.028),cream,12,5)
    orb((s*.521,1.756,-.018),(.033,.044,.035),gold,10,5,'Lacquer')
patch([(-.101,1.413,.391),(-.065,1.444,.415),(.064,1.444,.415),
       (.103,1.414,.392),(0,1.348,.447)],(0,-.013,-.045),wine,'Lacquer')
orb((-.017,1.427,.427),(.046,.014,.009),blush,10,5)
# Solhale's sun medallion. The alternating points echo the tail lamps and wheel hubs.
orb((0,1.592,-.622),(.232,.228,.056),wine,20,7,'Lacquer')
patch([(r*sin(i*tau/20),1.592+r*cos(i*tau/20),-.679)
       for i in range(20) for r in [.219 if i%2==0 else .151]],(0,0,.033),gold,'Lacquer')
orb((0,1.592,-.687),(.131,.128,.021),orange,20,5,'Lacquer')
orb((0,1.592,-.702),(.098,.096,.018),cream,18,5,'Glow')

part('AlmaTuft')
for j,(x,y,z,end) in enumerate([(-.227,2.053,-.145,-.337),
                                (-.078,2.245,-.124,-.446),
                                (.117,2.178,-.084,-.499),
                                (.273,2.029,-.141,-.527)]):
    stroke([(x*.79,1.783,z+.022,.097),(x*.99,1.90,z+.075,.142,.133),
            (x+.034,y-.061,z+.028,.123,.109),(x+.109,y,z-.084,.074,.061),
            (x+.123,y-.039,end,.002)],
           [rust,orange,honey,gold,honey],12)
    stroke([(x,1.935,z+.176,.014),(x+.042,y-.048,z+.127,.02),
            (x+.101,y+.035,z-.063,.012),(x+.125,y-.036,end,.002)],
           [orange,honey,cream,gold],8)
part('AlmaEyes')
racing_eyes(.182,1.548,.29,.145,.145,.14,('fff2a1','ffb154','e96b3a','792443'),True)
racing_suit(ruby,cream,gold,plum,wine,1.0)


def detail(name,mat):
    return {'AlmaTuft':.242,'PilotHead':.218,'AlmaEyes':.221}.get(name,.152)


export_pilot('alma',origins,detail,(1,.79,.43,1))
