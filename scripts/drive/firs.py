import bpy,sys,mathutils
S=sys.argv[sys.argv.index('--')+1]
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
for d in p.devices: d.use=True
for n,keep in(('fir_tree_01',['a','b']),('fir_sapling_medium',['a','b'])):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{S}/assets/fir/{n}/{n}.gltf')
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='GPU'; sc.cycles.samples=96; sc.cycles.use_denoising=False; sc.cycles.transparent_max_bounces=32
    sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.resolution_x=512; sc.render.resolution_y=1024
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt=m.node_tree; b=next((x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if not b: continue
        geo=nt.nodes.new('ShaderNodeNewGeometry'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['True Normal'],sep.inputs[0])
        noi=nt.nodes.new('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value=1.6; nt.links.new(geo.outputs['Position'],noi.inputs['Vector'])
        ab=nt.nodes.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; nt.links.new(sep.outputs[2],ab.inputs[0])
        ad=nt.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY'; nt.links.new(ab.outputs[0],ad.inputs[0]); nt.links.new(noi.outputs[0],ad.inputs[1])
        r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.34; r.inputs[2].default_value=.52; nt.links.new(ad.outputs[0],r.inputs[0])
        mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(r.outputs[0],mx.inputs[0]); mx.inputs[7].default_value=(.8,.86,.95,1)
        bc=b.inputs['Base Color']
        if bc.is_linked: nt.links.new(bc.links[0].from_socket,mx.inputs[6])
        else: mx.inputs[6].default_value=bc.default_value
        nt.links.new(mx.outputs[2],bc)
    for k in keep:
        for o in sc.objects:
            if o.type=='MESH': o.hide_render=f'_{k}_LOD0' not in o.name
        o=next(o for o in sc.objects if f'_{k}_LOD0' in o.name)
        P=[o.matrix_world@mathutils.Vector(c) for c in o.bound_box]; lo=[min(q[i] for q in P) for i in range(3)]; hi=[max(q[i] for q in P) for i in range(3)]
        cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; h=(hi[2])*1.02; cam.ortho_scale=h; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
        co.location=((lo[0]+hi[0])/2,-60,h/2); co.rotation_euler=(1.5708,0,0); cam.clip_end=200
        sc.render.filepath=f'{S}/out/fir_{n[4]}{k}.png'; bpy.ops.render.render(write_still=True); print('R',sc.render.filepath,h)
