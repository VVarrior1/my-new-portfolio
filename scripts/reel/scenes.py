# The four project pictures on the home page.
# blender -b -P scripts/reel/scenes.py -- <scene> <texdir> <outdir> [samples]   (writes <scene>-wide.png and <scene>-tall.png)
# texdir holds dawnrank.png and cyd.png, the phone screens (real captures).
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--')+1:]
scene, tex, out = a[:3]; spp = int(a[3]) if len(a) > 3 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = d.type == 'METAL'
S.cycles.device = 'GPU'; S.cycles.samples = spp; S.cycles.use_denoising = True
S.view_settings.view_transform = 'Standard'
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True
def world(c, s):
    b = W.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
def lin(h):
    v = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in v)
def mat(c, rough=.6, bump=0, scale=40, metal=0, emit=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 12
        co = n.new('ShaderNodeTexCoord'); l.new(co.outputs['Object'], t.inputs['Vector'])
        k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = .02
        l.new(t.outputs['Fac'], k.inputs['Height']); l.new(k.outputs['Normal'], b.inputs['Normal'])
    return m
def img(name, emit=0, tint=None, rough=.4):
    m = bpy.data.materials.new('i'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{tex}/{name}.png')
    b.inputs['Roughness'].default_value = rough
    if tint is None: l.new(t.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*tint, 1)
    if emit:
        if tint is None: l.new(t.outputs['Color'], b.inputs['Emission Color'])
        else: b.inputs['Emission Color'].default_value = (*tint, 1)
        b.inputs['Emission Strength'].default_value = emit
    l.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return m
def box(size, loc, m, bev=.01, rot=(0, 0, 0), seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bev:
        k = o.modifiers.new('b', 'BEVEL'); k.width = bev; k.segments = seg; o.data.shade_smooth(); o.modifiers.new('n', 'WEIGHTED_NORMAL')
    o.data.materials.append(m); return o
def plane(w, h, loc, rot, m, parent=None):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = (w, h, 1); o.data.materials.append(m)
    if parent: o.parent = parent
    return o
def area(loc, target, size, power, c=(1, 1, 1), sy=None):
    d = bpy.data.lights.new('l', 'AREA'); d.size = size; d.energy = power; d.color = c
    if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new('l', d); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def cam(loc, target, lens, f=0):
    d = bpy.data.cameras.new('c'); d.lens = lens; o = bpy.data.objects.new('c', d); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o
    if f: d.dof.use_dof = True; d.dof.aperture_fstop = f; d.dof.focus_distance = (Vector(target)-Vector(loc)).length

P = math.pi
cobalt, ice, white = lin('2a46ff'), lin('dbe7f6'), (.8, .8, .8)
from mathutils import kdtree
def link(o): S.collection.objects.link(o); return o
def slab(w, h, r, z0, z1, m, e):
    pts = []
    for cx, cy, s in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 1), (-w/2+r, -h/2+r, 2), (w/2-r, -h/2+r, 3)):
        for i in range(25): t = (s+i/24)*P/2; pts.append((cx+r*math.cos(t), cy+r*math.sin(t)))
    n = len(pts); v = [(x, y, z0) for x, y in pts]+[(x, y, z1) for x, y in pts]
    f = [tuple(range(n-1, -1, -1)), tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    me = bpy.data.meshes.new('s'); me.from_pydata(v, [], f); uv = me.uv_layers.new()
    for lp in me.loops: x, y, _ = v[lp.vertex_index]; uv.data[lp.index].uv = (x/w+.5, y/h+.5)
    o = link(bpy.data.objects.new('s', me)); me.materials.append(m); o.parent = e; return o
def phone(name, loc, rot, emit=.8):
    e = link(bpy.data.objects.new('e', None))
    k = slab(.98, 2.06, .165, -.05, .05, mat((.09, .09, .1), .25, metal=.95), e).modifiers.new('b', 'BEVEL'); k.width = .016; k.segments = 4; k.limit_method = 'ANGLE'
    slab(.955, 2.035, .155, .05, .052, mat((.002, .002, .002), .1), e)
    slab(.905, 1.966, .13, .0525, .0535, img(name, emit=emit, rough=.12), e)
    e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]; return e
def tube(pts, r, m):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.resolution_u = 24
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    c.materials.append(m); return link(bpy.data.objects.new('t', c))
def ball(r, loc, m, seg=64):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg//2, location=loc); o = bpy.context.object; o.data.shade_smooth(); o.data.materials.append(m); return o
def sweep(c, rough=.55):   # seamless floor + back wall
    v, f = [], []; prof = [(-14, 0), (3, 0)]+[(3+3*math.sin(a*P/40), 3-3*math.cos(a*P/40)) for a in range(1, 21)]+[(6, 16)]
    for y, z in prof: v += [(-22, y, z), (22, y, z)]
    for i in range(len(prof)-1): q = 2*i; f.append((q, q+1, q+3, q+2))
    me = bpy.data.meshes.new('w'); me.from_pydata(v, [], f); me.materials.append(mat(c, rough)); me.shade_smooth(); link(bpy.data.objects.new('w', me))

if scene == 'systemlab':   # three machines on one line; the middle one is overloaded
    world((.75, .82, 1), .35); sweep(cobalt, .42)
    shell = mat((.78, .79, .82), .32); dark = mat((.01, .011, .014), .18); hot = mat(lin('ff2a10'), .4, emit=1.6); cool = mat(lin('cfe0ff'), .4, emit=1.1)
    for x, y, lv, m in ((-1.75, .35, 3, cool), (0, 0, 9, hot), (1.75, .35, 2, cool)):
        box((1.12, 1.12, 1.42), (x, y, .79), shell, .075, seg=8)
        box((.9, .9, .08), (x, y, .04), dark, .02)
        box((.66, .05, 1.0), (x, y-.55, .8), dark, .04)
        for i in range(9):
            box((.5, .03, .062), (x, y-.582, .41+i*.0975), m if i < lv else mat((.03, .032, .04), .4), .012)
        ball(.05, (x+.4, y-.555, 1.36), m, 24)
    cable = mat((.02, .02, .025), .5)
    for a, b, ya, yb in ((-1.19, -.56, .35, 0), (.56, 1.19, 0, .35)):
        for dz in (.5, .66): tube([(a, ya, dz), (a+.18, ya-.06, dz-.05), (b-.18, yb-.06, dz-.05), (b, yb, dz)], .035, cable)
    tube([(-8, .9, .06), (-4, .5, .06), (-2.9, .35, .3), (-2.31, .35, .58)], .035, cable)
    area((-4, -3, 6), (0, 0, .5), 2.2, 520); area((4, 2, 3.5), (0, 0, .8), 1.4, 260, (.8, .87, 1)); area((0, -6, 1.5), (0, 0, .8), 3, 50)
    wide = ((1.2, -8.2, 2.7), (0, 0, .95), 37, -.2); tall = ((1.0, -8.6, 2.7), (0, 0, .85), 80, 0)
elif scene == 'motionlab':   # a ball on a tee and the path of one swing, with its eight events
    world((1, 1, 1), .7); sweep(ice, .7)
    me = bpy.data.meshes.new('g'); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1); g = bpy.context.object
    N = 340; kd = kdtree.KDTree(N)
    for i in range(N): z = 1-2*(i+.5)/N; q = math.sqrt(1-z*z); a = i*P*(3-math.sqrt(5)); kd.insert((q*math.cos(a), q*math.sin(a), z), i)
    kd.balance()
    for v in g.data.vertices:
        d = kd.find(v.co.normalized())[2]; t = min(1, d/.092); v.co = v.co*(1-.03*(1-t*t)**.8 if t < 1 else 1)
    g.data.shade_smooth(); g.data.materials.append(mat((.62, .63, .65), .2)); g.scale = (.5,)*3; g.location = (0, 0, .88)
    bpy.ops.mesh.primitive_cone_add(radius1=.05, radius2=.2, depth=.42, vertices=64, location=(0, 0, .21)); t = bpy.context.object; t.data.shade_smooth(); t.data.materials.append(mat(cobalt, .35))
    blue = mat(cobalt, .25); arc = []
    for i in range(49):
        a = math.radians(-215+i*250/48); r = 1.75+.16*math.sin(i/48*P*2); arc.append((r*math.cos(a), 1.0-.35*i/48, 2.2+r*math.sin(a)))
    tube(arc, .022, blue)
    for i in range(8):
        p = arc[round(i*48/7)]; ball(.125 if i != 5 else .19, p, blue if i != 5 else mat(lin('0b0d14'), .2), 48)
    area((-3.5, -3.5, 6), (0, 0, 1), 1.0, 300); area((5, -2, 3), (0, 0, 1), 3, 50)
    wide = ((.6, -9, 2.3), (0, 0, 1.85), 46, .23); tall = ((.6, -9.6, 2.3), (0, 0, 1.75), 58, 0)
elif scene == 'dawnrank':   # the app, lit by its own screen, on wet black
    world((.4, .5, 1), .015); sweep((.012, .013, .018), .16)
    phone('dawnrank', (0, 0, 1.06), (84, 0, -16), 1.5)
    phone('dawnrank2', (1.12, .75, 1.06), (84, 0, 14), 1.0)
    
    for l in (area((-3, 1.5, 4), (0, 0, 1), .8, 260, (.45, .65, 1)), area((3.4, 2.2, 3), (0, 0, 1), .6, 300, (.35, .5, 1))): l.visible_glossy = False
    area((0, -5, 5), (0, 0, 1), 3, 40).visible_glossy = False
    wide = ((-.5, -7, 1.5), (.45, 0, 1.0), 56, -.23); tall = ((-.5, -7.4, 1.5), (.5, 0, .98), 74, 0)
elif scene == 'cyd':   # sign-up beside the kit it pays for
    world((1, 1, 1), .5); sweep(lin('9cc4ff'), .7)
    phone('cyd', (-.95, .25, 1.06), (82, 0, 16), .75)
    # a football: a truncated icosahedron blown up into a sphere, seams pressed in
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1); bmesh.ops.bevel(bm, geom=bm.verts[:], offset=33.333, offset_type='PERCENT', affect='VERTICES', segments=1)
    assert sorted(len(f.verts) for f in bm.faces) == [5]*12+[6]*20
    faces = [[v.co.normalized() for v in f.verts] for f in bm.faces]
    root = link(bpy.data.objects.new('f', None)); wh, nv = mat((.62, .63, .65), .3), mat(lin('0c1a4a'), .3)
    for f in faces:
        n = len(f); c = sum(f, Vector())/n; bm2 = bmesh.new(); vs = [bm2.verts.new(p) for p in f]; bm2.faces.new(vs)
        bmesh.ops.poke(bm2, faces=bm2.faces[:])
        bmesh.ops.subdivide_edges(bm2, edges=bm2.edges[:], cuts=14, use_grid_fill=True)
        cn = c.normalized()
        for v in bm2.verts:
            w = v.co.copy(); d = min(((f[i]-w).cross(f[(i+1) % n]-f[i])).length/(f[(i+1) % n]-f[i]).length for i in range(n))
            t = min(1, d/.05); v.co = w.normalized()*(.965+.035*math.sqrt(1-(1-t)**2))
        me = bpy.data.meshes.new('p'); bm2.to_mesh(me); bm2.free(); me.shade_smooth(); me.materials.append(nv if n == 5 else wh); o = link(bpy.data.objects.new('p', me)); o.parent = root
    root.scale = (.62,)*3; root.location = (.55, -.35, .62); root.rotation_euler = (.5, .35, .2)
    orange = mat(lin('ff6a13'), .4)
    for x, y, s in ((1.75, .5, 1), (2.35, -.35, 1)):
        bpy.ops.mesh.primitive_cone_add(radius1=.27, radius2=.055, depth=.85, vertices=96, location=(x, y, .47)); o = bpy.context.object; o.data.shade_smooth(); o.data.materials.append(orange); k = o.modifiers.new('b', 'BEVEL'); k.width = .015; k.segments = 3; k.limit_method = 'ANGLE'; o.modifiers.new('n', 'WEIGHTED_NORMAL')
        box((.72, .72, .06), (x, y, .03), orange, .025)
    area((-3, -4, 6), (0, 0, .6), 1.2, 380); area((5, -1, 3), (0, 0, .6), 3, 60)
    wide = ((.4, -8.4, 2.1), (.45, 0, 1.0), 40, .19); tall = ((-.1, -8.8, 2.1), (-.2, 0, .98), 74, 0)
for n, (loc, tgt, lens, sh), (w, h) in (('wide', wide, (2000, 1250)), ('tall', tall, (1000, 1900))):
    cam(loc, tgt, lens); S.camera.data.shift_x = sh
    if n == 'tall': S.camera.data.sensor_fit = 'HORIZONTAL'; S.camera.data.lens = lens*.92
    S.render.resolution_x, S.render.resolution_y = w, h
    S.render.filepath = f'{out}/{scene}-{n}.png'; bpy.ops.render.render(write_still=True)
