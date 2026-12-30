"""Luna, the violet lynx pilot of Månesegl. Build in Blender 4.3."""
import sys
from pathlib import Path
from math import sin, cos, tau
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from driver_mesh import part, loft, orb, patch, profile, stroke, export_pilot

origins = dict(PilotBody=(0,.82,-.18), PilotHead=(0,1.14,-.143),
               PilotLeft=(-.24,1.04,-.15), PilotRight=(.24,1.04,-.15),
               LunaEarL=(-.292,1.756,-.174), LunaEarR=(.292,1.756,-.174),
               LunaEyes=(0,1.486,.237))

night,ink,plum='18143a','0b0c26','43206b'
iris,violet,lilac='5a38bb','8053e8','bc9aff'
pearl,white,ice='eadfff','fffbf6','7bfff5'
pink,rose='ff9aba','a32f79'
teal,blue='13ccb9','195894'
gold,amber='ffd875','d68825'


def spike(start,bend,end,w,d,palette,axis=(0,1,0)):
    # Follow the bend with an oval cross section, broad root and tapered tip.
    a,b,c=map(Vector,(start,bend,end))
    rows=[]
    for t,k in [(0,.68),(.24,1),(.52,.84),(.78,.45),(1,.013)]:
        rows.append((*(a*(1-t)**2+b*2*t*(1-t)+c*t*t),w*k,d*k))
    stroke(rows,palette,9,axis=axis)


def star(point,w,h,col=white):
    face=[point(dx*w,dy*h) for dx,dy in [(0,1),(.255,.275),(1,0),
         (.255,-.275),(0,-1),(-.255,-.275),(-1,0),(-.255,.275)]]
    patch(face,(0,0,.013 if face[0][2]<-.35 else -.013),col,'Glow')


def moon(point,radius,col,dz):
    # A crescent with two nested arcs projected onto the local fur contour.
    rows=[]
    for i in range(19):
        a=(i/18-.5)*4.52
        b=(i/18-.5)*2.12
        p=point(-radius*cos(a),radius*sin(a))
        q=point(radius*(1.053-.89*cos(b)),radius*.89*sin(b))
        rows.append([p,q,(q[0],q[1],q[2]+dz),(p[0],p[1],p[2]+dz)])
    loft(rows,col,'Glow')


# A wide cheek line and a short muzzle distinct from the helmeted drivers.
part('PilotHead')
head=[(1.092,-.088,.158,.185,plum),(1.139,-.086,.278,.268,lilac),
      (1.207,-.092,.381,.334,pearl),(1.3,-.106,.461,.383,'ccb4ff'),
      (1.401,-.119,.486,.403,'a779fc'),(1.526,-.129,.489,.423,violet),
      (1.651,-.139,.466,.419,'8758eb'),(1.764,-.154,.419,.377,'976bf6'),
      (1.859,-.161,.326,.308,'9776ff'),(1.924,-.174,.207,.22,'845be7'),
      (1.956,-.18,.081,.099,iris)]
profile(head,32)


def fur(x,y,side=1,h=.009):
    for (a,z,r,w,_),(b,Z,R,W,_) in zip(head,head[1:]):
        if a<=y<=b:
            t=(y-a)/(b-a)
            dz=(w+(W-w)*t)*max(0,1-(x/(r+(R-r)*t))**2)**.5
            return (x,y,z+(Z-z)*t+side*(dz+h))
    raise ValueError(y)


def marking(path,c,side=1):
    rows=[]
    for x,y,w in path:
        a,b=[fur(x+s*w,y,side,.017) for s in (-1,1)]
        rows.append([a,b,(b[0],y,b[2]-side*.035),(a[0],y,a[2]-side*.035)])
    loft(rows,c)


for s in (-1,1):
    # Angular lynx cheek ruffs, darker outer tufts and a frosted inner layer.
    spike((s*.322,1.426,-.12),(s*.514,1.408,-.145),(s*.659,1.546,-.176),
          .132,.144,[iris,iris,violet,lilac,pearl])
    spike((s*.305,1.352,-.121),(s*.494,1.266,-.12),(s*.627,1.297,-.21),
          .132,.149,[plum,iris,violet,lilac,pearl])
    spike((s*.306,1.308,-.06),(s*.399,1.226,-.083),(s*.444,1.114,-.142),
          .112,.115,[iris,lilac,pearl,white,white])
    spike((s*.235,1.315,.138),(s*.444,1.305,.129),(s*.591,1.409,.018),
          .083,.087,[lilac,pearl,white,white,white])
    spike((s*.251,1.277,.112),(s*.385,1.233,.106),(s*.532,1.226,.012),
          .069,.089,[pearl,white,white,pearl,lilac])
    # Dark tear marks and light tapered brows.
    marking([(s*.282,1.299,.002),(s*.328,1.358,.028),(s*.354,1.447,.038),
             (s*.411,1.531,.014),(s*.438,1.559,.001)],iris)
    marking([(s*.113,1.754,.003),(s*.133,1.819,.03),(s*.151,1.868,.025),
             (s*.158,1.892,.004)],iris)
    stroke([(*fur(s*x,y,1,.014),r) for x,y,r in [
        (.091,1.645,.004),(.153,1.682,.023),(.224,1.705,.021),
        (.288,1.696,.017),(.33,1.668,.002)]],pearl,8,axis=(0,1,0))
    for j in range(2):
        stroke([(s*.184,1.3-j*.033,.295,.008),(s*.302,1.315-j*.051,.261,.007),
                (s*.438,1.351-j*.088,.198,.002)],white,6,axis=(0,1,0))
    # Temple markings remain visible in profile.
    for j in range(2):
        stroke([(s*.46,1.557-j*.078,-.237,.005),(s*.489,1.569-j*.082,-.108,.033),
                (s*.452,1.539-j*.081,.032,.006)],plum,7,axis=(0,1,0))

# Warm white chin, split muzzle, triangular rose nose and a curved smile.
orb((0,1.222,.212),(.193,.103,.101),pearl,18,8)
orb((0,1.253,.288),(.089,.053,.041),'431c45',14,7)
orb((0,1.228,.319),(.05,.022,.009),pink,11,5)
for s in (-1,1):
    orb((s*.09,1.308,.268),(.135,.085,.077),white,16,8)
    stroke([(0,1.297,.333,.012),(s*.042,1.27,.339,.01),
            (s*.092,1.255,.332,.008),(s*.145,1.268,.319,.003)],plum,7,axis=(0,1,0))
    for x,y,z in [(.133,1.332,.34),(.173,1.31,.329),(.115,1.302,.344)]:
        orb((s*x,y,z),(.009,.009,.006),'723d7f',6,3)
profile([(1.308,.345,.015,.013,'922457'),(1.329,.342,.046,.026,rose),
         (1.356,.339,.067,.034,'e75287'),(1.37,.337,.056,.028,pink),
         (1.379,.332,.024,.014,'ffd5da')],14,'Lacquer')
orb((-.017,1.36,.371),(.017,.006,.004),white,8,4,'Glow')

# Forehead jewel and swept locks.
star(lambda x,y:fur(x,1.714+y,1,.017),.063,.093,gold)
star(lambda x,y:fur(x,1.714+y,1,.026),.025,.046,white)
for x,y,z,w in [(-.153,2.01,-.248,.092),(.054,2.071,-.201,.112),(.199,2.008,-.15,.087)]:
    spike((x*.55,1.855,.005),(x-.096,1.979,-.008),(x,y,z),w,.075,
          [iris,violet,lilac,pearl,ice],(1,0,0))

# The large white crescent and cyan companion star face the chase camera.
moon(lambda x,y:fur(-x,1.56+y,-1,.014),.19,white,.032)
star(lambda x,y:fur(-.118-x,1.56+y,-1,.016),.066,.098,ice)
for s in (-1,1):
    marking([(s*.163,1.274,.003),(s*.282,1.335,.033),(s*.355,1.414,.041),
             (s*.417,1.479,.002)],iris,-1)
    marking([(s*.132,1.767,.002),(s*.171,1.82,.031),(s*.175,1.883,.004)],iris,-1)
    star(lambda x,y:fur(s*.276+x,1.583+y+.052*s,-1,.012),.027,.049,ice)

# Each ear has its own moving root. Build both a pink inner cup and the
# high-contrast eye spot of a lynx on the back of each ear.
for s in (-1,1):
    part('LunaEarL' if s<0 else 'LunaEarR')
    def ear(rows):
        loft([[(s*(x+w*cos(i*tau/14)),y,z+d*sin(i*tau/14)) for i in range(14)]
              for x,y,z,w,d,_ in rows],[row[-1] for row in rows])
    ear([(.287,1.631,-.153,.125,.095,plum),(.315,1.764,-.153,.208,.163,iris),
         (.378,1.923,-.164,.181,.137,violet),(.447,2.076,-.182,.12,.099,iris),
         (.503,2.171,-.198,.073,.065,night),(.553,2.236,-.215,.024,.029,ink)])
    ear([(.328,1.746,-.045,.109,.063,plum),(.381,1.846,-.048,.137,.073,'c44195'),
         (.437,1.976,-.075,.104,.059,'fa76ab'),(.503,2.131,-.127,.024,.027,'ffd2d4')])
    ear([(.379,1.783,.008,.072,.032,pearl),(.404,1.837,.012,.08,.026,'ffaaca'),
         (.462,1.987,-.024,.016,.02,pink)])
    ear([(.332,1.763,-.272,.082,.051,iris),(.391,1.849,-.27,.113,.063,lilac),
         (.436,1.961,-.266,.087,.047,white),(.489,2.08,-.247,.018,.018,ice)])
    # Black brushes with a second short barb.
    spike((s*.486,2.128,-.189),(s*.568,2.245,-.217),(s*.607,2.42,-.299),
          .066,.062,[plum,night,ink,ink,iris],(1,0,0))
    spike((s*.484,2.128,-.204),(s*.547,2.221,-.248),(s*.655,2.289,-.318),
          .038,.042,[plum,night,ink,ink,iris],(1,0,0))
    spike((s*.303,1.777,-.011),(s*.39,1.798,.068),(s*.465,1.897,.032),
          .042,.044,[lilac,pearl,white,white,white])

    if s>0:
        # A pair of gold rings and a polished stone on the outer ear.
        for j in range(2):
            orb((.528+.013*j,1.824+.061*j,-.162),(.056,.026,.094),gold,12,5,'Lacquer')
        orb((.534,1.827,-.073),(.041,.041,.026),amber,12,6,'Lacquer')
        orb((.534,1.827,-.052),(.031,.031,.02),ice,10,5,'Glow')

# Eyes blink about their common horizontal axis. A dark upper lid frames
# faceted turquoise irises with two small catchlights and a reflected horizon.
part('LunaEyes')
for s in (-1,1):
    # Continuous convex surface. Nested loops form the lid, sclera, iris
    # and pupil so their edges cannot intersect during a blink.
    rows=[]
    colors=[]
    for cx,cy,z,w,h,col in [
        (.198,1.488,.166,.14,.135,plum),
        (.198,1.493,.235,.148,.15,night),
        (.198,1.491,.257,.145,.145,ink),
        (.198,1.481,.265,.133,.132,ink),
        (.198,1.481,.266,.131,.13,pearl),
        (.19,1.485,.287,.123,.123,white),
        (.181,1.487,.299,.105,.116,white),
        (.181,1.487,.3,.103,.115,ink),
        (.181,1.487,.308,.096,.11,night),
        (.181,1.487,.312,.093,.106,None),
        (.181,1.494,.324,.073,.092,None),
        (.181,1.496,.327,.06,.085,None),
        (.181,1.496,.329,.059,.084,ink),
        (.181,1.496,.337,.039,.06,ink),
        (.181,1.496,.34,.005,.006,ink)]:
        row=[]
        tint=[]
        for i in range(28):
            u,v=cos(tau*i/28),sin(tau*i/28)
            x=cx+w*u
            row.append((s*x,cy+h*v+.008*u,z-.32*(x-.163)))
            tint.append(ice if v<-.78 else '12efdf' if v<-.35 else teal if v<.05 else blue if v<.56 else night)
        rows.append(row)
        colors.append(col or tint)
    loft(rows,colors)
    orb((s*.181-.038,1.543,.336),(.032,.034,.013),'ffffff',12,6,'Glow')
    orb((s*.181+.043,1.441,.336),(.014,.017,.007),white,8,4,'Glow')
    patch([(s*.269,1.596,.216),(s*.387,1.618,.139),(s*.332,1.521,.178)],(0,0,-.017),night)

# Midnight jacket, ivory shoulder guards, gold piping and gauntlets.
part('PilotBody')
profile([(.539,-.166,.212,.176,ink),(.83,-.168,.265,.197,night),
         (.974,-.155,.299,.212,iris),(1.069,-.161,.276,.19,plum),
         (1.158,-.145,.162,.13,ink)],16)
for s in (-1,1):
    stroke([(s*.219,1.076,-.049,.034),(s*.172,.984,.019,.032),
            (s*.123,.814,.023,.023)],pearl,7)
stroke([(0,1.076,.055,.013),(0,.793,.045,.013)],gold,6)
profile([(1.028,-.158,.205,.168,night),(1.051,-.162,.274,.211,blue),
         (1.087,-.161,.287,.241,teal),(1.115,-.151,.296,.243,ice),
         (1.153,-.145,.244,.22,pearl)],18)
orb((0,1.052,.085),(.073,.073,.03),gold,12,6,'Lacquer')
orb((0,1.052,.108),(.054,.054,.021),teal,10,5,'Lacquer')
star(lambda x,y:(x,1.052+y,.133),.035,.044,ice)
for s in (-1,1):
    part('PilotLeft' if s<0 else 'PilotRight')
    stroke([(s*x,y,z,r) for x,y,z,r in [
        (.21,1.04,-.163,.098),(.295,1.009,-.124,.126),(.338,.893,-.022,.114),
        (.35,.871,.056,.104),(.322,.914,.174,.091),(.284,.939,.242,.084)]],
        [iris,pearl,white,iris,night,ink],12)
    stroke([(s*.323,.914,.159,.094),(s*.306,.926,.194,.099),
            (s*.288,.942,.233,.097),(s*.268,.964,.273,.088)],[amber,gold,teal,ice],12)
    orb((s*.249,.972,.331),(.117,.109,.114),night,12,7)
    orb((s*.178,.991,.308),(.053,.081,.064),violet,9,5)
    orb((s*.32,.967,.336),(.053,.085,.081),iris,10,6)
    for dy in (-.037,.005,.047):
        orb((s*.244,.968+dy,.419),(.066,.025,.026),pearl,8,4)


def detail(name,mat):
    if name.startswith('LunaEar'):
        return .36
    if name=='PilotHead':
        return 1 if mat=='Glow' else .279
    return .261 if name=='LunaEyes' else .189


export_pilot('luna',origins,detail,(.38,.87,1,1))
