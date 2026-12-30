"""Storm, the white thunder dragon. Build with Blender 4.3. Y up, Z forward."""
import sys
from pathlib import Path
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             StormEyes=(0,1.548,.236),StormCrest=(0,1.881,-.149))
ink,night,marine='080e25','101d4b','153884'
blue,azure,teal='1755da','198fff','12d9eb'
ice,frost,white='85ffff','d4f1ff','fffefa'
mist,slate='96bfdf','497aa7'
gold,honey,flame='ffdb54','ff9c18','ed5715'
rose='ff8384'


def bolt(x,y,z,w,h,col,depth):
    patch([(x+w*u,y+h*v,z) for u,v in
           [(-.08,1),(.89,1),(.11,.193),(.826,.193),(-.58,-1),
            (-.19,-.147),(-.857,-.147)]],(0,0,depth),col,'Glow')


# A broad white skull with blue reflected light under the jaw.
part('PilotHead')
profile([(1.118,-.119,.174,.159,slate),(1.159,-.103,.288,.253,mist),
         (1.262,-.109,.408,.358,frost),(1.413,-.111,.476,.402,white),
         (1.571,-.116,.481,.404,white),(1.734,-.132,.438,.392,frost),
         (1.865,-.156,.335,.319,white),(1.931,-.168,.211,.204,frost),
         (1.952,-.172,.092,.091,azure)],28)

# Lower jaw, smile, canines and the flared snout. Use separate lips so
# the curve is also visible from a three-quarter view.
orb((0,1.209,.247),(.243,.086,.173),[mist,frost,white,white,white,frost,frost],20,6)
orb((0,1.265,.278),(.255,.075,.173),night,22,6)
orb((0,1.234,.398),(.105,.026,.049),rose,14,5)
for s in [-1,1]:
    stroke([(s*.176,1.323,.401,.034),(s*.18,1.272,.419,.03),
            (s*.175,1.219,.429,.003)],white,9)
orb((0,1.36,.293),(.254,.113,.191),[mist,frost,white,white,white,frost,frost,white,white],24,8)
for s in [-1,1]:
    orb((s*.106,1.386,.456),(.029,.021,.015),slate,10,5)
    orb((s*.105,1.388,.464),(.019,.013,.012),night,9,4)
    # A rim of three cheek plates and a swept, dark-edged ear.
    for j in range(3):
        y=1.425-j*.071
        stroke([(s*.306,y,.042,.063,.071),(s*.421,y+.013,.045,.086,.106),
                (s*(.519-j*.012),y+.041,-.015,.063,.074),
                (s*(.621-j*.028),y+.089,-.125,.006,.003)],
               [mist,frost,white,ice if not j else frost],9,axis=(0,1,0))
    def ear(k,d,col):
        pts=[(.385,1.677,-.102),(.494,1.763,-.138),(.694,1.833,-.283),
             (.618,1.65,-.238),(.526,1.553,-.119),(.399,1.527,-.082)]
        patch([(s*(.49+k*(x-.49)),1.664+k*(y-1.664),z+d) for x,y,z in pts],
              (0,-.015,-.069),col)
    ear(1,0,night)
    ear(.827,.026,teal)
    ear(.58,.051,marine)
    # Dark swept horns with a gold cuff and a luminous tip.
    horn=[(.274,1.77,-.223,.116,.13),(.36,1.876,-.242,.119,.122),
          (.455,1.956,-.298,.094,.1),(.524,2.067,-.38,.081,.077),
          (.554,2.181,-.465,.053,.056),(.562,2.286,-.531,.024,.024),
          (.547,2.349,-.577,.003,.003)]
    stroke([(s*x,y,z,w,h) for x,y,z,w,h in horn],
           [marine,blue,night,night,blue,teal,ice],14,'Lacquer')
    for j in range(2):
        x,y,z,w,h=horn[1+j]
        stroke([(s*(x-.017),y-.021,z+.009,w+.009,h+.01),
                (s*x,y,z,w+.014,h+.013),
                (s*(x+.022),y+.024,z-.018,w+.004,h+.005)],
               [honey,gold,gold] if not j else [blue,teal,ice],12,'Lacquer')
    # Fine cheek markings and a high arched brow.
    for j in range(2):
        x=.348+j*.038
        orb((s*x,1.407+j*.024,.181-j*.039),(.021,.017,.024),azure,8,4)
    stroke([(s*.075,1.721,.276,.009),(s*.134,1.753,.269,.031),
            (s*.216,1.791,.235,.034),(s*.282,1.785,.18,.011)],
           [marine,night,marine,azure],10,axis=(0,1,0))
    # Gold pivots behind the ears are also visible from the chase camera.
    orb((s*.436,1.587,-.19),(.072,.127,.144),night,12,7,'Lacquer')
    orb((s*.495,1.598,-.187),(.037,.095,.102),gold,12,7,'Lacquer')
    orb((s*.522,1.599,-.187),(.021,.064,.071),teal,12,5,'Glow')

# The lightning crest repeats on the brow, nape and jacket.
patch([(-.063,1.849,.178),(0,1.92,.1),(.063,1.849,.178),(0,1.71,.288)],
      (0,0,-.031),blue,'Lacquer')
patch([(-.041,1.846,.191),(0,1.898,.133),(.041,1.846,.191),(0,1.759,.263)],
      (0,0,-.017),ice,'Glow')
orb((0,1.531,-.477),(.244,.237,.071),marine,22,9,'Lacquer')
orb((0,1.532,-.505),(.209,.204,.059),teal,20,8,'Glow')
orb((0,1.532,-.524),(.18,.178,.053),night,20,8)
bolt(0,1.535,-.584,.125,.146,gold,.024)

# A single articulated fan of swept blue spines.
part('StormCrest')
for j,(y,z,h,w) in enumerate([(1.836,.068,.333,.132),(1.914,-.082,.446,.14),
                              (1.906,-.241,.363,.118),(1.827,-.377,.271,.095)]):
    stroke([(0,y,z,w*.69,.086),(0,y+h*.294,z-.029,w,.114),
            (0,y+h*.621,z-.112,w*.91,.091),(0,y+h*.885,z-.239,w*.47,.05),
            (0,y+h,z-.343,.005,.004)],
           [night,marine,blue,azure,ice],14,'Lacquer')
    for s in [-1,1]:
        stroke([(s*w*.84,y+h*.336,z-.043,.018),(s*w*.88,y+h*.61,z-.109,.023),
                (s*w*.48,y+h*.877,z-.236,.017),(0,y+h,z-.343,.001)],
               [blue,teal,ice,ice],6,'Glow')

# Concentric loops create a single eye surface, from eyelid to pupil.
# All rings share a pivot at iris height to keep the highlights in a blink.
part('StormEyes')
for s in [-1,1]:
    rows=[]
    colors=[]
    for cx,cy,z,w,h,col in [
        (.205,1.544,.163,.137,.15,slate),(.205,1.55,.252,.153,.17,night),
        (.205,1.55,.284,.15,.167,ink),(.204,1.545,.29,.139,.149,ink),
        (.204,1.545,.291,.136,.146,frost),(.199,1.543,.307,.13,.14,white),
        (.187,1.54,.318,.106,.129,white),(.187,1.54,.319,.104,.128,ink),
        (.187,1.54,.327,.097,.121,ink),(.187,1.54,.331,.094,.117,None),
        (.187,1.549,.344,.074,.098,None),(.187,1.554,.347,.06,.085,None),
        (.187,1.554,.348,.058,.084,ink),(.187,1.553,.354,.035,.064,ink),
        (.187,1.553,.356,.004,.006,ink)]:
        row=[]
        tint=[]
        for i in range(26):
            u,v=cos(tau*i/26),sin(tau*i/26)
            x=cx+w*u
            row.append((s*x,cy+h*v+.016*u,z-.327*(x-.171)))
            tint.append('fff883' if v<-.69 else gold if v<-.24 else honey if v<.4 else flame if v<.74 else night)
        rows.append(row)
        colors.append(col or tint)
    loft(rows,colors)
    for dx,dy,r in [(-.033,.049,.034),(.043,-.043,.014)]:
        x=s*.187+dx
        orb((x,1.55+dy,.357-.327*(abs(x)-.171)),(r,r,.012),white,10,6,'Glow')

part('PilotBody')
profile([(.539,-.166,.212,.176,ink),(.824,-.168,.274,.197,night),
         (.977,-.152,.305,.212,marine),(1.079,-.16,.279,.191,blue),
         (1.16,-.145,.162,.13,ink)],18)
profile([(1.014,-.164,.228,.2,marine),(1.05,-.164,.281,.227,teal),
         (1.091,-.151,.292,.249,blue),(1.134,-.147,.283,.232,night),
         (1.16,-.148,.225,.21,marine)],20)
orb((0,1.036,.073),(.076,.079,.03),night,12,6)
bolt(0,1.037,.112,.049,.061,gold,-.034)
for s in [-1,1]:
    stroke([(s*.234,1.065,-.047,.031),(s*.175,.971,.021,.032),
            (s*.126,.818,.018,.021)],frost,7)
    part('PilotLeft' if s<0 else 'PilotRight')
    stroke([(s*x,y,z,r) for x,y,z,r in [
        (.215,1.036,-.16,.104),(.302,1.011,-.128,.128),(.341,.891,-.028,.116),
        (.351,.871,.056,.104),(.323,.914,.174,.092),(.284,.939,.242,.085)]],
        [marine,blue,azure,marine,night,ink],12)
    orb((s*.319,1.01,-.11),(.116,.101,.132),frost,12,6,'Lacquer')
    stroke([(s*.321,.914,.159,.099),(s*.307,.926,.194,.102),
            (s*.288,.942,.233,.097),(s*.268,.964,.273,.088)],[gold,honey,teal,ice],12)
    orb((s*.247,.972,.331),(.117,.109,.114),night,12,7)
    orb((s*.18,.992,.308),(.053,.081,.064),blue,9,5)
    orb((s*.315,.969,.335),(.056,.085,.081),frost,10,6)
    for dy in (-.037,.005,.047):
        orb((s*.244,.968+dy,.418),(.067,.025,.025),azure,8,4)
    part('PilotBody')


def detail(name,mat):
    if name=='StormCrest':
        return .39
    if name=='PilotHead':
        return .43 if mat=='Glow' else .295
    return .294 if name=='StormEyes' else .184


export_pilot('storm',origins,detail,(.27,.77,1,1))
