"""Build in a fresh background Blender process. One mesh per material."""
import bpy
import json
import math
from pathlib import Path
import random
import sys
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
source = Path(args[0]).resolve()
world = json.loads(source.read_text())
n, tiles, route = world["size"], world["tiles"], world["path"]
if world["version"] != 1 or len(tiles) != n*n or not 17 <= n <= 129:
    raise ValueError("Unsupported world dimensions or schema")
if not route or (route[0], route[-1]) != (world["start"], world["goal"]):
    raise ValueError("Incorrect route endpoints")
if any(not 0 <= i < n*n or tiles[i]["cost"] <= 0 for i in route):
    raise ValueError("Route crosses a blocked tile")
steps = [tiles[b]["cost"] + world.get("uphill", 0) * max(0, tiles[b]["height"] - tiles[a]["height"])
         for a, b in zip(route, route[1:])]
if steps != world.get("stepCosts", steps) or sum(steps) != world["cost"]:
    raise ValueError("Route cost mismatch")
for a, b in zip(route, route[1:]):
    if abs(a%n-b%n) + abs(a//n-b//n) != 1:
        raise ValueError("Discontinuous path")

if not bpy.app.background:
    raise RuntimeError("Run via npm run blender in a dedicated background process")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(world["seed"])
palette = dict(Grass="93bd65", Meadow="aac96a", Moss="629053", Pine="166454",
               Fir="238467", Bark="784530", Rock="778299", Snow="f1fbff",
               Water="269fc4", Ripples="91e5ee", Road="c18554", Deck="98573b",
               Earth="755143", Path="ffdc42", Start="00ffd0", Goal="ff475a",
               Frame="23334b", Floor="344967")
groups = {name: ([], []) for name in palette}


def solid(name, points, faces):
    verts, polys = groups[name]
    offset = len(verts)
    verts.extend(points)
    polys.extend(tuple(offset+i for i in face) for face in faces)


def box(name, x, y, bottom, top, w=1, d=1):
    points = [(x+a*w/2, y+b*d/2, z) for z in (bottom, top)
              for a, b in ((-1,-1),(1,-1),(1,1),(-1,1))]
    solid(name, points, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),
                         (2,3,7,6),(3,0,4,7)])


def cone(name, x, y, z, radius, height):
    points = [(x+radius*math.cos(i*math.pi/3), y+radius*math.sin(i*math.pi/3), z)
              for i in range(6)]
    solid(name, points+[(x,y,z+height)], [(5,4,3,2,1,0)]+[(i,(i+1)%6,6) for i in range(6)])


def position(i):
    return i%n-(n-1)/2, (n-1)/2-i//n, tiles[i]["height"]*.24


path_set = set(route)
box("Frame", 0, 0, -1.45, -.94, n+.42, n+.42)
box("Earth", 0, 0, -.95, -.21, n, n)
for i, tile in enumerate(tiles):
    x, y, z = position(i)
    kind = tile["kind"]
    if tile.get("building"):
        box("Grass", x, y, -.22, z)
        box("Snow", x, y, z, z+.75, .7, .7)
        box("Deck", x, y, z+.75, z+.86, .82, .82)
    elif kind in ("water","bridge"):
        box("Water", x, y, -.22, 0)
        if kind == "bridge":
            for k in range(-2,3):
                box("Deck", x+k*.2, y, .06, z, .18, .92)
        elif rng.random() < .34:
            box("Ripples", x, y, .001, .008, .43, .048)
    elif kind == "mountain":
        box("Rock", x, y, -.22, z)
        cap = .6 + rng.random()*.65
        cone("Rock", x, y, z, .57, cap)
        if z >= 1.65:
            cone("Snow", x, y, z+cap*.49, .302, cap*.53)
    elif kind == "forest":
        box("Moss", x, y, -.22, z)
        h = rng.uniform(.75,1.4)
        if i not in path_set:
            box("Bark", x, y, z, z+.48, .17, .17)
            cone("Pine", x, y, z+.24, .44, h*.72)
            cone("Fir", x, y, z+.24+h*.35, .35, h*.72)
    elif kind in ("road","grass"):
        name = "Road" if kind == "road" else rng.choice(["Grass","Meadow"])
        box(name, x, y, -.22, z)
    else:
        raise ValueError(kind)

# Put a strip across each shared edge, with a riser between different heights.
for i in route:
    x, y, z = position(i)
    box("Path", x, y, z+.04, z+.12, .25, .25)
for a, b in zip(route, route[1:]):
    x, y, z = position(a)
    u, v, w = position(b)
    for px, py, pz in ((x,y,z),(u,v,w)):
        box("Path", (2*px+x+u)/4, (2*py+y+v)/4, pz+.041, pz+.119,
            .51 if x != u else .24, .51 if y != v else .24)
    if z != w:
        box("Path", (x+u)/2, (y+v)/2, min(z,w)+.04, max(z,w)+.12, .24, .24)
for i, name in ((route[0],"Start"), (route[-1],"Goal")):
    x,y,z = position(i)
    box(name, x,y,z,z+.23,.85,.85)
    box("Frame", x,y,z,z+2.45,.11,.11)
    box(name, x+.47,y,z+1.75,z+2.43,1,.12)

box("Floor", 0,0,-1.6,-1.46,n*8,n*8)
for name, (verts, faces) in groups.items():
    if not verts:
        continue
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(name)
    color = tuple((v/255)**2.2 for v in bytes.fromhex(palette[name]))+(1,)
    mat.diffuse_color = color
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    if name in ("Start","Goal","Path"):
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = .85
    mesh.materials.append(mat)
    if name == "Floor":
        obj.hide_viewport = True
        obj.hide_select = True
    if name == "Path":
        obj["node_ids"] = route
        obj["cost"] = world["cost"]

bpy.ops.object.camera_add(location=(n*.25,-n*.93,n*2.25))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type = 'ORTHO'
cam.data.ortho_scale = n*1.47
cam.data.clip_end = n*6
bpy.ops.object.light_add(type='SUN', location=(-n,-n,n*2))
sun = bpy.context.object
sun.rotation_euler = (0.48,-0.52,-.15)
sun.data.energy = 3.2
sun.data.angle = .16
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.55,.65,.85)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 1200, 1120
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
base = source.with_suffix('')
scene.render.filepath = '//' + base.name + '.png'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(base.with_suffix('.blend')), compress=True)
if '--glb' in args:
    bpy.ops.object.select_all(action='DESELECT')
    for obj in scene.objects:
        if obj.type == 'MESH' and obj.name != 'Floor':
            obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(base.with_suffix('.glb')),
                              export_format='GLB', use_selection=True, export_extras=True)
if '--render' in args:
    bpy.ops.render.render(write_still=True)
