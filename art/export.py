"""Re-export the open Dawn.blend after manual mesh edits."""
import bpy,json,os
from mathutils import Vector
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
    result[name]={key:values[:2] for key,values in groups.items()}
with open(os.path.join(root,'meshes.json'),'w',encoding='utf8') as fp:
    json.dump(dict(colors=colors,models=result),fp,separators=(',',':'))
print('Dawn export:',len(result),'models')
