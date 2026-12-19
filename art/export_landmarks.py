"""Export hand-edited Landmark meshes with Blender 3.1 or later.

blender -b art/Landmarks.blend --python-exit-code 1 --python art/export_landmarks.py
Object names are map IDs. Object locations arrange the preview grid only.
"""
import base64
import json
import struct
from pathlib import Path

import bpy
import bmesh


def paint_code(material):
    channels = [round(255 * min(1, max(0, v)) ** (1 / 2.2))
                for v in material.diffuse_color[:3]]
    return (channels[0] << 16) | (channels[1] << 8) | channels[2]


def export_scene(target):
    palette, models = [], {}
    objects = sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'),
                     key=lambda o: (o.location.y, o.location.x, o.name))
    if not objects or not {'palace', 'eiffel', 'empire'} <= {o.name for o in objects}:
        raise ValueError("Open the landmark collection first")
    graph = bpy.context.evaluated_depsgraph_get()
    for source in objects:
        obj = source.evaluated_get(graph)
        mesh = obj.to_mesh()
        try:
            if not 0 < len(mesh.vertices) < 65536 or not mesh.polygons:
                raise ValueError(f"{obj.name} needs 1 to 65535 vertices and solid faces")
            slots = []
            for slot in obj.material_slots:
                color = paint_code(slot.material)
                if color not in palette:
                    palette.append(color)
                slots.append(palette.index(color))
            if len(palette) > 256:
                raise ValueError("At most 256 unique paints per library")
            # Preserve rotations and scale, excluding the preview grid offset.
            basis = obj.matrix_world.to_3x3()
            if basis.determinant() <= 0:
                raise ValueError(f"Apply scale and check face direction on {obj.name}")
            data = bytearray()
            for v in mesh.vertices:
                x, z, y = basis @ v.co
                coords = tuple(round(n * 1000) for n in (x, y, -z))
                data.extend(struct.pack("<hhh", *coords))
                v.co = (coords[0]/1000, -coords[2]/1000, coords[1]/1000)
            bm = bmesh.new()
            try:
                bm.from_mesh(mesh)
                if any(not e.is_manifold or not e.is_contiguous for e in bm.edges):
                    raise ValueError(f"Check open edges and face normals in {obj.name}")
            finally:
                bm.free()
            mesh.update()
            mesh.calc_loop_triangles()
            for face in mesh.loop_triangles:
                if face.area <= 1e-8:
                    raise ValueError(f"Collapsed triangle after quantization in {obj.name}")
                data.extend(struct.pack("<HHHB", *face.vertices, slots[face.material_index]))
            models[obj.name] = [len(mesh.vertices), base64.b64encode(data).decode("ascii")]
            print(obj.name, len(mesh.loop_triangles), "faces", len(data), "bytes")
        finally:
            obj.to_mesh_clear()
    content = json.dumps({"colors": palette, "models": models}, separators=(",", ":"))
    target.write_text("// Generated from art/landmarks.py. Run the Blender script to rebuild.\n"
                      "export default " + content + ";\n", encoding="ascii")


if __name__ == "__main__":
    export_scene(Path(__file__).resolve().with_name("landmarks.js"))
