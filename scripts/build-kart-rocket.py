"""Original Wutborg homing rocket. Blender 4.3, Y-up GLB with nose along +Z.
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-rocket.py
"""
from math import cos, sin, pi, tau
from pathlib import Path
import bpy
import bmesh

OUT = Path(__file__).resolve().parents[1] / "assets/kart/blender"
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)



def enamel(name, color, metal, rough, coat=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    for k, v in [("Base Color", (*color, 1)), ("Metallic", metal), ("Roughness", rough),
                 ("Coat Weight", coat), ("Coat Roughness", .16),
                 ("Emission Color", (*color, 1)), ("Emission Strength", glow)]:
        bsdf.inputs[k].default_value = v
    return m


red = enamel("Corsa", (.90, .014, .022), .21, .235, .62)
white = enamel("Porcelain", (.96, .965, 1), .16, .26, .38)
gold = enamel("Amber", (1, .425, .023), .63, .244, .35)
navy = enamel("Graphite", (.018, .029, .062), .53, .34)
metal = enamel("Titanium", (.34, .43, .58), .79, .255)
glass = enamel("Optic", (.005, .044, .167), .31, .123, 1)
cyan = enamel("Signal", (.015, .70, 1), .1, .19, glow=2.4)
heat = enamel("Ignition", (1, .21, .009), .09, .25, glow=3.0)


def mesh(name, mat, verts, faces, smooth=False, bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    if bevel:
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
        bm.to_mesh(data)
        bm.free()
    data.update()
    for face in data.polygons:
        face.use_smooth = smooth
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    return o


# Axial station, clock angle and radial distance. Station increases towards the nose.
def pt(s, a, r, across=0):
    return (r*sin(a)+across*cos(a), -s, r*cos(a)-across*sin(a))


def grid(name, mat, profile, n, pos, loop=True, smooth=True):
    width = n if loop else n+1
    vertices = [pos(s, j/n, r) for s, r in profile for j in range(width)]
    faces = []
    for i in range(len(profile)-1):
        for j in range(n):
            x, y = i*width+j, i*width+(j+1) % width
            faces.append((x, x+width, y+width, y))
    return mesh(name, mat, vertices, faces, smooth)


def lathe(name, mat, profile, n=40):
    return grid(name, mat, profile, n, lambda s, t, r: pt(s, tau*t, r))


def band(name, mat, s, w, r, edge=.008, n=40):
    a, b = s-w/2, s+w/2
    lathe(name, mat, [(a, r-edge*2), (a+edge, r), (b-edge, r), (b, r-edge*2)], n)


def stripe(mat, profile, a, width, lift=.003):
    return grid("Paintwork", mat, profile, 4,
                lambda s, t, r: pt(s, a+(t-.5)*width, r+lift), False)


def blade(name, mat, a, points, thickness, bevel, offset=0):
    n = len(points)
    vs = [pt(s, a, r, offset+d*thickness/2) for d in [-1, 1] for s, r in points]
    faces = [list(range(n)), list(range(n, 2*n))]
    faces += [(j, (j+1) % n, (j+1) % n+n, j+n) for j in range(n)]
    mesh(name, mat, vs, faces, bevel=bevel)


def radial(name, mat, s, a, profile, n=24, shift=0):
    # Recessed lenses, trim and countersunk fasteners on the curved shell.
    return grid(name, mat, profile, n,
                lambda h, t, r: pt(s+r*cos(tau*t), a, h, shift-r*sin(tau*t)))


# Rounded ogive with lacquered racing stripes and a short polished nose tip.
nose = [(.535,.579),(.563,.584),(.637,.576),(.761,.55),(.885,.507),
        (1.01,.45),(1.134,.379),(1.244,.303),(1.353,.214),(1.431,.14),
        (1.475,.082),(1.494,.036),(1.499,.001)]
lathe("Nose fairing", red, nose, 48)
for a in [0, pi]:
    stripe(white, nose[:10], a, .31)
    for side in [-1,1]:
        stripe(gold, nose[:10], a+side*.227, .047, .004)
lathe("Tip", gold, [(1.418,.149),(1.433,.145),(1.48,.085),(1.498,.042),(1.504,0)], 24)
lathe("Monocoque", white, [(-.78,.44),(-.658,.504),(-.46,.55),(-.31,.565),
                        (.06,.583),(.34,.586),(.51,.579),(.53,.56)], 48)
band("Front seal", navy, .503,.107,.589)
band("Nose racing ring", gold, .498,.067,.599)
band("Fillet", metal, .434,.022,.588,.004)
band("Rear trim", gold, -.448,.065,.562)
band("Waist", navy, -.495,.053,.551)
lathe("Afterbody", red, [(-.926,.372),(-.858,.447),(-.76,.483),(-.624,.523),(-.535,.537),(-.51,.534)])
band("Aft seal", navy, -.863,.08,.456)
band("Aft pinstripe", gold, -.829,.038,.47,.006)

# Twin cyan tracking optics. The rim, lens, glint and bolts are real geometry.
for a in [pi/2,-pi/2]:
    radial("Lens socket", navy, .093,a,[(.486,.251),(.557,.254),(.584,.237),(.589,.2)],32)
    radial("Lens bezel", gold, .093,a,[(.563,.234),(.599,.239),(.623,.224),(.625,.17),(.598,.151)],32)
    radial("Retainer", navy, .093,a,[(.601,.18),(.625,.174),(.636,.147)],32)
    radial("Target light", cyan, .093,a,[(.631,.15),(.64,.146),(.64,.128)],32)
    radial("Sapphire dome", glass, .093,a,[(.631,.132),(.657,.12),(.686,.082),(.697,0)],32)
    radial("Focus", cyan, .093,a,[(.69,.048),(.7,.041),(.703,0)],20)
    for i in range(8):
        t = i*tau/8
        radial("Bezel stud", metal, .093+.201*cos(t),a,[(.624,.015),(.632,.012),(.634,0)],7,.201*sin(t))


# Domed Wutborg team crest on the spine. Map the inlay to the curved body.
def inlay(name, mat, path, lift):
    verts = [pt(s, x/.58, .584+.042*min(s,0)+lift) for x,s in path]
    mesh(name, mat, verts, [list(range(len(path)))])


for mat,w,h in [(gold,1,.005),(navy,.87,.011)]:
    boundary = [(-.236,.244),(.236,.244),(.208,.055),(.165,-.023),(0,-.116),(-.165,-.023),(-.208,.055)]
    for j in range(len(boundary)):
        x0,s0 = boundary[j]
        x1,s1 = boundary[(j+1)%len(boundary)]
        if abs(x0-x1)<.01:
            continue
        for k in range(6):
            def point(t):
                return ((x0+(x1-x0)*t)*w,(s0+(s1-s0)*t-.08)*w+.08)
            p0,p1 = point(k/6),point((k+1)/6)
            # Subdivide along the circumference to follow the barrel.
            for l in range(6):
                def lerp(p,u):
                    return (p[0]*u,.08+(p[1]-.08)*u)
                inlay("Team shield",mat,[lerp(p0,l/6),lerp(p0,(l+1)/6),lerp(p1,(l+1)/6),lerp(p1,l/6)],h)
for sign in [1,-1]:
    def letter(path):
        pts = [(sign*x,s) for x,s in path]
        inlay("W inlay",white,pts if sign>0 else pts[::-1],.017)
    letter([(.10,.169),(.16,.169),(.091,.001),(.038,.001)])
    letter([(0,.136),(.026,.136),(.087,.004),(.033,.004),(0,.068)])

for j in range(12):
    a=(j+.5)*tau/12
    radial("Body rivet",metal,.368,a,[(.58,.021),(.591,.019),(.597,0)],8)

# Curved checkerboard band behind the lens, beneath the fin roots.
for j in range(32):
    lo = j*tau/32
    s0,r0,s1,r1 = (-.41,.56,-.334,.568) if j%2 else (-.334,.568,-.258,.573)
    grid("Chequers",navy,[(s0,r0),(s1,r1)],2,lambda s,t,r:pt(s,lo+t*tau/32,r),False)

# Four swept stabilisers with rolled edges, cream insignia and navigation tips.
for j in range(4):
    a = j*pi/2
    blade("Fin root",navy,a,[(-1.07,.375),(-.303,.512),(-.297,.573),(-.59,.66),(-.989,.603)],.204,.033)
    blade("Swept fin",red,a,[(-1.31,1.008),(-1.282,1.102),(-1.092,1.075),(-.874,.981),
          (-.305,.61),(-.306,.535),(-.935,.426),(-1.054,.487),(-1.078,.719)],.141,.036)
    for side in [-1,1]:
        blade("Wing flash",white,a,[(-1.204,.949),(-1.135,.86),(-.676,.696),(-.974,.891)],
              .009,.003,side*.071)
    blade("Wingtip",gold,a,[(-1.321,1.033),(-1.291,1.108),(-1.085,1.083),(-.985,1.028),(-1.235,.994)],.149,.021)
    blade("Beacon",cyan,a,[(-1.304,1.043),(-1.282,1.089),(-1.154,1.073),(-1.205,1.037)],.155,.008)

# Stepped titanium exhaust with twelve angled petals and a recessed hot core.
lathe("Motor",navy,[(-1.225,.365),(-1.151,.372),(-1.048,.348),(-.934,.393),(-.875,.419)],32)
band("Exhaust shield",metal,-.946,.069,.419)
band("Plasma supply",cyan,-1.013,.044,.38)
for j in range(12):
    grid("Exhaust petal",metal,[(-1.274,.418),(-1.25,.43),(-1.075,.382),(-1.049,.366)],2,
         lambda s,t,r:pt(s,(j+t*.846)*tau/12,r),False,False)
lathe("Bell lip",navy,[(-1.16,.183),(-1.303,.339),(-1.309,.39),(-1.29,.418),(-1.244,.421)],36)
lathe("Hot rim",gold,[(-1.302,.318),(-1.317,.33),(-1.318,.362),(-1.306,.378)],36)
lathe("Combustion",heat,[(-1.258,.001),(-1.268,.226),(-1.298,.313),(-1.292,.32)],32)

# Join by finish. All instances share the same geometry and PBR materials.
bpy.ops.object.select_all(action="DESELECT")
for mat in (red,white,gold,navy,metal,glass,cyan,heat):
    group = [o for o in bpy.context.scene.objects if o.type=="MESH" and o.data.materials[0]==mat]
    for obj in group:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    if len(group)>1:
        bpy.ops.object.join()
    bpy.context.object.name = "Rocket_"+mat.name
    bpy.ops.object.select_all(action="DESELECT")

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"wutborg-rocket.blend"),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/"wutborg-rocket.glb"),export_format="GLB",
    export_yup=True,export_apply=True,export_cameras=False,export_lights=False,
    export_extras=False,export_texcoords=False,export_normals=True,
    export_animations=False,export_materials="EXPORT")
print("Rocket triangles",sum(len(o.data.loop_triangles) for o in bpy.context.scene.objects))
