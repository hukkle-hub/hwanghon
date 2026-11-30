"""Render exported makePoser surfaces, without importing animation through another engine.
blender -b -P render_boss_surface.py -- manifest.json output-dir [--zoom 1] [--yaw 45] [--elev 30]
Clay geometry QA only; never evidence of game materials, AI or camera behavior.
"""
import argparse, array, json, math, os, sys
import bpy
from mathutils import Vector
ap=argparse.ArgumentParser(); ap.add_argument('manifest'); ap.add_argument('output'); ap.add_argument('--zoom',type=float,default=1); ap.add_argument('--yaw',type=float,default=45); ap.add_argument('--elev',type=float,default=30); ap.add_argument('--fixed-target',action='store_true',help='Keep a world-space reference when inspecting flight height')
ap.add_argument('--target',type=float,nargs=3,metavar=('X','Y','Z'),help='Explicit Three.js world-space target for a measured face/contact close-up')
ap.add_argument('--radius',type=float,help='Measured region radius instead of whole-body radius')
ap.add_argument('--frames',help='Comma-separated zero-based existing frame indices; no surface re-export needed')
ap.add_argument('--core-overlay',help='Actual owned core geometry/state sidecar; diagnostic state-color proxy, not original shader acceptance')
ap.add_argument('--follow-core',action='store_true',help='Target the measured core surface socket')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:]); data=json.load(open(args.manifest,encoding='utf8')); directory=os.path.dirname(os.path.abspath(args.manifest)); os.makedirs(args.output,exist_ok=True)
selected=set(map(int,args.frames.split(','))) if args.frames else set(range(len(data['frames'])))
if not selected or min(selected)<0 or max(selected)>=len(data['frames']): raise ValueError('Frame outside manifest')
if args.radius is not None and args.radius<=0: raise ValueError('Region radius must be positive')
def numbers(file,kind):
    result=array.array(kind)
    with open(os.path.join(directory,file),'rb') as src: result.frombytes(src.read())
    if sys.byteorder!='little': result.byteswap()
    return result
verts=numbers(data['frames'][0]['file'],'f'); ix=numbers(data['indexFile'],'I')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.render.engine='BLENDER_WORKBENCH'; scene.render.resolution_x=960; scene.render.resolution_y=720; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.film_transparent=False
scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'; scene.display.shading.show_shadows=True; scene.display.shading.show_cavity=True
scene.display.shading.background_type='WORLD'; scene.world=bpy.data.worlds.new('QA World'); scene.world.color=(.12,.15,.18)
mesh=bpy.data.meshes.new('Evaluated surface'); mesh.from_pydata(list(zip(*[iter(verts)]*3)),[],list(zip(*[iter(ix)]*3))); mesh.update()
body=bpy.data.objects.new('Actual evaluated boss surface',mesh); scene.collection.objects.link(body)
core_data=json.load(open(args.core_overlay,encoding='utf8')) if args.core_overlay else None
if args.follow_core and not core_data: raise ValueError('Core target requires core overlay')
if core_data:
    cm=bpy.data.meshes.new('Actual owned core geometry'); cm.from_pydata([(x,-z,y) for x,y,z in core_data['frames'][0]['positions']],[],list(zip(*[iter(core_data['indices'])]*3)));cm.update()
    core_object=bpy.data.objects.new('Actual nape core, diagnostic state colors',cm);scene.collection.objects.link(core_object);core_mat=bpy.data.materials.new('Diagnostic emission state proxy only');cm.materials.append(core_mat)
mat=bpy.data.materials.new('Diagnostic clay only'); mat.diffuse_color=(.65,.62,.57,1); body.data.materials.append(mat)
for p in mesh.polygons: p.use_smooth=True
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.003)); floor=bpy.context.object; fm=bpy.data.materials.new('Floor'); fm.diffuse_color=(.24,.29,.34,1); floor.data.materials.append(fm)
cam=bpy.data.objects.new('QA camera',bpy.data.cameras.new('QA camera')); scene.collection.objects.link(cam); scene.camera=cam; cam.data.lens=45
extent=Vector(data['bounds']['max'])-Vector(data['bounds']['min']); radius=args.radius if args.radius is not None else extent.length/2; distance=radius/math.sin(cam.data.angle_y/2)*1.1/args.zoom; yaw=math.radians(args.yaw); elev=math.radians(args.elev)
for i,frame in enumerate(data['frames']):
    if i not in selected: continue
    b=data['bounds'] if args.fixed_target else frame['bounds']
    target=Vector((args.target[0],-args.target[2],args.target[1])) if args.target else Vector(((b['min'][0]+b['max'][0])/2,-(b['min'][2]+b['max'][2])/2,(b['min'][1]+b['max'][1])/2))
    if core_data:
        state=core_data['frames'][i];cm.vertices.foreach_set('co',[v for x,y,z in state['positions'] for v in (x,-z,y)]);cm.update();core_mat.diffuse_color=tuple(min(1,c+e*state['emissiveIntensity']) for c,e in zip(state['color'],state['emissive']))+(1,)
        if args.follow_core:
            x,y,z=state['position'];target=Vector((x,-z,y))
    cam.location=target+Vector((math.sin(yaw)*distance,-math.cos(yaw)*distance,math.tan(elev)*distance)); cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    mesh.vertices.foreach_set('co',numbers(frame['file'],'f')); mesh.update(); bpy.context.view_layer.update()
    out=os.path.join(os.path.abspath(args.output),f'pose-{i:03d}.png')
    if os.path.exists(out): raise RuntimeError('Refusing to repeat existing rendered frame: '+out)
    scene.render.filepath=out; bpy.ops.render.render(write_still=True); print('[surface-frame]',i,frame['time'],out,flush=True)
with open(os.path.join(args.output,'render-info.json'),'w',encoding='utf8') as dst: json.dump({'manifest':os.path.abspath(args.manifest),'sourceSha256':data['sha256'],'clip':data['clip'],'frames':len(selected),'frameIndices':sorted(selected),'zoom':args.zoom,'yaw':args.yaw,'elev':args.elev,'fixedTarget':args.fixed_target,'targetThree':args.target,'radius':args.radius,'coreOverlay':os.path.abspath(args.core_overlay) if args.core_overlay else None,'followCore':args.follow_core,'coreStateColorProxy':bool(core_data),'scope':data['method'],'approved':False},dst,indent=2)
