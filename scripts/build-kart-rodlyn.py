"""Rødlyn 01. Build from the repository root with Blender 4.3.
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-rodlyn.py

The game supplies Max's existing pilot rig. This file owns only his vehicle.
Coordinates are in race space (X across, Y up, Z forward), including pivots.
"""
from pathlib import Path
from math import sin, cos, pi, radians
from collections import defaultdict
import bpy
import bmesh
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'assets/kart/blender'
bpy.ops.wm.read_factory_settings(use_empty=True)
tau = 2*pi
parts = defaultdict(list)
origins = {'Chassis': (0, 0, 0)}
materials = {}


def material(name, rgb, metallic=0, rough=.35, glow=0, coat=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    for key, value in [('Base Color', m.diffuse_color), ('Metallic', metallic),
                       ('Roughness', rough), ('Coat Weight', coat), ('Coat Roughness', .16)]:
        b.inputs[key].default_value = value
    if glow:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = glow
    materials[name] = m
    return name


red = material('Paint', (.91, .062, .021), .3, .235, coat=1)
wine = material('Candy', (.46, .009, .019), .36, .24, coat=1)
gold = material('Sunburst', (1, .52, .028), .49, .24, coat=.5)
ivory = material('Enamel', (1, .92, .74), .09, .31)
black = material('Carbon', (.012, .022, .042), .26, .44)
steel = material('Alloy', (.45, .57, .68), .74, .235)
rubber = material('Rubber', (.011, .015, .023), 0, .83)
light = material('Lamps', (.72, .98, 1), .15, .16, 2)
tail = material('TailLamps', (1, .022, .006), .1, .23, .6)
hot = material('Combustion', (1, .24, .018), .12, .24, 1.3)
glass = material('Glass', (.017, .11, .16), .46, .14, coat=1)


def sweep(mat, rings, closed=False, group='Chassis'):
    """Join a stack of perimeter loops or turn a closed profile (e.g. tyres)."""
    n = len(rings[0])
    verts = [point for ring in rings for point in ring]
    faces = []
    end = len(verts)-n
    if not closed:
        faces.extend([tuple(reversed(range(n))), tuple(range(end, end+n))])
    for j in range(0, end + (n if closed else 0), n):
        k = (j+n) % len(verts)
        for i in range(n):
            h = (i+1) % n
            faces.append((j+i, j+h, k+h, k+i))
    parts[group, mat].append((verts, faces))


def hull(mat, sections, side=1, group='Chassis'):
    """Coachwork section: station, lateral centre, half beam, sole, crown."""
    rings = []
    for z, x, w, low, high in sections:
        curve = [(.70, 0), (.94, .08), (1, .24), (1, .58),
                 (.94, .80), (.78, .95), (.55, 1)]
        rings.append([(side*(x+a*w), low+(high-low)*b, z)
                      for a,b in curve+[(-a,b) for a,b in reversed(curve)]])
    sweep(mat, rings, group=group)


def blade(mat, polygon, thickness, group='Chassis'):
    sweep(mat, [polygon, [tuple(Vector(p)+Vector(thickness)) for p in polygon]], group=group)


def rib(mat, start, end, radius, count=10):
    v = (Vector(end)-Vector(start)).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    angles = [tau*i/count for i in range(count)]
    sweep(mat, [[tuple(Vector(p)+radius*(cos(a)*u+sin(a)*w)) for a in angles]
                for p in [start, end]])


def lathe(mat, axis, center, profile, n=24, group='Chassis', closed=True):
    point = Vector(center)
    def ring(d,r):
        return [tuple(point+Vector((d,r*cos(a),r*sin(a)) if axis=='x'
                      else (r*cos(a),r*sin(a),d))) for a in (i*tau/n for i in range(n))]
    sweep(mat,[ring(d,r) for d,r in profile], closed, group)


# Low central backbone, recessed cockpit and curved, twin-striped bonnet.
hull(black,[(-1.39,0,.61,.145,.29),(-1.16,0,.73,.11,.34),
            (-.41,0,.635,.13,.32),(.3,0,.65,.13,.32),(1.2,0,.62,.135,.29),
            (1.49,0,.77,.17,.256)])
hull(wine,[(-1.22,0,.61,.23,.69),(-.59,0,.56,.24,.85),
           (-.15,0,.51,.24,.65),(.49,0,.49,.22,.55),(.8,0,.51,.25,.48)])
hull(black,[(-.66,0,.31,.48,.97),(-.53,0,.38,.48,1.04),
            (-.41,0,.39,.45,.75),(.3,0,.37,.45,.675),(.44,0,.29,.45,.74)])
hull(red,[(-1.34,0,.55,.63,.79),(-1.13,0,.59,.56,.87),(-.75,0,.51,.59,1.035),
          (-.58,0,.42,.65,1.09),(-.49,0,.37,.68,1.07)])
hood=[(.30,0,.41,.29,.704),(.47,0,.49,.24,.758),(.61,0,.554,.24,.745),
      (1.18,0,.61,.24,.58),(1.35,0,.63,.25,.495),(1.46,0,.58,.23,.405)]
hull(red,hood)
hull(glass,[(.325,0,.4,.675,.79),(.414,0,.395,.675,.885),
            (.501,0,.36,.67,.842),(.585,0,.235,.694,.748)])
rib(black,(0,.57,.45),(0,.978,.365),.036)
rib(steel,(-.23,.978,.365),(.23,.978,.365),.025,8)
rib(gold,(0,.978,.365),(0,.978,.39),.057,8)
for i in range(16):
    def handle(a):
        return (.235*cos(a),.978+.152*sin(a),.365+.092*sin(a))
    rib(gold if i in (3,4) else black,handle(i*tau/16),handle((i+1)*tau/16),.028,6)

# Fascia: divided grille, floating splitter lip, raised headlamp housings.
hull(black,[(1.398,0,.56,.21,.428),(1.465,0,.554,.213,.397),(1.488,0,.46,.24,.37)])
for y in (.264,.302,.34):
    rib(steel,(-.409,y,1.491),(.409,y,1.491),.008,6)
hull(black,[(1.098,0,.81,.132,.209),(1.33,0,.986,.139,.231),
            (1.472,0,.89,.147,.206),(1.536,0,.5,.166,.216)])
hull(gold,[(1.305,0,.99,.156,.186),(1.48,0,.892,.161,.191),(1.54,0,.502,.179,.203)])
hull(wine,[(1.41,0,.115,.187,.417),(1.514,0,.055,.201,.396)])
for s in (-1,1):
    for x,w,mat in [(.067,.058,gold),(.16,.015,ivory)]:
        hull(mat,[(z,x,w,y-.002,y+.006) for z,_,_,_,y in hood[1:]],s)
    # Torpedo fairings above the exposed tyres and full-depth flanks between them.
    hull(red,[(.16,.54,.144,.425,.681),(.36,.615,.205,.604,.753),
              (.63,.726,.231,.744,.834),(.82,.741,.235,.761,.872),
              (1.025,.737,.242,.691,.823),(1.136,.721,.259,.527,.754),
              (1.24,.704,.267,.254,.657),(1.381,.696,.255,.216,.550),
              (1.45,.65,.177,.235,.431)],s)
    hull(black,[(1.283,.728,.224,.32,.599),(1.4,.718,.223,.326,.537),
                (1.466,.68,.204,.31,.472)],s)
    # Twin swept LEDs sit on the same flat face so neither clips the lens.
    for j in range(2):
        dy=j*.061
        blade(light,[(s*x,y+dy,1.473) for x,y in [
            (.532,.374),(.84,.403),(.809,.375),(.555,.341)]],(0,0,-.015))
    blade(wine,[(s*.975,.182,1.092),(s*.975,.192,1.43),(s*.975,.348,1.281),
                (s*.975,.373,1.122)],(-s*.055,0,0))
    for j in range(3):
        z=.84+j*.063
        hull(black,[(z,.74,.121,.81,.881-j*.015),(z+.026,.74,.12,.805,.874-j*.015)],s)
    hull(red,[(-1.39,.773,.224,.484,.811),(-1.25,.78,.26,.279,.90),
              (-1.132,.79,.253,.54,.926),(-1.02,.779,.261,.662,.929),
              (-.776,.754,.277,.741,.894),(-.553,.731,.278,.684,.84),
              (-.38,.685,.282,.299,.787),(-.15,.648,.255,.229,.69),(.26,.554,.165,.29,.62)],s)
    hull(black,[(-.39,.70,.255,.17,.658),(-.208,.68,.26,.15,.65),
                (.171,.64,.226,.153,.546),(.35,.587,.173,.19,.56)],s)
    hull(wine,[(-.39,.748,.25,.149,.256),(.21,.752,.178,.14,.25),(.353,.717,.094,.177,.296)],s)
    hull(gold,[(-.398,.753,.249,.181,.235),(.228,.748,.182,.171,.218),(.35,.74,.094,.191,.243)],s)
    # A tapered lightning bolt, cut along the side intake.
    bolt=[(-.36,.63),(.033,.637),(-.065,.51),(.284,.49),
          (-.249,.287),(-.131,.444),(-.365,.402)]
    blade(gold,[(s*(.949-.17*z),y,z) for z,y in bolt],(-s*.044,0,0))
    # Swept tail fins. White coachline doubles as the leading edge of each fin.
    fin=[(-1.459,1.326),(-1.194,1.283),(-.707,.991),(-.285,.685),(-1.29,.715)]
    blade(wine,[(s*(.858+.103*(y-.74)),y,z) for z,y in fin],(-s*.112,0,0))
    inset=[(-1.418,1.28),(-1.185,1.23),(-.447,.765),(-1.285,.777)]
    blade(red,[(s*(.866+.103*(y-.74)),y,z) for z,y in inset],(-s*.133,0,0))
    slash=[(-1.429,1.281),(-1.177,1.23),(-.594,.869),(-1.27,1.134)]
    for x in [.715,.877]:
        blade(gold,[(s*(x+.103*(y-.74)),y,z) for z,y in slash],(s*.012,0,0))
    rib(ivory,(s*.862,1.326,-1.459),(s*.858,1.283,-1.194),.018)
    rib(ivory,(s*.858,1.283,-1.194),(s*.829,.991,-.707),.018)
    rib(ivory,(s*.829,.991,-.707),(s*.798,.685,-.285),.018)
    for z in (-.76,.77):
        rib(steel,(0,.34,z),(.83*s,.35,z),.047)
    rib(black,(s*.35,.27,.39),(s*.81,.34,.77),.036)

# Full-width light bridge and black diffuser. The two turbines are functional
# boost outlets. Their inner vanes spin on independent local pivots.
hull(black,[(-1.433,0,.898,.485,.816),(-1.376,0,.99,.429,.884),
            (-1.31,0,1.015,.423,.872),(-1.213,0,.91,.32,.816)])
hull(red,[(-1.43,0,.774,.787,.855),(-1.374,0,.909,.789,.909),
          (-1.235,0,.822,.758,.931),(-.977,0,.58,.714,.911)])
hull(black,[(-1.448,0,.656,.134,.238),(-1.271,0,.832,.127,.256),(-1.119,0,.764,.114,.254)])
for x in [-.623,-.29,-.13,0,.13,.29,.623]:
    blade(black,[(x,.105,-1.46),(x,.252,-1.426),(x,.204,-1.092),(x,.149,-1.1)],(.025,0,0))
for s in (-1,1):
    rib(gold,(s*.058,.834,-1.441),(s*.736,.834,-1.441),.017,8)
    for j in range(3):
        x=.598+j*.122
        blade(tail,[(s*x,.766,-1.447),(s*(x+.095),.778,-1.447),
                    (s*(x+.154),.581,-1.447),(s*(x+.073),.593,-1.447)],(0,0,.054))
    center=(s*.389,.435,0)
    lathe(black,'z',center,[(-1.22,.222),(-1.376,.258),(-1.454,.238),(-1.45,.16),(-1.21,.164)])
    lathe(steel,'z',center,[(-1.395,.234),(-1.461,.24),(-1.486,.218),(-1.48,.174),(-1.4,.187)])
    lathe(gold,'z',center,[(-1.488,.217),(-1.494,.19),(-1.455,.182),(-1.459,.215)])
    lathe(hot,'z',center,[(-1.496,.185),(-1.495,.151),(-1.474,.136),(-1.465,.182)])
    lathe(black,'z',center,[(-1.472,.142),(-1.465,.142)],closed=False)
    rotor='Fan_L' if s<0 else 'Fan_R'
    origins[rotor]=(center[0],center[1],-1.482)
    for j in range(9):
        a=tau*j/9
        blade(steel,[(r*cos(a+b*s),r*sin(a+b*s),0)
                     for r,b in [(.03,0),(.137,.224),(.137,.59),(.03,.34)]],(0,0,.01),rotor)
    lathe(hot,'z',center,[(-1.52,.04),(-1.497,.067),(-1.469,.061)],12,closed=False)
    for j in range(3):
        rib(black,(s*.56,.886+j*.033,-1.056+j*.1),(s*.302,.906+j*.035,-1.056+j*.1),.019,8)
# Lightning crest on the centre of the tail.
blade(gold,[(x,y,-1.45) for x,y in [(-.011,.608),(.116,.609),(.017,.467),
      (.086,.467),(-.079,.274),(-.032,.408),(-.105,.408)]],(0,0,.065))

# Five swept spokes, a polished lip, centre lock and grooved slicks.
for front,z in [(True,.77),(False,-.76)]:
    for s in (-1,1):
        wheel='Wheel_'+('F' if front else 'R')+('L' if s<0 else 'R')
        origins[wheel]=(s*.83,.35,z)
        def tire(mat,profile,n=24,closed=True):
            lathe(mat,'x',(0,0,0),[(s*d,r) for d,r in profile],n,wheel,closed)
        w=.145 if front else .186
        tire(rubber,[(-w,.213),(-w,.29),(-w*.88,.33),(-w*.63,.342),(-w*.28,.342),
                     (-w*.23,.336),(-w*.17,.342),(w*.17,.342),(w*.23,.336),(w*.28,.342),
                     (w*.63,.342),(w*.88,.33),(w,.29),(w,.213)])
        tire(black,[(-w,.213),(w+.005,.213)],20,False)
        tire(gold,[(w+.006,.227),(w+.017,.215),(w+.016,.188),(w+.004,.186)])
        for j in range(5):
            a=tau*j/5
            blade(gold,[(s*(w+.021),r*cos(a+b),r*sin(a+b)) for r,b in
                        [(.05,-.35),(.194,.11),(.194,.42),(.136,.35),(.054,.35)]],
                  (-s*.02,0,0),wheel)
        tire(gold,[(w,.059),(w+.035,.074),(w+.049,.055)],10,False)
        tire(black,[(w+.047,.037),(w+.053,.035)],6,False)

# Combine by material within a moving part. Preserve creases at panel edges.
def xyz(p):
    return p[0],-p[2],p[1]


nodes={}
for name,loc in origins.items():
    node=bpy.data.objects.new(name,None)
    node.location=xyz(loc)
    bpy.context.collection.objects.link(node)
    nodes[name]=node

triangles=0
for (group,mat),pieces in parts.items():
    verts,faces=[],[]
    for points,indices in pieces:
        off=len(verts)
        faces.extend(tuple(off+i for i in face) for face in indices)
        verts.extend(xyz(p) for p in points)
    mesh=bpy.data.meshes.new(group+'_'+mat)
    mesh.from_pydata(verts,[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for e in bm.edges:
        e.smooth=e.calc_face_angle(0)<radians(47)
    for f in bm.faces:
        f.smooth=True
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(materials[mat])
    mesh.calc_loop_triangles()
    triangles+=len(mesh.loop_triangles)
    obj=bpy.data.objects.new(mesh.name,mesh)
    obj.parent=nodes[group]
    bpy.context.collection.objects.link(obj)
    print(group,mat,len(mesh.loop_triangles))
bpy.context.preferences.filepaths.save_version=0
print('Vehicle triangles:',triangles)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'rodlyn.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'rodlyn.glb'),export_format='GLB',export_yup=True,
                          export_texcoords=False,export_animations=False,export_cameras=False,
                          export_lights=False,export_normals=True,export_apply=True)
