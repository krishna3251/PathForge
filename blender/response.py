"""Run blender -b --factory-startup -P blender/response.py to rebuild the lead SUV."""
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
def part(name, pos, size, color, radius=.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = obj.modifiers.new("Soft edges", "BEVEL")
    bevel.width, bevel.segments = radius, 3
    if color not in materials:
        mat = bpy.data.materials.new(color)
        mat.diffuse_color = [float((int(color[i:i+2],16)/255)**2.2) for i in (0,2,4)]+[1]
        mat.metallic, mat.roughness = .25, .29
        materials[color] = mat
    obj.data.materials.append(materials[color])

paint, glass, trim, metal = '22eac5','142839','19232a','c1d6dd'
part('Bumper',(0,0,.48),(4.35,1.86,.32),trim,.12)
part('Body',(0,0,.89),(4.26,1.93,.75),paint,.18)
part('Glass',(-.31,0,1.37),(2.82,1.73,.78),glass,.23)
part('Canopy',(-.32,0,1.74),(2.53,1.69,.12),paint,.05)
part('Grille',(2.129,0,.87),(.05,1.12,.38),trim)
for j in range(4):
    part('Vent',(2.16,0,.75+j*.074),(.02,1,.018),metal)
for side in (-1,1):
    part('Rail',(-.3,side*.65,1.84),(2.3,.055,.07),trim)
    part('Door',(-.38,side*.862,1.43),(.11,.06,.57),trim)
    part('Mirror',(.91,side*1.04,1.26),(.24,.23,.15),paint)
    part('Step',(0,side*.97,.46),(2.09,.09,.09),metal)
    part('Light',(2.087,side*.72,1.02),(.106,.38,.17),'fff7cd')
    for x in (-1,.39):
        part('Handle',(x,side*.97,1.06),(.23,.04,.04),trim)
    for x in (-1.34,1.34):
        part('Arch',(x,side*.96,.68),(.92,.09,.14),trim)
root = Path(__file__).resolve().parents[1]
bpy.ops.export_scene.gltf(filepath=str(root/'lab'/'response.glb'),export_apply=True)
