"""Otto, Tordentyr's highland bull. Blender 4.3, X right, Y up, Z forward."""
import sys
from pathlib import Path
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot, racing_eyes, racing_suit

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             OttoEyes=(0,1.574,.247),OttoMane=(0,1.85,-.093))
espresso,brown,chestnut='351c29','623031','994127'
copper,maple,honey='ca5726','ed8024','ffa93a'
buff,cream,ivory='e79862','ffdb9c','fff5cc'
ink,steel='11172b','254359'
gold,light,ochre='ffbc22','ffe675','c26812'
teal,ice='12cbcd','9dffff'

part('PilotHead')
profile([(1.106,-.112,.192,.197,espresso),(1.155,-.104,.339,.312,brown),
         (1.263,-.112,.448,.374,chestnut),(1.413,-.118,.514,.418,brown),
         (1.573,-.132,.498,.419,brown),(1.711,-.137,.489,.395,chestnut),
         (1.854,-.143,.424,.36,chestnut),(1.938,-.137,.318,.266,brown),
         (1.994,-.161,.171,.128,espresso)],28)
# Broad, arched blaze and cheek tufts.
stroke([(0,1.403,.221,.135,.108),(0,1.58,.246,.059,.059),
        (0,1.746,.203,.117,.088),(0,1.83,.123,.094,.069)],
       [cream,ivory,cream,buff],12)
for s in (-1,1):
    for j in range(3):
        x=.457+.036*j
        y=1.242+j*.069
        stroke([(s*.288,y+.068,.073,.105,.094),(s*.39,y+.052,.042,.093,.083),
                (s*x,y+.024,-.081,.067,.068),(s*(x+.032),y-.027,-.224,.004)],
               [chestnut,brown,chestnut,copper],10,axis=(0,1,0))
    # Square brow, high at the outside corner.
    stroke([(s*.049,1.681,.284,.012),(s*.101,1.699,.295,.042,.034),
            (s*.243,1.755,.24,.05,.044),(s*.346,1.746,.143,.017),
            (s*.377,1.712,.082,.002)],espresso,10,axis=(0,1,0))
    # Folded ears and the gold racing tag.
    stroke([(s*.383,1.576,-.113,.088),(s*.501,1.58,-.143,.102,.107),
            (s*.627,1.551,-.185,.089,.073),(s*.73,1.494,-.19,.004)],
           [espresso,brown,chestnut,copper],12,axis=(0,1,0))
    stroke([(s*.447,1.582,-.058,.031),(s*.542,1.574,-.038,.052,.025),
            (s*.677,1.53,-.139,.004)],['a34434','eb8667',buff],9,axis=(0,1,0))
    if s>0:
        patch([(.585,1.539,-.069),(.633,1.536,-.069),(.668,1.48,-.069),
               (.627,1.408,-.069),(.558,1.45,-.069)],(0,0,-.04),gold,'Lacquer')
        orb((.612,1.504,-.068),(.02,.021,.01),ink,8,4)
        patch([(.612,1.482,-.063),(.64,1.457,-.063),(.612,1.436,-.063),
               (.584,1.457,-.063)],(0,0,-.012),teal,'Glow')
    # Heavy ferrules, ivory horns and polished gold tips.
    stroke([(s*.357,1.726,-.121,.105),(s*.424,1.77,-.111,.148),
            (s*.474,1.797,-.111,.149),(s*.501,1.808,-.115,.137),
            (s*.537,1.819,-.117,.138),(s*.551,1.825,-.12,.129)],
           [ink,steel,ink,teal,gold,ochre],16,'Lacquer',axis=(0,0,1))
    stroke([(s*.513,1.813,-.116,.122),(s*.616,1.854,-.119,.109),
            (s*.706,1.921,-.102,.08),(s*.762,2.017,-.062,.056),
            (s*.773,2.047,-.044,.045)],[buff,cream,ivory,ivory,cream],16,axis=(0,0,1))
    stroke([(s*.753,1.998,-.069,.068),(s*.772,2.043,-.043,.057),
            (s*.785,2.11,-.002,.025),(s*.781,2.148,.039,.001)],
           [ochre,gold,light,gold],14,'Lacquer',axis=(0,0,1))

# Rounded muzzle, inset nostrils, half-smile and brass ring.
orb((0,1.239,.239),(.281,.121,.156),[brown,chestnut,buff,cream,cream,buff,buff,buff,buff],20,8)
orb((0,1.28,.302),(.29,.084,.162),espresso,20,7)
orb((0,1.377,.319),(.335,.153,.185),
    [chestnut,buff,'ed9969','ffb97a','ffca8a',cream,cream,cream,cream],26,8)
for s in (-1,1):
    orb((s*.139,1.39,.476),(.066,.047,.021),chestnut,12,6)
    orb((s*.139,1.386,.481),(.048,.033,.019),espresso,12,6)
    for dx,dy in [(0,0),(.03,.022),(.067,-.007)]:
        orb((s*(.203+dx),1.348+dy,.464-1.09*dx),(.011,.011,.009),copper,7,4)
loft([[(r*cos(a),1.296+r*sin(a),.502+.035*sin(b)-.032*sin(a))
       for b in [tau*i/10 for i in range(10)] for r in [.092+.027*cos(b)]]
      for a in [tau*j/24 for j in range(24)]],gold,'Lacquer',True)

# Layered copper locks on the back of the head, tied with two enamel bands.
for s in (-1,1):
    for j in range(3):
        x=.14+j*.13
        z=-.534+x*x*.89
        stroke([(s*x*.62,1.915,-.24,.099,.098),(s*x,1.816,z+.049,.141,.115),
                (s*(x+.033),1.644,z-.003,.128,.088),(s*(x+.052),1.522,z-.02,.088,.047),
                (s*(x+.088),1.435+.021*j,z-.052,.004,.003)],
               [brown,copper,chestnut,brown,espresso],10)
stroke([(0,1.93,-.308,.179,.124),(0,1.797,-.493,.158,.146),
        (0,1.668,-.573,.126,.099),(0,1.551,-.587,.085,.081)],
       [maple,copper,chestnut,brown],12)
stroke([(0,1.68,-.567,.114),(0,1.629,-.585,.126),(0,1.592,-.595,.128),
        (0,1.557,-.603,.114),(0,1.531,-.608,.088)],
       [ink,gold,teal,steel,ink],14,'Lacquer')
stroke([(0,1.571,-.589,.067),(0,1.448,-.622,.133,.107),
        (0,1.342,-.643,.119,.078),(0,1.257,-.693,.003)],
       [espresso,copper,maple,honey],12)

# Swept, asymmetric forelock with separate highlights.
part('OttoMane')
for x,y,z,d in [(-.289,1.991,-.135,-.084),(.268,2.025,-.139,.082),
                (-.151,2.086,-.041,-.052),(.118,2.131,-.036,-.104),
                (.002,2.059,.107,-.154)]:
    stroke([(x,1.784,z-.118,.098,.142),(x,1.889,z,.166,.166),
            (x+d*.37,y-.054,z+.025,.137,.116),(x+d,y,z-.069,.085,.075),
            (x+d*1.6,y+.031,z-.211,.003,.003)],
           [chestnut,copper,maple,honey,maple],12)
    stroke([(x+.046,1.892,z+.118,.007),(x+d*.37+.037,y-.044,z+.124,.022),
            (x+d,y+.049,z-.033,.013),(x+d*1.54,y+.038,z-.176,.002)],
           [maple,honey,cream,honey],7)
part('OttoEyes')
racing_eyes(.208,1.574,.28,.138,.136,.185,('a8ffff','16dce6','1c70ad','162b5e'))
racing_suit(gold,steel,teal,ink,brown,1.14)


def detail(name,mat):
    return {'OttoMane':.249,'PilotHead':.257,'OttoEyes':.249}.get(name,.167)


export_pilot('otto',origins,detail,(.51,1,1,1))
