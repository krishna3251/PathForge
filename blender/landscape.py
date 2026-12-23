"""Build in a fresh background Blender process. Detailed mountain valley with linked assets."""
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
from math import sin, cos, pi, floor, hypot

# Coordinates in this file are column, row, elevation. Flip Y once at mesh creation.
mid = (n - 1) / 2
colors = dict(
    Meadow="95ae5b", Trail="9b7553", Pasture="afbe68", Moss="698d51",
    Alpine="818963", Scree="797974", Granite="626572", Snow="edf4fa",
    Soil="655043", Base="273443", Lake="148c99", Foam="88e0da",
    Sand="d2bd86", Spruce="194739", Pine="336347", Tips="507344",
    Oak="82a139", Gold="eba233", Copper="b8502e", Wood="673e28",
    Timber="ad7040", Steel="404958", Lime="f2ddaf", Clay="ce673d",
    Slate="415266", Window="ffbd65", Route="ffb210", Start="00ffcb",
    Goal="ff3354", Floor="455569")
biome = world.get("biome","alpine")
sim = world.get("simulation")
if biome == "snow":
    colors.update(Meadow="d9ebf4",Pasture="f8fbff",Moss="93b7cd",Alpine="b9cdda",
                  Lake="4e9ac0",Gold="6d9193",Copper="598584",Oak="4a777c")
elif biome == "desert":
    colors.update(Meadow="e5bc77",Pasture="efcd8d",Moss="b19958",Alpine="bb784b",
                  Snow="dd905c",Granite="994d35",Scree="b66543",Floor="86614b")
elif biome == "tropical":
    colors.update(Meadow="62ab4e",Pasture="81bf55",Moss="197249",Alpine="287248",
                  Snow="4c8044",Lake="08bac5",Oak="3da443",Gold="a6cc45",Copper="61aa35")
materials = {}
for name, hexcode in colors.items():
    mat = bpy.data.materials.new(name)
    rgba = tuple((v/255)**2.2 for v in bytes.fromhex(hexcode))+(1,)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = .17 if name == "Lake" else .74
    if name in ("Start","Goal","Route","Window"):
        shader.inputs["Emission Color"].default_value = rgba
        shader.inputs["Emission Strength"].default_value = 1.65
    materials[name] = mat


class Geometry:
    def __init__(self):
        self.verts, self.faces, self.names = [], [], []

    def add(self, name, points, faces):
        offset = len(self.verts)
        self.verts.extend((x,-y,z) for x,y,z in points)
        self.faces.extend(tuple(offset+i for i in reversed(face)) for face in faces)
        self.names.extend([name]*len(faces))

    def box(self, name, x,y,z, w,d,h):
        corners = [(x+a*w/2,y+b*d/2,k) for k in (z,z+h)
                   for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
        self.add(name,corners,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

    def rings(self, name, x,y,z, levels, count=8):
        pts, faces = [], []
        for j,(r,h) in enumerate(levels):
            for i in range(count):
                angle = i*2*pi/count
                pts.append((x+r*cos(angle),y+r*sin(angle),z+h))
                if j:
                    a, b = (j-1)*count+i, (j-1)*count+(i+1)%count
                    faces.append((a,b,b+count,a+count))
        faces.extend([tuple(reversed(range(count))),tuple(range(len(pts)-count,len(pts)))])
        self.add(name,pts,faces)

    def mesh(self,name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        slots = {}
        for key in dict.fromkeys(self.names):
            slots[key] = len(slots)
            mesh.materials.append(materials[key])
        mesh.polygons.foreach_set("material_index",[slots[k] for k in self.names])
        mesh.update()
        return mesh

    def build(self,name):
        return place(self.mesh(name),0,0,0)


def place(mesh,x,y,z,scale=1,angle=0):
    obj = bpy.data.objects.new(mesh.name,mesh)
    scene.collection.objects.link(obj)
    obj.location = (x-mid,mid-y,z)
    obj.scale = (scale,)*3
    obj.rotation_euler.z = angle
    return obj


def index(x,y):
    return min(n-1,max(0,round(y)))*n+min(n-1,max(0,round(x)))


def bed(tile):
    if tile["kind"] in ("water","bridge"):
        return -.38
    if tile["kind"] == "mountain":
        return .52+(tile["height"]-3)*.51
    return .26*tile["height"]


heights = list(map(bed, tiles))
# Lower rocky outcrops along the road cut to leave sightlines to the route.
for road_id,t in enumerate(tiles):
    if t["kind"] == "mountain" and any(tiles[index(road_id%n+a,road_id//n+b)]["kind"] == "road"
                                     for a,b in ((1,0),(-1,0),(0,1),(0,-1))):
        heights[road_id] = min(heights[road_id],1.42)


def altitude(x,y):
    i,j = floor(x),floor(y)
    def row(k):
        t = (x-i)**2*(3-2*(x-i))
        return heights[index(i,k)]*(1-t)+heights[index(i+1,k)]*t
    t = (y-j)**2*(3-2*(y-j))
    h = row(j)*(1-t)+row(j+1)*t
    # Cut a level shoulder so cliffs do not intersect the road surface.
    if tiles[index(x,y)]["kind"]=="road":
        dx,dy = x-round(x),y-round(y)
        r = max(abs(dx),abs(dy))
        if tiles[index(round(x)+(1 if dx>0 else -1),round(y))]["kind"] in ("road","bridge"):
            r = min(r,abs(dy))
        if tiles[index(round(x),round(y)+(1 if dy>0 else -1))]["kind"] in ("road","bridge"):
            r = min(r,abs(dx))
        h = .26+(h-.26)*max(0,(r-.32)/.18)
    # Broken ridgelines on rock, flatter ground in the valley.
    detail = .17*sin(5*x+4*y)+.12*cos(8*y-4*x)+.08*cos(13*x+9*y)
    return h+min(1,max(0,h-.65))*detail


ground = Geometry()
sub = 4 if n <= 65 else 2
limit = n*sub
for j in range(limit+1):
    for i in range(limit+1):
        x,y = i/sub-.5,j/sub-.5
        z = altitude(x,y)
        ground.verts.append((x,-y,z))
        if not i or not j:
            continue
        a = len(ground.verts)-1
        b = a-limit-1
        for tri in ((b-1,a-1,a),(b-1,a,b)):
            h = [ground.verts[k][2] for k in tri]
            avg = sum(h)/3
            slope = (max(h)-min(h))*sub
            color = "Meadow"
            if avg > 2.42+.23*sin(x*2+y) and slope<2.4:
                color = "Snow"
            elif avg>1.4 or (avg>.7 and slope>.94):
                color = "Granite" if slope>1.45 else "Scree"
            elif avg>.86:
                color = "Alpine"
            elif avg<.14:
                color = "Sand"
            elif tiles[index(x,y)]["kind"] == "forest":
                color = "Moss"
            elif sin(.77*x+.3*y)+cos(.85*y-.9*x)>.88:
                color = "Pasture"
            ground.faces.append(tri)
            ground.names.append(color)

# A skirt closes the exposed edges of the continuous height field.
for j in range(limit):
    t = j/sub-.5
    for x,y,u,v in [(t,-.5,t+1/sub,-.5),(n-.5,t,n-.5,t+1/sub),
                    (t+1/sub,n-.5,t,n-.5),( -.5,t+1/sub,-.5,t)]:
        ground.add("Soil",[(x,y,-.68),(u,v,-.68),(u,v,altitude(u,v)),(x,y,altitude(x,y))],[(0,1,2,3)])
ground.box("Base",mid,mid,-1.08,n+.26,n+.26,.4)
ground.build("Ridgelines")
water = Geometry()
water.box("Lake",mid,mid,-.18,n+.01,n+.01,.18)
for i,tile in enumerate(tiles):
    if tile["kind"]=="water":
        for _ in range(3):
            water.box("Foam",i%n+rng.uniform(-.39,.39),i//n+rng.uniform(-.42,.42),.003,rng.uniform(.08,.4),.016,.006)
water.build("River")

# These meshes are created once. Each instance only changes its transform.
def tree(kind):
    geo = Geometry()
    geo.rings("Wood",0,0,-.22,[(.072,0),(.04,1.05)],6)
    if biome=="desert":
        geo.rings("Pine",0,0,0,[(.11,0),(.11,1.08),(.045,1.16)],7)
        for side in (-1,1):
            geo.box("Pine",side*.125,0,.48,.29,.11,.11)
            geo.box("Pine",side*.25,0,.48,.11,.11,.36+.1*side)
    elif biome=="tropical":
        for i in range(8):
            a = i*pi/4
            x,y = cos(a),sin(a)
            geo.add("Oak" if i%2 else "Copper",[(0,0,1),(.3*x-.13*y,.3*y+.13*x,1.3),
                    (.62*x,.62*y,.82),(.3*x+.13*y,.3*y-.13*x,1.3)],[(0,1,2),(0,2,3)])
    elif kind in ("Pine","Spruce") or biome=="snow":
        for k in range(4):
            r = .34-.05*k
            geo.rings(kind if k<3 else "Tips",0,0,.24+.22*k,
                      [(r*.72,0),(r,.05),(.012,.57)],7)
    else:
        for x,y,z,r in [(0,0,.59,.38),(.17,.08,.52,.22),(-.15,-.12,.55,.24)]:
            geo.rings(kind,x,y,z,[(r*.5,-.15),(r,.1),(.7*r,.32),(.08,.42)],7)
    return geo.mesh(kind)


def building(floors,roof):
    geo = Geometry()
    h = floors*.36
    geo.box("Lime",0,0,-.2,.69,.64,h+.2)
    for k in range(floors):
        for p in (-.21,0,.21):
            geo.box("Window",p,0,k*.36+.12,.095,.655,.14)
            geo.box("Window",0,p,k*.36+.12,.705,.095,.14)
        geo.box("Wood",0,0,k*.36,.71,.66,.035)
    geo.box("Wood",0,.33,0,.13,.035,.24)
    for side in (-1,1):
        geo.box("Wood",side*.32,0,0,.032,.66,h)
        geo.box("Wood",0,side*.30,0,.71,.032,h)
    pts = [(x,y,h+z) for y in (-.38,.38) for x,z in ((-.42,0),(.42,0),(0,.29))]
    geo.add(roof,pts,[(0,1,2),(5,4,3),(0,2,5,3),(2,1,4,5),(0,3,4,1)])
    geo.box("Slate",.2,-.15,h,.1,.12,.34)
    return geo.mesh("House-"+roof+str(floors))


trees = [tree(k) for k in ("Spruce","Pine","Oak","Gold","Copper")]
houses = [building(f,r) for f in (1,2,3) for r in ("Clay","Slate")]
path_set = set(route)
if sim:
    for event in sim["events"]:
        path_set.update(event["path"])
for i,tile in enumerate(tiles):
    x,y = i%n,i//n
    if tile.get("building"):
        place(rng.choice(houses),x,y,altitude(x,y),rng.uniform(.85,1.04),rng.randrange(4)*pi/2)
    elif tile["kind"]=="forest" and i not in path_set:
        for _ in range(2 if n<65 else 1):
            u,v = x+rng.uniform(-.26,.26),y+rng.uniform(-.26,.26)
            species = rng.choice([0,0,1,1,2,2,3,4]) if altitude(u,v)<.62 else rng.randrange(2)
            place(trees[species],u,v,altitude(u,v),rng.uniform(.62,1.16),rng.random()*pi)

# Small meadow details are batched, keeping the scene tree manageable.
meadow = Geometry()
for i,tile in enumerate(tiles):
    if tile["kind"]!="grass" or tile.get("building") or i in path_set:
        continue
    x,y = i%n,i//n
    for _ in range(4 if n <= 65 else 1):
        u,v = x+rng.uniform(-.44,.44),y+rng.uniform(-.44,.44)
        z = altitude(u,v)
        if z<.3 and rng.random()<.09:
            meadow.rings("Scree",u,v,z-.08,[(.15,0),(.13,.15),(.065,.21)],5)
        else:
            for k in range(3):
                a = .044*(k-1)
                meadow.add("Moss" if k else "Pasture",[(u+a-.024,v,z-.035),(u+a+.024,v,z-.035),
                           (u+2*a,v+.03,z+rng.uniform(.07,.19))],[(0,1,2)])
if meadow.faces:
    meadow.build("Meadow details")

# Sample a quadratic bend inside each corner, keeping intersections straight.
def curve(x,y,a,b):
    for k in range(9):
        t = k/8
        yield (x+.5*((1-t)**2*a[0]+t*t*b[0]),y+.5*((1-t)**2*a[1]+t*t*b[1]))


def ribbon(geo,points,color,width,lift):
    pts,faces = [],[]
    for i,(x,y) in enumerate(points):
        u,v = points[max(0,i-1)]
        a,b = points[min(len(points)-1,i+1)]
        dx,dy = a-u,b-v
        length = hypot(dx,dy)
        for side in (-.5,.5):
            px,py = x+side*width*dy/length,y-side*width*dx/length
            z = max(.26,altitude(px,py))
            pts.append((px,py,z+lift))
        if i:
            k = i*2
            faces.append((k-2,k-1,k+1,k))
    geo.add(color,pts,faces)


def direction(i,j):
    return (j%n-i%n,j//n-i//n)


def roads_at(i):
    x,y = i%n,i//n
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        if 0<=x+dx<n and 0<=y+dy<n and tiles[i+dx+n*dy]["kind"] in ("road","bridge"):
            yield dx,dy


streets = Geometry()
for i,tile in enumerate(tiles):
    x,y = i%n,i//n
    if tile["kind"]=="bridge":
        for k in range(-3,4):
            streets.box("Timber",x+k/7,y,.21,.135,.81,.075)
        for side in (-1,1):
            streets.box("Wood",x,y+side*.36,.1,1,.08,.1)
            streets.box("Wood",x,y+side*.36,-.3,.085,.085,.88)
            streets.box("Timber",x,y+side*.36,.52,1,.055,.055)
    if tile["kind"]!="road":
        continue
    directions = list(roads_at(i))
    if len(directions)==2:
        ribbon(streets,list(curve(x,y,*directions)),"Trail",.49,.032)
    else:
        streets.box("Trail",x,y,.27,.50,.50,.025)
        for d in directions:
            dx,dy = d
            streets.box("Trail",x+.375*dx,y+.375*dy,.27,.25 if dx else .5,.25 if dy else .5,.025)
streets.build("Roads and bridges")

flags = Geometry()
line = Geometry()
for k,i in enumerate(route):
    x,y = i%n,i//n
    a = direction(i,route[max(0,k-1)])
    b = direction(i,route[min(k+1,len(route)-1)])
    if len(route)>1:
        ribbon(line,list(curve(x,y,a,b)),"Route",.165,.16)
    if k in (0,len(route)-1):
        z = altitude(x,y)
        color = "Goal" if k else "Start"
        flags.rings(color,x,y,z,[(.38,.04),(.38,.17)],16)
        flags.box("Steel",x,y,z,.078,.078,2.1)
        flags.box(color,x+.38,y,z+1.54,.78,.065,.56)
flags.build("Terminals")
track = line.build("Path")
track["node_ids"] = route
track["cost"] = world["cost"]
track["step_costs"] = steps

studio = Geometry()
studio.box("Floor",mid,mid,-1.25,n*9,n*9,.16)
floor_obj = studio.build("Studio")
floor_obj.hide_select = True
bpy.ops.object.camera_add(location=(n*.37,-n*1.55,n*2.38))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (Vector((0,0,.3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type = 'ORTHO'
cam.data.ortho_scale = n*1.46
cam.data.clip_end = n*8
bpy.ops.object.light_add(type='SUN',location=(-n,-n,n*2))
sun = bpy.context.object
sun.rotation_euler = (.38,-.76,-.18)
sun.data.energy = 4.1
sun.data.color = (1,.8,.57)
sun.data.angle = .21
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.48,.65,.94)
# Fade distant objects into cool sky light, leaving the foreground crisp.
scene.view_layers[0].use_pass_mist = True
mist = scene.world.mist_settings
mist.start = cam.location.length - .14*n
mist.depth = .60*n
mist.falloff = 'LINEAR'
scene.use_nodes = True
nodes = scene.node_tree.nodes
nodes.clear()
layers = nodes.new("CompositorNodeRLayers")
mix = nodes.new("CompositorNodeMixRGB")
mix.blend_type = 'ADD'
mix.inputs[2].default_value = (.042,.061,.088,1)
output = nodes.new("CompositorNodeComposite")
for source_socket, dest_socket in [(layers.outputs['Mist'],mix.inputs[0]),
                                    (layers.outputs['Image'],mix.inputs[1]),
                                    (mix.outputs[0],output.inputs[0])]:
    scene.node_tree.links.new(source_socket,dest_socket)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 40
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.resolution_x,scene.render.resolution_y = 1440,1260
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
def phase_visibility(obj, start, stop):
    for frame,scale in ((0,0),(start,1),(stop,0)):
        obj.scale = (scale,)*3
        obj.keyframe_insert(data_path="scale",frame=frame)
    for fc in obj.animation_data.action.fcurves:
        for key in fc.keyframe_points:
            key.interpolation = 'CONSTANT'


def animate_journey():
    events,trail = sim["events"],sim["trail"]
    scene.render.fps = 24
    # Advance one grid edge per six frames and hold for the arrival shot.
    def at(step):
        return 1+step*6
    scene.frame_end = at(len(trail)-1)+24
    rover = Geometry()
    rover.rings("Steel",0,0,0,[(.38,0),(.46,.15),(.33,.43)],12)
    rover.rings("Start",0,0,.36,[(.34,0),(.29,.18),(.08,.29)],12)
    rover.rings("Start",0,0,.08,[(.59,0),(.59,.075)],24)
    bot = rover.build("Courier")
    for k,node in enumerate(trail):
        x,y = node%n,node//n
        bot.location = (x-mid,mid-y,max(.26,altitude(x,y))+.29)
        bot.keyframe_insert(data_path="location",frame=at(k))
    for fc in bot.animation_data.action.fcurves:
        for key in fc.keyframe_points:
            key.interpolation = 'LINEAR'
    phase_visibility(track,1,at(events[1]["step"]))
    for j,event in enumerate(events):
        step = event["step"]
        path = event["path"]
        begin = at(step)
        end = at(events[j+1]["step"]) if j+1<len(events) else scene.frame_end+1
        if path[0]!=trail[step] or path[-1]!=world["goal"] or set(path)&set(event["closed"]):
            raise ValueError("Illegal plan")
        segment = trail[step:events[j+1]["step"]+1] if j+1<len(events) else trail[step:]
        if path[:len(segment)]!=segment:
            raise ValueError("Agent deviated from plan")
        scene.timeline_markers.new(event["event"],frame=begin)
        sun.data.energy = 2 if event["weather"]=="rain" else 4.1
        sun.data.keyframe_insert(data_path="energy",frame=begin)
        if j:
            geo = Geometry()
            for k,node in enumerate(path):
                a = direction(node,path[max(0,k-1)])
                b = direction(node,path[min(len(path)-1,k+1)])
                if len(path)>1:
                    ribbon(geo,list(curve(node%n,node//n,a,b)),"Route",.165,.16)
            for node in event["closed"]:
                geo.box("Goal",node%n,node//n,.32,.42,1.05,.75)
            phase_visibility(geo.build(event["event"]),begin,end)
    for fc in sun.data.animation_data.action.fcurves:
        for key in fc.keyframe_points:
            key.interpolation = 'CONSTANT'
    scene.timeline_markers.new("Arrival",frame=at(len(trail)-1))
    scene.frame_set(1)


if sim:
    animate_journey()
base = source.parent / ("journey" if sim else "alpine")
scene.render.filepath = '//' + base.name + '.png'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(base.with_suffix('.blend')),compress=True)
if '--glb' in args:
    bpy.ops.object.select_all(action='DESELECT')
    for obj in scene.objects:
        if obj.type=='MESH' and obj!=floor_obj:
            obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(base.with_suffix('.glb')),
                              export_format='GLB', use_selection=True, export_extras=True)
if '--render' in args:
    if sim:
        scene.frame_set(1+sim['events'][1]['step']*6)
    if '--draft' in args:
        scene.cycles.samples = 4
        scene.render.resolution_percentage = 65
    bpy.ops.render.render(write_still=True)
