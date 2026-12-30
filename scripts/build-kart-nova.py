"""Nova, Jadevinge's axolotl pilot. Blender 4.3, X right, Y up, Z forward."""
import sys
from pathlib import Path
from math import cos, sin, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, profile, stroke, export_pilot, racing_eyes, racing_suit

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             NovaEyes=(0,1.533,.242),NovaGills=(0,1.575,-.158))

ink,jade,leaf,sea='101a38','116c6e','32bea1','7ae7bd'
mint,ivory='bdffe0','eaffea'
violet,orchid,lavender,pink='59359a','9b5bdb','cda0ff','f9c9ff'

part('PilotHead')
profile([(1.103,-.129,.187,.178,jade),(1.171,-.105,.361,.268,leaf),
         (1.284,-.104,.455,.352,sea),(1.425,-.128,.51,.393,mint),
         (1.58,-.136,.473,.407,mint),(1.723,-.142,.424,.374,sea),
         (1.84,-.172,.352,.328,sea),(1.924,-.195,.214,.221,mint),
         (1.946,-.201,.053,.058,sea)],28)
orb((0,1.305,.199),(.355,.151,.181),[leaf,sea,mint,ivory,ivory,ivory,mint,mint],24,7)
# Folded lip corners keep the smile visible in profile.
stroke([(-.201,1.331,.343,.006),(-.118,1.284,.376,.02),
        (0,1.268,.388,.033,.021),(.118,1.284,.376,.02),
        (.201,1.331,.343,.006)],ink,10,axis=(0,1,0))
stroke([(-.071,1.263,.396,.004),(0,1.251,.408,.013),
        (.071,1.263,.396,.004)],lavender,8,axis=(0,1,0))
for s in (-1,1):
    orb((s*.083,1.39,.365),(.016,.01,.012),jade,9,5)
    orb((s*.333,1.357,.23),(.113,.079,.065),mint,14,7)
    for dx,dy,col in [(.008,.003,violet),(.043,-.021,orchid),(.071,.018,lavender)]:
        orb((s*(.298+dx),1.365+dy,.298-.6*dx),(.019,.017,.013),col,9,5)
    stroke([(s*.061,1.702,.227,.006),(s*.155,1.737,.209,.029),
            (s*.242,1.723,.181,.027),(s*.321,1.687,.118,.004)],jade,9,axis=(0,1,0))
    # Flowing opal headpiece, sweeping down into the gill guards.
    stroke([(s*.102,1.879,.075,.037),(s*.302,1.821,.048,.045),
            (s*.405,1.757,-.081,.059),(s*.47,1.674,-.239,.061),
            (s*.402,1.563,-.423,.05),(s*.213,1.565,-.545,.027)],
           [ivory,mint,jade,ink,jade,sea],10,'Lacquer')
    orb((s*.49,1.62,-.159),(.061,.108,.102),ink,12,6)
    orb((s*.524,1.62,-.159),(.031,.085,.081),violet,12,6,'Lacquer')
    orb((s*.545,1.62,-.159),(.02,.031,.034),mint,10,5,'Glow')

# Faceted opal front and matching emblem above the seat.
def jewel(y,z,w,h,depth):
    rings=[[(0,y+h*r,z+d),(-w*r,y,z+d),(0,y-h*r,z+d),(w*r,y,z+d)]
           for r,d in [(1,0),(.86,depth*.23),(.63,depth*.83),(.07,depth)]]
    loft(rings,[ink,violet,[lavender,sea,mint,orchid],ivory],'Lacquer')
jewel(1.829,.19,.127,.097,.087)
jewel(1.623,-.535,.19,.173,-.108)
for s in (-1,1):
    stroke([(s*.146,1.624,-.584,.018),(s*.258,1.688,-.526,.026),
            (s*.371,1.732,-.411,.004)],ivory,8,'Glow')
    stroke([(s*.14,1.587,-.58,.017),(s*.242,1.579,-.541,.023),
            (s*.341,1.613,-.433,.005)],sea,8)

# Three ribbon-like gills per side. The pale tips preserve the silhouette at distance.
part('NovaGills')
for s in (-1,1):
    for k,(y,outer,lift,end) in enumerate([(1.465,.766,-.004,-.55),
                                        (1.572,.806,.176,-.514),
                                        (1.666,.722,.463,-.455)]):
        stroke([(s*.408,y,-.145,.052,.048),
                (s*.512,y+.036,-.205,.104,.062),
                (s*(outer-.095),y+lift*.54,-.304,.106,.067),
                (s*outer,y+lift*.88,end+.106,.064,.05),
                (s*(outer-.02),y+lift,end,.002,.003)],
                [jade,violet,orchid,lavender,pink],12,axis=(0,1,0))
        stroke([(s*.513,y+.033,-.156,.017),
                (s*(outer-.1),y+lift*.58,-.244,.029),
                (s*(outer+.014),y+lift*.88,end+.108,.021),
                (s*(outer-.021),y+lift,end,.002)],
                [violet,lavender,pink,ivory],8,axis=(0,1,0))
part('NovaEyes')
racing_eyes(.189,1.533,.277,.146,.151,.16,('fae5ff','ca88ff','794ad2','31166e'))
racing_suit(jade,ivory,lavender,ink,leaf,.94)


def detail(name,mat):
    return {'NovaGills':.29,'PilotHead':.253,'NovaEyes':.24}.get(name,.168)


export_pilot('nova',origins,detail,(.58,1,.84,1))
