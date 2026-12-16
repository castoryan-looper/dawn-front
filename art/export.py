"""Re-export the open Dawn.blend after manual mesh edits."""
import bpy,json,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,sqrt
# Compact baked contact shading. Query the evaluated Blender surfaces per asset,
# with a deterministic cosine-weighted hemisphere and a finite occlusion radius.
def contact(groups):
    vertices=[];triangles=[]
    for key,(data,faces,_) in groups.items():
        if key=='load':continue
        start=len(vertices)
        vertices.extend(Vector(data[i:i+3])*.001 for i in range(0,len(data),7))
        triangles.extend(tuple(start+t for t in faces[i:i+3]) for i in range(0,len(faces),3))
    tree=BVHTree.FromPolygons(vertices,triangles,all_triangles=True)
    angles=[(cos(i*2.39996)*sqrt((i+.5)/12),sin(i*2.39996)*sqrt((i+.5)/12),sqrt(1-(i+.5)/12)) for i in range(12)]
    for key,(data,faces,_) in groups.items():
        output=[]
        for i in range(0,len(data),7):
            p=Vector(data[i:i+3])*.001
            n=Vector(data[i+3:i+6]).normalized()
            u=n.orthogonal().normalized();v=n.cross(u)
            total=0.
            if n.length>.5:
                for x,y,z in angles:
                    d=tree.ray_cast(p+n*.004,u*x+v*y+n*z,.47)[3]
                    if d is not None:total+=1.-d/.47
            output.extend(data[i:i+7]);output.append(round(255*(1.-.69*total/12)))
        data[:]=output
root=os.path.dirname(bpy.data.filepath)
colors=json.loads(bpy.context.scene['palette'])
models={}
for col in bpy.context.scene.collection.children:
    if 'offset' not in col:continue
    group=models.setdefault(col.name,[])
    for obj in col.all_objects:
        if obj.type!='MESH':continue
        key=obj.data.materials[0].name
        group.append((obj,obj.get('joint','body'),key,Vector(col['offset'])))
deps=bpy.context.evaluated_depsgraph_get()
result={}
for name,items in models.items():
    groups={}
    for obj,joint,key,origin in items:
        ev=obj.evaluated_get(deps);mesh=ev.to_mesh()
        mesh.calc_loop_triangles()
        if hasattr(mesh,'calc_normals_split'):mesh.calc_normals_split()
        mat=ev.matrix_world
        normal=mat.to_3x3().inverted_safe().transposed()
        vs,faces,lookup=groups.setdefault(joint,([],[],{}))
        for tri in mesh.loop_triangles:
            for loop in tri.loops:
                point=mesh.loops[loop]
                p=mat@mesh.vertices[point.vertex_index].co-origin
                n=(normal@point.normal).normalized()
                value=tuple(round(v*1000) for v in (p.x,p.z,-p.y,n.x,n.z,-n.y))+(list(colors).index(key),)
                if value not in lookup:
                    lookup[value]=len(vs)//7;vs.extend(value)
                faces.append(lookup[value])
        ev.to_mesh_clear()
    contact(groups)
    result[name]={key:values[:2] for key,values in groups.items()}
with open(os.path.join(root,'meshes.json'),'w',encoding='utf8') as fp:
    json.dump(dict(colors=colors,models=result,stride=8),fp,separators=(',',':'))
print('Dawn export:',len(result),'models')
