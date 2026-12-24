"""Generate linked city blocks and export their transforms for the offline renderer."""
import json
import math
import random
import sys
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
seed = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 42
rng = random.Random(seed)
bpy.ops.wm.read_factory_settings(use_empty=True)
palette = ["486581", "bd8061", "527675", "c3ac92", "688399", "a76146"]
meshes = []
for i, hex_color in enumerate(palette):
    bpy.ops.mesh.primitive_cube_add(size=1)
    cube = bpy.context.object
    mat = bpy.data.materials.new("Facade %d" % i)
    mat.diffuse_color = [float((int(hex_color[j:j+2], 16)/255)**2.2) for j in (0,2,4)] + [1]
    cube.data.materials.append(mat)
    meshes.append(cube.data)
    bpy.data.objects.remove(cube, do_unlink=True)


def road_distance(x, z):
    # Distance from the centre lines of the two rounded loops.
    return min(abs(math.hypot(max(0, abs(a)-64), b)-32) for a,b in [(x,z),(z,x)])


def box(name, xyz, size, style):
    obj = bpy.data.objects.new(name, meshes[style])
    bpy.context.collection.objects.link(obj)
    obj.location = xyz
    obj.scale = size
    return obj


blocks = []
for x in range(-112,113,16):
    for z in range(-112,113,16):
        if math.hypot(x,z)>122 or (abs(x)<=8 and abs(z)<=8):
            continue
        # Reject plots too close to either road, including curved corners.
        if road_distance(x,z)<15 or rng.random()<.16:
            continue
        w, d = rng.randint(9,13), rng.randint(9,13)
        floors = rng.randint(2,6) if max(abs(x),abs(z))<68 else rng.randint(3,12)
        h = 3*floors
        style = rng.randrange(len(palette))
        obj = box("Block_%03d" % len(blocks), (x,-z,h/2), (w,d,h), style)
        box("Cornice", (x,-z,h+.2), (w+.5,d+.5,.4), 3)
        box("Plant", (x+1,-z,h+1), (w*.36,d*.42,1.6), 0)
        blocks.append([int(obj.location.x),int(-obj.location.y),w,d,h,style])

# The same centres and radii drive the Three.js markings and lane graph.
for axis in (0,1):
    curve = bpy.data.curves.new("Boulevard", "CURVE")
    curve.dimensions = '2D'
    curve.fill_mode = 'NONE'
    curve.bevel_depth = 4.4
    curve.bevel_resolution = 1
    spline = curve.splines.new("POLY")
    spline.points.add(129)
    for i,p in enumerate(spline.points):
        a = (i%65)*math.pi/64 - math.pi/2 + (i//65)*math.pi
        p.co = ((64 if i<65 else -64)+32*math.cos(a),32*math.sin(a),0,1)
    spline.use_cyclic_u = True
    road = bpy.data.objects.new("Ring", curve)
    road.scale.z = .018
    road.rotation_euler.z = axis*math.pi/2
    bpy.context.collection.objects.link(road)
(root/"lab"/"blocks.json").write_text(json.dumps(dict(seed=seed,palette=palette,blocks=blocks),indent=1)+"\n")
(root/"generated").mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/"generated"/"City.blend"))
print("City blocks",len(blocks))
