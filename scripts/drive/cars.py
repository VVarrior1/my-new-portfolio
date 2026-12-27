import bpy,sys,math,mathutils,re
S=sys.argv[sys.argv.index('--')+1]
V=mathutils.Vector
# id, name, front axis in Blender, real length, drop, triangle budget
L=[('concept','hero',(0,-1),4.36,r'^Interior|Wiper|License|Engine|HoodInterior|HoodUnder|Underside|Axles',60000),
 ('6c48c94b','pickup',(-1,0),5.0,r'interior|INTERIOR|Dash|Seats|Steering|Engine|Hood_inner',99999),
 ('ca196284','crewcab',(-1,0),5.2,r'interior|engine|INTERIOR|seats|steer',99999),
 ('cbc508a5','boxtruck',(1,0),6.6,r'interior',99999),
 ('9e8f92a2','taxi',(-1,0),5.1,r'INTERIOR|Engine|Door_inner',99999),
 ('14fe03d7','bus',(1,0),11.5,r'Object_22$',30000),
 ('6f2f754c','suv',(0,-1),4.6,r'zzz',26000),
 ('d90c7f83','jeep',(0,-1),4.4,r'Steering|Suspension',32000)]
for i,name,front,length,drop,budget in L:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{S}/obj/glb/{i}.glb'); sc=bpy.context.scene
    ms=[o for o in sc.objects if o.type=='MESH']
    for o in list(ms):
        mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
        n=o.name+' '+(o.parent.name if o.parent else '')
        if re.search(drop,o.name): ms.remove(o); bpy.data.objects.remove(o)
    for o in sc.objects:
        o.select_set(o in ms)
    bpy.context.view_layer.objects.active=ms[0]
    for o in ms:
        if o.data.users>1: o.data=o.data.copy()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=name
    a=math.atan2(1,0)-math.atan2(front[1],front[0])
    o.data.transform(mathutils.Matrix.Rotation(a,4,'Z'))
    P=[v.co for v in o.data.vertices]; lo=V([min(p[k] for p in P) for k in range(3)]); hi=V([max(p[k] for p in P) for k in range(3)])
    s=length/(hi.y-lo.y); o.data.transform(mathutils.Matrix.Scale(s,4)@mathutils.Matrix.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
    for m in o.data.materials:
        if not m: continue
        b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not b: continue
        ln=m.name.lower()
        glass=('glass' in ln and 'light' not in ln)
        if glass or b.inputs['Alpha'].is_linked or b.inputs['Alpha'].default_value<.99:
            for l in list(b.inputs['Alpha'].links): m.node_tree.links.remove(l)
            b.inputs['Alpha'].default_value=1; m.surface_render_method='DITHERED'; m.blend_method='OPAQUE'
        if glass:
            m.name='glass'
            for k in('Base Color','Roughness','Metallic','Normal'):
                for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value=(.012,.015,.02,1); b.inputs['Roughness'].default_value=.06; b.inputs['Metallic'].default_value=.0
            b.inputs['Transmission Weight'].default_value=0
        for l in list(b.inputs['Normal'].links): m.node_tree.links.remove(l)
        if name=='hero' and ln.startswith('tireside'):
            for k in('Base Color','Roughness'):
                for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value=(.012,.012,.012,1)
    n=len(o.data.polygons)
    if n>budget:
        d=o.modifiers.new('d','DECIMATE'); d.ratio=budget/n; bpy.ops.object.modifier_apply(modifier='d')
    print('CAR',name,[round((hi-lo)[k]*s,2) for k in range(3)],n,len(o.data.polygons),[m.name for m in o.data.materials if m])
    bpy.ops.export_scene.gltf(filepath=f'{S}/out/{name}.glb',export_apply=True,export_materials='EXPORT',use_selection=False)
    # rear and front close views
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree
    e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(S+'/assets/sky1k.hdr'); nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0])
    cam=bpy.data.cameras.new('c'); cam.lens=50; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=24; sc.render.resolution_x=480; sc.render.resolution_y=330
    for k,d in enumerate([(-.12,-1,.22),(-.5,1,.25)]):
        v=V(d).normalized(); co.location=V((0,0,.8))+v*length*1.55; co.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{S}/out/{name}_{k}.png'; bpy.ops.render.render(write_still=True)
