import bpy,sys,math,os
from mathutils import Vector
a=sys.argv; views=a[1].split(','); res=int(a[2]); spp=int(a[3]); bpy.ops.wm.open_mainfile(filepath=os.path.abspath('out/%s/char.blend'%a[4].replace('duo','talos')))
GH={'':1}
if a[4]=='duo':
    os.makedirs('out/duo',exist_ok=True); bpy.data.objects['B_hip'].location=(.56,.10,.10); bpy.data.objects['B_hip'].scale=(1.10,)*3; bpy.data.objects['B_hip'].rotation_euler=(0,0,-.16); old=set(bpy.data.objects)
    for o in old: o['t']=1
    with bpy.data.libraries.load(os.path.abspath('out/ss/char.blend')) as (s_,d_): d_.objects=s_.objects
    for o in d_.objects: bpy.context.collection.objects.link(o)
    SSB={o.name.split('.')[0]:o for o in d_.objects if o.type=='EMPTY'}; SSB['B_hip'].location=(-.62,-.25,0); SSB['B_hip'].rotation_euler=(0,0,.22)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.view_settings.view_transform='Khronos PBR Neutral'; sc.view_settings.exposure=.15
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.018,.024,.040,1); NT=w.node_tree; bg=NT.nodes['Background']; b2=NT.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value=(.0025,.0035,.007,1); lp=NT.nodes.new('ShaderNodeLightPath'); mxs=NT.nodes.new('ShaderNodeMixShader'); NT.links.new(lp.outputs[0],mxs.inputs[0]); NT.links.new(bg.outputs[0],mxs.inputs[1]); NT.links.new(b2.outputs[0],mxs.inputs[2]); NT.links.new(mxs.outputs[0],NT.nodes['World Output'].inputs[0])
def area(p,t,s,e,c,sy=None):
    l=bpy.data.lights.new('a','AREA'); l.size=s; l.energy=e; l.color=c
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
area((-2.6,-3.0,2.6),(0,0,.1),1.2,190,(1,.95,.88),2.6); area((3.2,-2.0,1.4),(0,0,0),.7,90,(.70,.84,1),3); area((2.4,2.8,2.4),(0,0,.3),1.0,260,(.45,.70,1),2.4); area((-2.6,2.6,1.6),(0,0,.2),.8,200,(1,.72,.45),2.4); area((0,-1.2,4),(0,0,0),2.2,90,(1,1,1)); area((0,-4,-.6),(0,0,-.2),3,30,(.6,.75,1),.6)
[setattr(o,'visible_glossy',True) for o in []]; me=bpy.data.meshes.new('f'); me.from_pydata([(-30,-30,-1.085),(30,-30,-1.085),(30,30,-1.085),(-30,30,-1.085)],[],[(0,1,2,3)]); f=bpy.data.objects.new('f',me); sc.collection.objects.link(f); m=bpy.data.materials.new('f'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.012,.015,.022,1); b.inputs['Roughness'].default_value=.5; me.materials.append(m)
V=dict(front=((0,-5.2,.15),(0,0,.0),68,(4,5)),hero=((-2.1,-4.4,-.25),(0,0,.08),62,(4,5)),back=((1.6,4.9,.7),(0,0,.05),62,(4,5)),head=((-.52,-1.25,.80),(0,0,.82),55,(1,1)),chest=((-.6,-1.7,.45),(0,0,.42),50,(1,1)),side=((-5.2,0,.1),(0,0,0),68,(4,5)),legs=((-1.0,-2.6,-.45),(0,0,-.6),50,(1,1)),arm=((1.5,-1.6,.3),(.3,0,.25),55,(1,1)))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; exec(open('pose.py').read()) if os.path.exists('pose.py') else None
if a[4]=='duo': 
    J=lambda n: SSB['B_'+n]
    exec(open('pose.py').read().replace('J=lambda','_J=lambda'))
V['duo']=((-.25,-6.4,-.35),(-.02,0,.18),66,(1,1)); V['duohead']=((-.35,-3.6,.62),(-.05,0,.72),56,(16,10))
for v in views:
    p,t,l,(x,y)=V[v]; co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); cam.lens=l; sc.render.resolution_x=int(res*x/max(x,y)); sc.render.resolution_y=int(res*y/max(x,y)); sc.render.filepath=os.path.abspath(f'out/{a[4]}/{v}.png'); bpy.ops.render.render(write_still=True)
