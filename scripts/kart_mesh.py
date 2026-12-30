"""Mesh primitives for single-vehicle Blender builds in X-right, Y-up, Z-forward space."""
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


def hull(mat, sections, side=1, group='Chassis',
         curve=((.70,0),(.94,.08),(1,.24),(1,.58),(.94,.80),(.78,.95),(.55,1))):
    """Coachwork section: station, lateral centre, half beam, sole, crown."""
    outline = (*curve, *((-a,b) for a,b in reversed(curve)))
    rings = []
    for z, x, w, low, high in sections:
        rings.append([(side*(x+a*w), low+(high-low)*b, z)
                      for a,b in outline])
    sweep(mat, rings, group=group)


def blade(mat, polygon, thickness, group='Chassis'):
    sweep(mat, [polygon, [tuple(Vector(p)+Vector(thickness)) for p in polygon]], group=group)


def rib(mat, start, end, radius, count=10, group='Chassis'):
    v = (Vector(end)-Vector(start)).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    angles = [tau*i/count for i in range(count)]
    sweep(mat, [[tuple(Vector(p)+radius*(cos(a)*u+sin(a)*w)) for a in angles]
                for p in [start, end]], group=group)


def lathe(mat, axis, center, profile, n=24, group='Chassis', closed=True):
    point = Vector(center)
    def ring(d,r):
        return [tuple(point+Vector((d,r*cos(a),r*sin(a)) if axis=='x'
                      else (r*cos(a),r*sin(a),d))) for a in (i*tau/n for i in range(n))]
    sweep(mat,[ring(d,r) for d,r in profile], closed, group)


# Combine by material within a moving part. Preserve creases at panel edges.
def xyz(p):
    return p[0],-p[2],p[1]


def export_kart(stem):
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
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/f'{stem}.blend'),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/f'{stem}.glb'),export_format='GLB',export_yup=True,
                              export_texcoords=False,export_animations=False,export_cameras=False,
                              export_lights=False,export_normals=True,export_apply=True)


def sprint_cockpit(seat, rim, grip, trim):
    """Bucket and steering wheel at the stock pilot's contact points."""
    hull(seat, [(-.651,0,.297,.549,1.088),(-.521,0,.383,.548,1.115),
                (-.344,0,.429,.534,.743),(.397,0,.393,.538,.702)])
    rib(seat,(0,.608,.472),(0,.978,.365),.039,8)
    rib(trim,(-.221,.978,.365),(.221,.978,.365),.028,6)
    rib(grip,(0,.978,.334),(0,.978,.399),.066,10)

    def handle(a):
        return (.235*cos(a),.978+.152*sin(a),.365+.092*sin(a))

    for i in range(16):
        rib(grip if i in (3,4,11,12) else rim,handle(tau*i/16),handle(tau*(i+1)/16),.028,6)


def wheel_pivots(axle):
    """Build the axles, then yield each centred wheel in game order."""
    for front,z in [(True,.77),(False,-.76)]:
        for side in (-1,1):
            name='Wheel_'+('F' if front else 'R')+('L' if side<0 else 'R')
            origins[name]=(side*.83,.35,z)
            rib(axle,(side*.377,.35,z),(side*.83,.35,z),.052,8)
            yield name,side,front
