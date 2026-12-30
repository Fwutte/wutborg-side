"""Build Max for Wutborg Kart with Blender 4.3. X right, Y up, Z forward.
Use hand-shaped profile loops and vertex colours to batch by moving part.
"""
from pathlib import Path
from math import sin, cos, pi, tau, radians
from collections import defaultdict
import bpy
import bmesh
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "assets/kart/blender"
bpy.ops.wm.read_factory_settings(use_empty=True)
origins = dict(PilotBody=(0,.82,-.18), PilotHead=(0,1.14,-.143),
               PilotLeft=(-.24,1.04,-.15), PilotRight=(.24,1.04,-.15),
               MaxScarf=(-.23,1.114,-.34), MaxEyes=(0,1.43,.23))
parts = defaultdict(list)
group = 'PilotHead'
ink, navy, graphite = '19172a','19213a','364563'
red, scarlet, garnet = 'ef2035','ff4630','870f21'
cream, gold, amber = 'fff6d8','ffcd26','ff8c09'
skin, blush, shade = 'ffb679','f78353','c45530'
espresso, copper, honey, sun = '542123','ad3b11','f58a10','ffcf28'


def linear(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)


def loft(rows, colors, mat='Satin', loop=False):
    n=len(rows[0])
    verts=[p for row in rows for p in row]
    faces=[]
    end=len(verts)-n
    if not loop:
        faces=[tuple(range(n-1,-1,-1)),tuple(range(end,end+n))]
    for j in range(0,end+(n if loop else 0),n):
        k=(j+n)%len(verts)
        for i in range(n):
            h=(i+1)%n
            faces.append((j+i,j+h,k+h,k+i))
    if isinstance(colors,str):
        colors=[colors]*len(rows)
    parts[group,mat].append((verts,faces,[linear(c) for c in colors for _ in range(n)]))


def profile(spec,n=20,mat='Satin'):
    # Height, centre Z, radii, colour
    loft([[(rx*sin(i*tau/n),y,z+rz*cos(i*tau/n)) for i in range(n)]
          for y,z,rx,rz,_ in spec],[row[-1] for row in spec],mat)


def orb(c,r,color,n=12,m=7,mat='Satin'):
    x,y,z=c
    a,b,d=r
    spec=[]
    for j in range(m+1):
        lat=(j/m-.5)*3.05
        spec.append([(x+a*cos(lat)*sin(tau*i/n),y+b*sin(lat),
                      z+d*cos(lat)*cos(tau*i/n)) for i in range(n)])
    if group=='MaxEyes':
        # The eyes wrap around the cheek planes, also in profile.
        spec=[[(x,y,z-.32*(abs(x)-.163)) for x,y,z in row] for row in spec]
    loft(spec,color,mat)


def stroke(points,colors,n=9,mat='Satin',axis=(1,0,0)):
    # Variable-width tubes. The guide vector keeps the wide side of a lock
    # or a scarf aligned over its entire length, including sharp turns.
    rows=[]
    for j,p in enumerate(points):
        tangent=Vector(points[min(j+1,len(points)-1)][:3])-Vector(points[max(0,j-1)][:3])
        v=tangent.cross(Vector(axis)).normalized()
        u=v.cross(tangent).normalized()
        rows.append([Vector(p[:3])+p[3]*cos(i*tau/n)*u+p[-1]*sin(i*tau/n)*v for i in range(n)])
    loft(rows,colors,mat)


def patch(points,d,color,mat='Satin'):
    loft([points,[Vector(p)+Vector(d) for p in points]],color,mat)


# Pear-shaped cheeks, warm shadows at hairline and jaw.
profile([(1.097,-.054,.129,.15,shade),(1.128,-.073,.238,.236,blush),
         (1.176,-.081,.315,.302,skin),(1.264,-.083,.388,.351,skin),
         (1.355,-.092,.423,.374,skin),(1.486,-.107,.436,.389,skin),
         (1.61,-.115,.42,.385,'ffab69'),(1.742,-.131,.367,.331,shade),
         (1.82,-.129,.241,.272,shade)],32)
for s in (-1,1):
    orb((s*.427,1.354,-.129),(.112,.129,.076),skin)
    orb((s*.465,1.354,-.068),(.055,.078,.026),blush,10,5)
    orb((s*.443,1.339,-.048),(.038,.044,.019),skin,9,4)
    for x,y,z,r in [(.262,1.313,.197,.009),(.296,1.332,.172,.01),(.313,1.299,.146,.008)]:
        orb((s*x,y,z),(r,r,r),shade,6,3)

# Smile follows the curvature of the muzzle. A bright upper edge and a
# sloping corner keep the expression readable when seen in three-quarter.
def smile(a,b,col,depth):
    rows=[]
    for j in range(15):
        u=j/7-1
        x=u*.179
        y=1.252+.028*u*u+.009*u
        rows.append([(x,y+dy,.265-.031*u*u+.55*dy+dz+depth)
                     for dy,dz in [(a*(1-u*u),0),(b*(1-u*u)-.002,0),
                                   (b*(1-u*u)-.002,-.018),(a*(1-u*u),-.018)]])
    loft(rows,col)

smile(.005,-.059,'57182a',.003)
smile(-.003,-.031,cream,.011)
orb((.178,1.29,.237),(.013,.009,.009),'8a3428',8,4)
orb((0,1.336,.282),(.057,.042,.049),'ff9e65',14,7)
orb((-.012,1.352,.321),(.022,.008,.009),'ffe1ab',8,4)
for s in (-1,1):
    stroke([(s*.045,1.558,.283,.01),(s*.099,1.579,.279,.026),
            (s*.19,1.6+.012*s,.241,.028),(s*.251,1.59+.012*s,.201,.019),
            (s*.306,1.558,.157,.004)],espresso,8,axis=(0,1,0))
group='MaxEyes'
for s in (-1,1):
    x=.168*s
    stroke([(x+s*dx,y,z,r) for dx,y,z,r in [
        (-.098,1.47,.257,.005),(-.079,1.509,.261,.012),(-.039,1.546,.256,.013),
        (.003,1.554,.235,.015),(.062,1.536,.215,.014),(.099,1.49,.192,.011),
        (.112,1.456,.18,.002)]],espresso,7,axis=(0,0,1))
    orb((x,1.429,.238),(.108,.123,.052),'fff8df',18,10)
    x=.149*s
    orb((x,1.431,.272),(.077,.101,.032),ink,18,6)
    orb((x,1.427,.284),(.068,.091,.032),
        ['0b3453','08659d','12c7ed','178bdd','1653a9','102758',ink,ink,ink],18,8)
    orb((x,1.442,.308),(.047,.071,.016),'091229',16,7)
    orb((x-.023,1.484,.321),(.026,.029,.009),'ffffff',10,5,'Glow')
    orb((x+.03,1.404,.323),(.011,.013,.005),'edffff',7,4,'Glow')

# Large swept quiff, split into long, asymmetric, honey-tipped locks.
group='PilotHead'
profile([(1.18,-.34,.185,.126,espresso),(1.3,-.332,.35,.252,copper),
         (1.52,-.25,.447,.383,copper),(1.712,-.162,.476,.485,honey),
         (1.855,-.159,.44,.416,honey),(1.978,-.179,.313,.348,sun),
         (2.017,-.17,.142,.206,sun)],24)


def lock(start,mid,end,width,depth,palette=None):
    a,b,c=map(Vector,(start,mid,end))
    points=[]
    for t,r in [(0,.68),(.24,1),(.48,.91),(.7,.57),(.89,.22),(1,.025)]:
        p=(1-t)**2*a+2*t*(1-t)*b+t*t*c
        points.append((*p,width*r,depth*r))
    stroke(points,palette or [copper,honey,'ffae0a',sun,'ffe157','fff0a2'],10)


for s in (-1,1):
    dark=[espresso,copper,'d65b0f',honey,'ffb413',sun]
    lock((s*.224,1.455,-.389),(s*.29,1.324,-.56),(s*.381,1.187,-.491),.164,.109,dark)
    lock((s*.29,1.52,-.278),(s*.426,1.369,-.422),(s*.555,1.321,-.451),.139,.114,dark)
    lock((s*.357,1.692,-.071),(s*.4,1.524,.044),(s*.397,1.351,.036),.063,.093,dark)
    lock((s*.243,1.744,-.245),(s*.499,1.77,-.514),(s*.726,1.914,-.526),.204,.166)
    lock((s*.191,1.875,-.236),(s*.43,1.953,-.234),(s*.562,2.139,-.358),.167,.17)
    lock((s*.287,1.76,.047),(s*.442,1.889,.057),(s*.534,1.956,-.01),.132,.15)
    lock((s*.121,1.743,-.37),(s*.121,1.972,-.602),(s*.314,2.099,-.679),.181,.155)
lock((-.063,1.876,-.259),(-.084,2.074,-.436),(.11,2.317,-.474),.218,.18)
lock((-.117,1.835,.068),(-.262,2.106,.037),(-.159,2.273,-.115),.206,.17)
lock((.058,1.899,.102),(.071,2.135,.154),(.345,2.259,.023),.197,.141)
lock((.066,1.88,.124),(.233,1.971,.216),(.432,2.052,.07),.13,.124)

# Wrapping red goggle band, piping and back clasp.
def band(y,high,r,col):
    loft([[(rx*sin(i*tau/32),h+.24*max(0,cos(i*tau/32)),
            -.16+rz*cos(i*tau/32)-.123*max(0,cos(i*tau/32))**2) for i in range(32)]
          for h,rx,rz in [(y,.45,.43),(y,r,r+.023),(y+high,r,r+.023),(y+high,.45,.43)]],col,loop=True)


band(1.502,.196,.495,navy)
band(1.522,.154,.51,red)
band(1.533,.017,.514,cream)
band(1.644,.022,.514,scarlet)
for z,r,d,c in [(-.686,.189,.04,ink),(-.715,.172,.037,gold),(-.731,.147,.033,navy)]:
    orb((0,1.601,z),(r,r,d),c,20,10)
patch([(x,1.601+y,-.773) for x,y in [(.009,.131),(-.119,-.02),(-.026,-.02),
       (-.068,-.142),(.119,.036),(.026,.036),(.068,.131)]],(0,0,.026),gold,'Glow')

# Double racing goggles with a rolled rim. A local tilted frame gives each
# curved lens its own two-tone reflection, chrome bead and enamel shell.
stroke([(-.044,1.78,.354,.032),(0,1.771,.363,.034),(.044,1.78,.354,.032)],red,axis=(0,1,0))
for s in (-1,1):
    center=Vector((s*.214,1.774,.248))
    normal=Vector((s*.374,.245,.89)).normalized()
    u=Vector((.89,0,-s*.374)).normalized()
    v=normal.cross(u)
    def lens(x,y,d):
        return center+x*u+y*v+d*normal
    rings=[(.78,-.139,ink),(.986,-.09,navy),(1,-.036,garnet),(.987,.036,red),
           (.912,.069,scarlet),(.841,.075,red),(.803,.065,cream),(.773,.056,ink)]
    loft([[lens(.221*r*sin(tau*i/24),.176*r*cos(tau*i/24),d) for i in range(24)]
          for r,d,_ in rings],[c for _,_,c in rings],'Lacquer')
    rows=[]
    for j in range(9):
        a=(j/8-.5)*3.065
        rows.append([lens(.171*sin(tau*i/20)*cos(a),.136*sin(a),
                          .055+.054*cos(tau*i/20)*cos(a)) for i in range(20)])
    loft(rows,['0e1b45','135987','21d7ec','079de6','144692','112654','185a87','23c8ef','a0fcff'],'Lacquer')
    for x,w in [(-.056,.032),(.002,.011)]:
        patch([lens(x+dx,y,.115+dx*.044-y*.16) for dx,y in
               [(-w,.019),(.046-w,.096),(.046+w,.096),(w,.019)]],-normal*.018,'c2faff','Glow')
    stroke([(s*.363,1.757,.156,.082),(s*.454,1.687,.05,.077),
            (s*.472,1.621,-.043,.061)],red)
    for x,r,col in [(.536,.076,ink),(.546,.059,gold),(.558,.027,navy)]:
        orb((s*x,1.645,.002),(.025,r,r),col,10,6,'Lacquer')

# Bomber suit and a double-fold scarf with two windblown tails.
group='PilotBody'
profile([(.543,-.16,.212,.176,ink),(.8,-.157,.274,.197,navy),
         (.978,-.158,.315,.216,red),(1.069,-.161,.294,.197,scarlet),
         (1.145,-.143,.161,.136,garnet)],16)
for s in (-1,1):
    stroke([(s*.202,1.098,-.04,.04),(s*.159,.99,.015,.039),
            (s*.134,.791,.034,.033)],navy,7)
stroke([(0,1.103,.055,.014),(0,.833,.055,.014)],cream,6)
profile([(1.048,-.171,.242,.195,'a8360f'),(1.088,-.156,.309,.253,amber),
         (1.122,-.151,.339,.261,gold),(1.147,-.151,.324,.263,amber),
         (1.182,-.151,.327,.258,sun),(1.216,-.151,.25,.203,cream)],20)
orb((-.232,1.128,-.322),(.122,.098,.112),gold)
group='MaxScarf'
for j in range(2):
    rows=[]
    for t in (0,.18,.38,.55,.69,.74,.81,.9,1):
        a=sin(6*t+j)
        x=-.23-t*(.406 if j else .20)+.062*a
        y=1.141+.177*t+.041*a-.106*t*j
        z=-.34-t*(.52 if j else .846)
        rows.append([(x+.061*b,y+.096*b+.023*d,z+.025*b) for b,d in
                     [(-1,0),(-.37,-1),(.48,.7),(1,0),(1,.52),(.48,1.22),(-.37,-.48),(-1,.52)]])
    loft(rows,[amber,gold,'ffe653',gold,gold,scarlet,red,gold,sun])

for s in (-1,1):
    group='PilotLeft' if s<0 else 'PilotRight'
    stroke([(s*x,y,z,r) for x,y,z,r in [
        (.21,1.044,-.165,.098),(.295,1.003,-.125,.134),(.348,.883,-.023,.113),
        (.35,.871,.056,.102),(.322,.914,.173,.091),(.284,.939,.242,.084)]],
        [garnet,scarlet,red,garnet,red,scarlet],12)
    stroke([(s*.312,.912,.159,.095),(s*.303,.926,.194,.094),
            (s*.288,.942,.233,.092),(s*.268,.964,.273,.088)],[cream,cream,gold,amber],12)
    orb((s*.249,.972,.331),(.117,.109,.114),navy,12,7)
    orb((s*.178,.991,.308),(.053,.081,.064),graphite,9,5)
    orb((s*.32,.967,.336),(.053,.085,.081),red,10,6)
    for dy in (-.034,.007,.047):
        orb((s*.244,.968+dy,.419),(.066,.025,.026),graphite,8,4)

# Convert to Blender space. Distinct indices for all rigid moving parts.
def xyz(p):
    return p[0],-p[2],p[1]


nodes={}
for name,loc in origins.items():
    node=bpy.data.objects.new(name,None)
    node.location=xyz(loc)
    bpy.context.collection.objects.link(node)
    nodes[name]=node

materials={}
for name,rough,metal in [('Satin',.57,0),('Lacquer',.24,.27),('Glow',.4,0)]:
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if name=='Glow':
        shader.inputs['Emission Color'].default_value=(1,.72,.24,1)
        shader.inputs['Emission Strength'].default_value=.19
    colour=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    colour.layer_name='Pigment'
    mat.node_tree.links.new(colour.outputs['Color'],shader.inputs['Base Color'])
    materials[name]=mat

total=far_total=0
for (name,mat),pieces in parts.items():
    vertices,faces,pigment=[],[],[]
    for pts,quads,colours in pieces:
        off=len(vertices)
        vertices.extend(xyz(Vector(p)-Vector(origins[name])) for p in pts)
        faces.extend(tuple(off+i for i in face) for face in quads)
        pigment.extend(colours)
    mesh=bpy.data.meshes.new(name+'_'+mat)
    mesh.from_pydata(vertices,[],faces)
    data=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    for pt,c in zip(data.data,pigment):
        pt.color=c
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for e in bm.edges:
        e.smooth=e.calc_face_angle(0)<radians(65)
    for f in bm.faces:
        f.smooth=True
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(materials[mat])
    mesh.calc_loop_triangles()
    total+=len(mesh.loop_triangles)
    obj=bpy.data.objects.new(mesh.name,mesh)
    obj.parent=nodes[name]
    bpy.context.collection.objects.link(obj)
    # Keep a lightweight second mesh on each of the same animation pivots.
    # Preserve the lightning emblem, and favour hair over small facial details.
    ratio={'MaxEyes':.145,'MaxScarf':.33,'PilotHead':.245}.get(name,.198)
    if name=='PilotHead' and mat=='Glow':
        ratio=1
    far=obj.copy()
    far.data=mesh.copy()
    far.name='Far_'+mesh.name
    bpy.context.collection.objects.link(far)
    mod=far.modifiers.new(name='Distance',type='DECIMATE')
    mod.ratio=ratio
    mod.use_collapse_triangulate=True
    with bpy.context.temp_override(object=far):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Collapse can leave duplicate faces. Clean these before saving either format.
    far.data.validate()
    far.data.update()
    far.data.calc_loop_triangles()
    far_total+=len(far.data.loop_triangles)
    print(name,mat,len(mesh.loop_triangles),len(far.data.loop_triangles))
bpy.context.preferences.filepaths.save_version=0
print('Max triangles:',total,far_total)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'max.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'max.glb'),export_format='GLB',export_yup=True,
                          export_texcoords=False,export_animations=False,export_cameras=False,
                          export_lights=False,export_normals=True,export_apply=True)
