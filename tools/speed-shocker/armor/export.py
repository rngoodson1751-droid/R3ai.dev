# writes the game's own small format: JSON header + quantised buffers, gzipped
DST=os.environ['DST']; NAME={'talos':'talos','ss':'ss2' if CH=='ss' and MK2 else 'ss1'}[CH]; os.makedirs(DST,exist_ok=True)
bpy.context.view_layer.update(); groups={}
for o in bpy.data.objects:
    if o.type!='MESH': continue
    bn=o.parent.name[2:]; kind='core' if o.name.split('.')[0] in ('bolt','dotg') else 'suit'
    me=o.data; me.calc_loop_triangles(); nl=len(me.loops); vi=np.empty(nl,int); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nr=np.empty(nl*3); me.corner_normals.foreach_get('vector',nr); nr=nr.reshape(-1,3); uv=np.empty(nl*2); me.uv_layers['uv'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); t=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',t)
    Y=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],-1); groups.setdefault((bn,kind),[]).append((Y(co[vi]),Y(nr),uv,t))
REST=dict(hip=(0,0,0),chest=(0,.1,0),head=(0,.70,0),shoulder=(SW,.518,0),upper=(SW,.518,0),fore=(SW,.223,0),hand=(SW,-.04,0),thigh=(.105,-.075,0),shin=(.105,-.525,0),foot=(.105,-.98,0),vane=(0,.4,-.2))
buf=b''; H=dict(parts=[]); tris=0
def put_(a):
    global buf
    while len(buf)%4: buf+=b'\0'
    o=len(buf); buf+=a.tobytes(); return o
for (bn,kind),L in sorted(groups.items()):
    n0=0; P=[];N_=[];U=[];T=[]
    for p,n,u,t in L: P.append(p);N_.append(n);U.append(u);T.append(t+n0); n0+=len(p)
    P=np.concatenate(P);N_=np.concatenate(N_);U=np.concatenate(U);T=np.concatenate(T); lo=P.min(0); sc=float((P.max(0)-lo).max()); q=np.round((P-lo)/sc*65535).astype(np.uint16); qn=np.round(np.clip(N_,-1,1)*127).astype(np.int8); qu=np.round(np.clip(U,0,1)*65535).astype(np.uint16)
    rows=np.concatenate([q.astype(int),qn.astype(int),qu.astype(int)],1); un,ix,inv=np.unique(rows,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); T=inv[T].reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    # order vertices by first use so the file compresses well
    f=T.reshape(-1); uq,fi=np.unique(f,return_index=True); order=uq[np.argsort(fi)]; rm=np.empty(len(un),int); rm[order]=np.arange(len(order)); T=rm[T]; ix=ix[order]; nv=len(ix); q=q[ix]; qn=qn[ix]; qu=qu[ix]
    side=-1 if bn.endswith('R') else 1; r=REST[bn.rstrip('LR')]; w=P[ix]+np.array(r)*(side,1,1); d=np.linalg.norm((w-np.array([0,.49,.1]))*(.8,1,1),axis=1)/1.62; od=np.round(np.clip(d,0,1)*255).astype(np.uint8)
    q4=np.zeros((nv,4),np.uint16); q4[:,:3]=q; n4=np.zeros((nv,4),np.int8); n4[:,:3]=qn; idx=T.reshape(-1).astype(np.uint16 if nv<65536 else np.uint32); tris+=len(T)
    H['parts'].append(dict(b=bn,k=kind,n=nv,i=len(idx),w=2 if nv<65536 else 4,lo=[round(float(x),5) for x in lo],s=round(sc,6),p=put_(q4),nr=put_(n4),uv=put_(qu),o=put_(od),ix=put_(idx)))
h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%4); raw=len(h).to_bytes(4,'little')+h+buf; q_='hq' if GAME==1 else 'lq'
open(f'{DST}/{NAME}-{q_}.bin','wb').write(gzip.compress(raw,9,mtime=0)); print(NAME,q_,'tris',tris,'raw',len(raw),'gz',os.path.getsize(f'{DST}/{NAME}-{q_}.bin'))
if GAME==1:
    n=N.copy(); n[...,2]=E.max(-1)>.02; n[...,2]=np.clip(np.max(E,-1)/np.maximum(np.max(C,-1),1e-4),0,1)
    for sz,q_ in (((4096,'hq'),) if os.environ.get('BIG') else ((2048,'hq'),(1024,'lq'))):
        for nm,a,ql in (('c',srgb(C),86),('n',n,90),('o',O,80)):
            r=cv2.resize(a.astype(np.float32),(sz,Ht*sz//W),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{DST}/{NAME}-{nm}-{q_}.webp',(np.clip(r[...,::-1],0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,ql])
