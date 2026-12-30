"""Bjørn, Isbryder's mountain rescue polar bear. Blender 4.3, Y up, +Z forward."""
import sys
from pathlib import Path
from math import sin, cos, tau

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot, racing_eyes, racing_suit

origins=dict(PilotBody=(0,.82,-.18),PilotHead=(0,1.14,-.143),
             PilotLeft=(-.24,1.04,-.15),PilotRight=(.24,1.04,-.15),
             BjornEyes=(0,1.517,.264),BjornPom=(0,1.948,-.287))
navy,storm,slate='10213c','29486e','648baf'
snow,white,ice='e5f4fc','fffef3','afe4ff'
rust,red,orange,amber='b5341e','e34c17','ff711e','ffb55b'

part('PilotHead')
profile([(1.093,-.117,.174,.179,slate),(1.136,-.109,.337,.276,ice),
         (1.253,-.099,.463,.371,snow),(1.394,-.104,.516,.422,white),
         (1.542,-.129,.512,.409,white),(1.679,-.154,.478,.391,snow),
         (1.82,-.159,.399,.327,snow),(1.896,-.162,.281,.226,ice)],28)
for s in (-1,1):
    orb((s*.441,1.771,-.131),(.173,.193,.139),[ice,snow,white,white,snow,ice,snow],16,6)
    orb((s*.466,1.777,-.02),(.106,.121,.047),slate,14,6)
    orb((s*.466,1.774,.011),(.077,.085,.024),'e4adad',12,6)
    for j in range(2):
        x=.404+.067*j
        stroke([(s*.308,1.329+.064*j,.129,.072,.062),
                (s*x,1.348+.066*j,.082,.107,.068),
                (s*(x+.088),1.371+.07*j,-.043,.061,.042),
                (s*(x+.093),1.391+.087*j,-.223,.001)], [ice,white,snow,ice],9,axis=(0,1,0))
    stroke([(s*.056,1.659,.268,.004),(s*.147,1.694,.262,.031),
            (s*.254,1.706,.216,.026),(s*.327,1.674,.177,.004)],storm,9,axis=(0,1,0))
# Round nose pad, sculpted snout and a small smile.
orb((0,1.243,.251),(.257,.099,.156),[slate,ice,snow,white,white,snow,snow],20,6)
stroke([(-.189,1.287,.33,.007),(-.104,1.247,.392,.021),
        (0,1.239,.427,.022),(.104,1.247,.392,.021),
        (.189,1.287,.33,.007)],navy,9,axis=(0,1,0))
orb((0,1.337,.309),(.291,.127,.177),[snow,snow,white,white,white,white,snow,snow],22,7)
stroke([(0,1.291,.443,.037,.025),(0,1.354,.479,.106,.036),
        (0,1.404,.463,.121,.044),(0,1.434,.426,.094,.035)],
       [navy,navy,storm,slate],14,'Lacquer')
orb((-.028,1.412,.478),(.046,.016,.009),ice,10,5)
for s in (-1,1):
    for x,y,z in [(.161,1.314,.46),(.187,1.29,.437),(.215,1.329,.431)]:
        orb((s*x,y,z),(.011,.009,.007),slate,7,4)

# Ribbed cap with a broad cream band. Narrow the crown to leave the ears clear.
cap=[(1.762,-.203,.401,.355),(1.792,-.214,.435,.372),
     (1.831,-.224,.42,.366),(1.92,-.246,.356,.332),
     (2.02,-.272,.264,.245),(2.087,-.286,.154,.144),
     (2.114,-.286,.05,.056)]
n=56
rows=[]
colors=[]
for j,(y,z,xr,zr) in enumerate(cap):
    ring=[]
    tint=[]
    for i in range(n):
        a=tau*i/n
        rib=.0135*cos(24*a)*(1-j*.1)
        ring.append((sin(a)*(xr+rib),y-cos(a)*.035-.043*sin(a),z+cos(a)*(zr+rib)))
        tint.append([rust,red,orange,amber,orange,red,rust][j] if i%2 else [red,orange,amber,orange,amber,orange,red][j])
    rows.append(ring)
    colors.append(tint)
loft(rows,colors)
band=[(1.752,-.199,.422,.376,rust),(1.771,-.207,.463,.411,red),
      (1.786,-.209,.469,.419,snow),(1.828,-.224,.46,.402,white),
      (1.845,-.226,.438,.388,amber),(1.852,-.23,.41,.359,orange)]
loft([[(sin(a)*xr,y-cos(a)*.035-.043*sin(a),z+cos(a)*zr)
       for a in (tau*i/48 for i in range(48))] for y,z,xr,zr,_ in band],
     [row[-1] for row in band])
# Mountain rescue badges have a high-contrast white ridge front and rear.
for s in (-1,1):
    z=.177 if s>0 else -.627
    y=1.849
    orb((0,y,z),(.127,.091,.026),navy,16,6,'Lacquer')
    patch([(x,y+dy,z+s*.03) for x,dy in
           [(-.1,-.027),(-.043,.029),(-.019,.008),(.023,.055),(.091,-.025),
            (.029,-.006),(.011,.016),(-.014,-.011),(-.037,.001)]],
          (0,0,-s*.014),white,'Glow')
    stroke([(-.078,y-.045,z+s*.029,.008),(0,y-.045,z+s*.041,.012),
            (.078,y-.045,z+s*.029,.008)],ice,8,axis=(0,1,0))
part('BjornPom')
stroke([(0,1.996,-.285,.072),(0,2.088,-.292,.074),(0,2.177,-.321,.063)],red,10)
orb((0,2.164,-.323),(.159,.153,.143),[rust,red,orange,amber,orange,red,orange,amber,amber],20,8)
for j in range(9):
    a=j*tau/9
    x=.1*cos(a)
    z=-.323+.1*sin(a)
    orb((x,2.236+.028*sin(2*a),z),(.047,.046,.048),amber if j%2 else 'ff9f45',8,5)
part('BjornEyes')
racing_eyes(.193,1.517,.298,.137,.132,.066,('bafcfe','66d9f7','2b8fc1','182e73'))
racing_suit(orange,snow,ice,navy,slate,1.08)


def detail(name,mat):
    return {'BjornPom':.23,'PilotHead':.245,'BjornEyes':.227}.get(name,.162)


export_pilot('bjorn',origins,detail,(.77,.92,1,1))
