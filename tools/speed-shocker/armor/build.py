import sys,time,json,os,gzip; sys.path.insert(0,'.')
import bpy, lib
CH=sys.argv[1] if len(sys.argv)>1 else 'talos'; GAME=int(os.environ.get('GAME','0')); STR=(1,2,4)[GAME]; DEC=(1,.42,.2)[GAME]
from lib import *
import os
exec(open('parts.py').read() if CH=='talos' else open('ss_parts.py').read()); OUT='out/'+CH; SW=.300 if CH=='talos' else .272
t0=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True)
sh=[f() for f in ALL]; W,Ht=pack(sh,4096); Ht=int(math.ceil(Ht/256)*256)+256; print('atlas',W,Ht,[ (s.name,s.shape,s.lo) for s in sh],round(time.time()-t0,1))
C=np.zeros((Ht,W,3),np.float32); O=np.zeros((Ht,W,3),np.float32); O[...,0]=1; O[...,1]=.5; N=np.zeros((Ht,W,3),np.float32)+(.5,.5,1); E=np.zeros((Ht,W,3),np.float32)
def put(x,y,ny,nx,A,ao,nm):
    e=2; sl=(slice(y-e,y+ny+e),slice(x-e,x+nx+e)); P=lambda a: np.pad(a,((e,e),(e,e))+((0,0),)*(a.ndim-2),'edge'); A=P(A); C[sl]=A[...,:3]*(1-A[...,5:6]*.0); O[sl]=np.stack([P(ao),A[...,4],A[...,3]],-1); N[sl]=P(nm)*(.5,-.5,.5)+.5; E[sl]=A[...,:3]*A[...,5:6]
UV={}
for s in sh: x,y=s.at; ny,nx=s.shape; put(x,y,ny,nx,s.A,s.ao,s.nm)
sw={}; 
for i,(k,v) in enumerate(PAL.items()): x=20+i*64; y=Ht-60; put(x,y,40,40,np.tile(np.array([*v[0],*v[1:]],np.float32),(40,40,1)),np.ones((40,40)),np.tile(np.array([0,0,1.]),(40,40,1))); sw[k]=((x+20)/W,1-(y+20)/Ht)
srgb=lambda a: np.where(a<.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
os.makedirs(OUT,exist_ok=True)
for n,a in (('color',srgb(C)),('orm',O),('normal',N),('emit',srgb(E))): cv2.imwrite(f'{OUT}/{n}.png',(np.clip(a[...,::-1],0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,2])
# material
m=bpy.data.materials.new('talos'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; img=lambda n,cs: (lambda t:(setattr(t,'image',bpy.data.images.load(os.path.abspath(f'{OUT}/{n}.png'))),setattr(t.image.colorspace_settings,'name',cs),t)[2])(nt.nodes.new('ShaderNodeTexImage'))
c=img('color','sRGB'); o=img('orm','Non-Color'); nn=img('normal','Non-Color'); e=img('emit','sRGB'); sp=nt.nodes.new('ShaderNodeSeparateColor'); nm=nt.nodes.new('ShaderNodeNormalMap'); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.8
L=nt.links.new; L(o.outputs[0],sp.inputs[0]); L(c.outputs[0],mx.inputs[6]); L(sp.outputs[0],mx.inputs[7]); L(mx.outputs[2],b.inputs['Base Color']); L(sp.outputs[1],b.inputs['Roughness']); L(sp.outputs[2],b.inputs['Metallic']); L(nn.outputs[0],nm.inputs['Color']); L(nm.outputs[0],b.inputs['Normal']); L(e.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.7; b.inputs['Coat Weight'].default_value=.30; b.inputs['Coat Roughness'].default_value=.16
for k in [*PAL,'x']: MAT[k]=m
def sheetobj(s,name,mirror=False,M=None):
    V=s.V.reshape(-1,3).copy(); VN=s.VN.reshape(-1,3).copy(); ly,lx=s.lo; ny,nx=s.shape; x,y=s.at
    if M is not None: M=np.array(M); V=V@M[:3,:3].T+M[:3,3]; VN=VN@np.linalg.inv(M[:3,:3]); VN/=np.linalg.norm(VN,axis=1,keepdims=True)
    if mirror: V[:,0]*=-1; VN[:,0]*=-1
    ri=np.round(np.linspace(0,ly-1,(ly-1)//STR+1)).astype(int); ci=np.round(np.linspace(0,lx-1,max(8,(lx-1)//STR)+1)).astype(int); V=V.reshape(ly,lx,3)[np.ix_(ri,ci)].reshape(-1,3); VN=VN.reshape(ly,lx,3)[np.ix_(ri,ci)].reshape(-1,3); fu=ci/(lx-1); fv=ri/(ly-1); ly,lx=len(ri),len(ci)
    I=np.arange(ly*lx).reshape(ly,lx); F=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4)
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,3]]-V[F[:,0]]).sum(0)
    q=F[len(F)//2]; g=np.cross(V[q[1]]-V[q[0]],V[q[3]]-V[q[0]])@VN[q[0]]
    if g<0: F=F[:,::-1]
    me=bpy.data.meshes.new(name); W3=np.stack([V[:,0],-V[:,2],V[:,1]],-1); me.from_pydata(W3.tolist(),[],F.tolist()); me.materials.append(m); u=(x+.5+fu*(nx-1))/W; v=1-(y+.5+fv*(ny-1))/Ht; uv=np.stack(np.meshgrid(u,v),-1).reshape(-1,2); l=me.uv_layers.new(name='uv'); l.data.foreach_set('uv',uv[F.ravel()].ravel().astype(np.float32)); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); nr=np.stack([VN[:,0],-VN[:,2],VN[:,1]],-1); me.normals_split_custom_set_from_vertices(nr.tolist()); me.update(); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); return ob
def swatch(o,k):
    if DEC<1 and o.name[:3] not in ('bol',): m_=o.modifiers.new('d','DECIMATE'); m_.ratio=DEC; bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); o.modifiers.clear(); o.data=me
    l=me.uv_layers.get('uv') or me.uv_layers.new(name='uv'); a=np.random.default_rng(1).random((len(l.data),2))*(0 if GAME else .0006)-(0 if GAME else .0003); l.data.foreach_set('uv',(np.array(sw[k])+a).ravel().astype(np.float32)); return o
S={s.name:s for s in sh}; J={}
def bone(n,p,x,y,z):
    e=bpy.data.objects.new('B_'+n,None); bpy.context.collection.objects.link(e); e.location=(x,-z,y); 
    if p: e.parent=J[p]
    J[n]=e
RIG=dict(hip=(None,0,0,0),chest=('hip',0,.1,0),neck=('chest',0,.57,-.004),head=('neck',0,.05 if CH=='talos' else .022,.010))
for s,k in (('L',1),('R',-1)): RIG.update({'shoulder'+s:('chest',k*SW,.418,-.004),'upper'+s:('shoulder'+s,0,0,0),'fore'+s:('shoulder'+s,0,-.295,0),'hand'+s:('fore'+s,0,-.262,0),'thigh'+s:('hip',k*.105,-.075,0),'shin'+s:('thigh'+s,0,-.45,0),'foot'+s:('shin'+s,0,-.455,0)})
for n,v in RIG.items(): bone(n,*v)
bone('vane',None,0,0,0)
for s_ in 'LR': J['hand'+s_].scale=(1.2,)*3; J['foot'+s_].scale=(1.12,1.06,1.04)
def att(o,b): o.parent=J[b]; return o
def add(b,o,k): return att(swatch(o,k),b)
exec(open('extras.py' if CH=='talos' else 'ss_extras.py').read())
for n in ('chest','hip','head'): att(sheetobj(S[n],n),n)
for s,mi in (('L',False),('R',True)):
    att(sheetobj(S['shoulder'],'pauldron'+s,mi),'shoulder'+s)
    for n in ('upper','fore','thigh','shin','foot'): att(sheetobj(S[n],n+s,mi),n+s)
extras()
bpy.context.view_layer.update(); print('tris',sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type=='MESH'),round(time.time()-t0,1))
json.dump({n:v for n,v in RIG.items()},open(OUT+'/rig.json','w'))
if GAME: exec(open('export.py').read())
else: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT+'/char.blend'))
