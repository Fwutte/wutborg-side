"""Reusable vertex-colour primitives and two-level export for a single pilot.
Run each build in a fresh Blender process. Use X right, Y up, Z forward.
"""
from pathlib import Path
from math import sin, cos, pi, tau, radians
from collections import defaultdict
import bpy
import bmesh
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "assets/kart/blender"
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = defaultdict(list)
group = 'PilotHead'


def part(pivot):
    global group
    group=pivot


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
    pigment=[linear(c) for row in colors for c in (row if isinstance(row,list) else [row]*n)]
    assert len(pigment)==len(verts)
    parts[group,mat].append((verts,faces,pigment))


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
    if group in ('MaxEyes','LunaEyes'):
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


# Convert to Blender space. Distinct indices for all rigid moving parts.
def xyz(p):
    return p[0],-p[2],p[1]


def export_pilot(stem,origins,detail,glow=(1,.72,.24,1)):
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
            shader.inputs['Emission Color'].default_value=glow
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
        ratio=detail(name,mat)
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
    print(stem,'triangles:',total,far_total)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/f'{stem}.blend'),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/f'{stem}.glb'),export_format='GLB',export_yup=True,
                              export_texcoords=False,export_animations=False,export_cameras=False,
                              export_lights=False,export_normals=True,export_apply=True)
