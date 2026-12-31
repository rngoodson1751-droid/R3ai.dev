import bpy, bmesh, math, numpy as np
from mathutils import Matrix, Vector, Euler
PI=math.pi; TAU=2*PI
def catmull(rows,ys):
    R=np.array(rows,float); y=R[:,0]; i=np.clip(np.searchsorted(y,ys,side='right')-1,0,len(y)-2); a=np.maximum(i-1,0); d=np.minimum(i+2,len(y)-1); b=i; c=i+1
    t=((ys-y[b])/(y[c]-y[b]))[:,None]; h=(y[c]-y[b])[:,None]; m0=(R[c]-R[a])/np.maximum((y[c]-y[a])[:,None],1e-6)*h; m1=(R[d]-R[b])/np.maximum((y[d]-y[b])[:,None],1e-6)*h
    return (2*t**3-3*t**2+1)*R[b]+(t**3-2*t**2+t)*m0+(3*t**2-2*t**3)*R[c]+(t**3-t**2)*m1
def fix(r): r=list(r); return [r[0],r[1],r[2],r[3] if len(r)>3 else r[2],r[4] if len(r)>4 else 2.28,r[5] if len(r)>5 else 0]
def ring(row,th):
    _,w,f,b,n,oz=row; s,c=np.sin(th),np.cos(th); e=2/n; return np.stack([np.sign(s)*np.abs(s)**e*w,np.sign(c)*np.abs(c)**e*np.where(c>0,f,b)+oz],-1)
class Surf:
    """a smooth body shape, addressed by angle (0 front, pi/2 wearer's left) and height, with even spacing round the girth"""
    def __init__(s,rows,res=.0026,yr=None):
        s.rows=[fix(r) for r in rows]; y0,y1=yr or (s.rows[0][0],s.rows[-1][0]); per=max(TAU*max(r[1],r[2],r[3])*1.02 for r in s.rows); s.na=int(per/res); s.ny=max(8,int((y1-y0)/res*1.15)); s.ys=np.linspace(y0,y1,s.ny); s.ph=np.linspace(-PI,PI,s.na,endpoint=False); s.P,s.per=s.rowsat(s.ys,s.ph)
        P=s.P; dy=np.gradient(P,axis=0); da=(np.roll(P,-1,1)-np.roll(P,1,1)); n=np.cross(dy,da); l=np.linalg.norm(n,axis=-1,keepdims=True); s.N=n/np.maximum(l,1e-9)
        out=np.sum(s.N*(P-np.array([0,0,0])*1.0)*np.array([1,0,1]),-1).mean(); s.N*=1 if out>0 else -1
    def rowsat(s,ys,ph):
        R=catmull(s.rows,np.asarray(ys,float)); th=np.linspace(-PI,PI,1441); P=np.zeros((len(ys),len(ph),3)); per=np.zeros(len(ys))
        for i,r in enumerate(R):
            q=ring(r,th); d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]); per[i]=d[-1]; mid=d[720]; f=np.where(th<=0,(d-mid)/max(mid,1e-9)*PI,(d-mid)/max(d[-1]-mid,1e-9)*PI); t=np.interp(ph,f,th); xz=ring(r,t); P[i,:,0]=xz[:,0]; P[i,:,1]=ys[i]; P[i,:,2]=xz[:,1]
        return P,per
    def pt(s,a,y,h=0):
        j=int(round((a+PI)/TAU*s.na))%s.na; i=int(np.clip(np.searchsorted(s.ys,y),0,s.ny-1)); return Vector(s.P[i,j]+s.N[i,j]*h),Vector(s.N[i,j])
def sdpoly(X,Y,pts):
    d=np.full(X.shape,1e9); ins=np.zeros(X.shape,bool); n=len(pts)
    for i in range(n):
        ax,ay=pts[i]; bx,by=pts[(i+1)%n]; ex,ey=bx-ax,by-ay; wx,wy=X-ax,Y-ay; t=np.clip((wx*ex+wy*ey)/max(ex*ex+ey*ey,1e-12),0,1); d=np.minimum(d,np.hypot(wx-ex*t,wy-ey*t)); c=(ay>Y)!=(by>Y)
        with np.errstate(divide='ignore',invalid='ignore'): ins^=c&(X<(bx-ax)*(Y-ay)/(by-ay if by!=ay else 1e-12)+ax)
    return np.where(ins,d,-d)
def sym(right): return right+[(-a,y) for a,y in reversed(right) if abs(a)>1e-6]
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def skin(name,S,panels,base='under',baseh=0,rib=None,bolts=()):
    """panels: dict(p=polygon [(angle,height)], m=material, h=thickness, bev, line=inset groove, m2=inner colour, step=inner raise, both=mirror)"""
    X0,Y=np.meshgrid(S.ph,S.ys); H=np.full(X0.shape,float(baseh)); mats=[base]; Mi=np.zeros(X0.shape,int); top=np.full(X0.shape,-1e9)
    if rib: H+=rib(X0,Y)
    idx=lambda m: mats.index(m) if m in mats else (mats.append(m) or len(mats)-1)
    for q in panels:
        L=[q['p']]+([[(-a,y) for a,y in q['p']]] if q.get('both',1) else [])
        for pts in L:
            my=np.mean([y for _,y in pts]); k=np.interp(my,S.ys,S.per)/TAU; c=np.mean([a for a,_ in pts]); X=X0
            if max(abs(a) for a,_ in pts)>PI: X=np.where((X0-c)>PI,X0-TAU,np.where((X0-c)<-PI,X0+TAU,X0))
            lo=min(y for _,y in pts)-.02; hi=max(y for _,y in pts)+.02; r0,r1=np.searchsorted(S.ys,[lo,hi]); sl=slice(max(0,r0-1),min(S.ny,r1+1)); d=sdpoly(X[sl]*k,Y[sl],[(a*k,y) for a,y in pts]); bev=q.get('bev',.007); h=q.get('h',.014); z=q.get('z',0)
            e=np.clip(d/bev,0,1); prof=np.sin(e*PI/2)**.8; hh=z+h*prof
            if q.get('crown'): hh=hh+q['crown']*ss(0,q.get('cw',.05),d)
            for ln in ([q['line']] if isinstance(q.get('line'),(int,float)) else q.get('line',[])): hh=hh-.0032*np.exp(-((d-ln)/.0016)**2)
            if 'step' in q: hh=hh+q['step']*ss(q.get('in',.02),q.get('in',.02)+.005,d)
            w=(d>0)&(hh>H[sl] if not q.get('cut') else d>0); H[sl]=np.where(w,hh,H[sl]); m=np.full(d.shape,idx(q['m']))
            if 'm2' in q: m=np.where(d>q.get('in',.02)+.002,idx(q['m2']),m)
            Mi[sl]=np.where(w,m,Mi[sl])
    for b in bolts:
        a,y,r=b[:3]; mt=b[3] if len(b)>3 else None
        for s in ((1,-1) if a not in(0,PI) else (1,)):
            k=np.interp(y,S.ys,S.per)/TAU; d=np.hypot((X0-a*s)*k,Y-y); H-=.0035*np.exp(-((d-r*1.25)/.0014)**2)*(d<r*2); H+=.0022*ss(r,r*.72,d); hx=np.maximum(np.abs((X0-a*s)*k),np.abs(Y-y)); H-=.0035*ss(r*.42,r*.34,d)
            if mt: Mi[d<r]=idx(mt)
    V=S.P+S.N*H[...,None]; ny,na=X0.shape; I=np.arange(ny*na).reshape(ny,na); a=I[:-1]; b=np.roll(I,-1,1)[:-1]; c=np.roll(I,-1,1)[1:]; d=I[1:]; F=np.stack([a,b,c,d],-1).reshape(-1,4); fm=np.maximum.reduce([Mi[:-1],np.roll(Mi,-1,1)[:-1],np.roll(Mi,-1,1)[1:],Mi[1:]]) if False else Mi[:-1]
    return mesh(name,V.reshape(-1,3),F,mats,fm.reshape(-1))
import collections
MAT={}
def mesh(name,V,F,mats,fm=None,smooth=True):
    V=np.asarray(V,float); W=np.stack([V[:,0],-V[:,2],V[:,1]],-1); me=bpy.data.meshes.new(name); F=np.asarray(F); me.vertices.add(len(W)); me.vertices.foreach_set('co',W.ravel()); n=F.shape[1]; me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,n)); me.polygons.foreach_set('loop_total',np.full(len(F),n))
    for m in mats: me.materials.append(MAT[m])
    if fm is not None: me.polygons.foreach_set('material_index',np.asarray(fm,dtype=np.int32))
    me.polygons.foreach_set('use_smooth',np.full(len(F),smooth)); me.update(calc_edges=True); me.validate()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def yup(o): # after building in y-up numbers with bmesh helpers
    return o
def bm_obj(name,bm,mat,bev=0,seg=3,sub=0,angle=30):
    me=bpy.data.meshes.new(name); 
    for v in bm.verts: v.co=Vector((v.co.x,-v.co.z,v.co.y))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(MAT[mat]); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(angle); m.harden_normals=True
    if sub: m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=sub
    me.polygons.foreach_set('use_smooth',np.full(len(me.polygons),True)); return o
def prism(name,pts,depth,mat,bev=.006,axis='z',at=(0,0,0),rot=(0,0,0),taper=1,bulge=0,seg=3):
    """flat outline [(x,y)] pushed out along z, front face scaled by taper"""
    bm=bmesh.new(); cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts); A=[bm.verts.new((x,y,-depth/2)) for x,y in pts]; B=[bm.verts.new((cx+(x-cx)*taper,cy+(y-cy)*taper,depth/2)) for x,y in pts]; n=len(pts); bm.faces.new(A)
    if bulge: c=bm.verts.new((cx,cy,depth/2+bulge)); [bm.faces.new((B[i],B[(i+1)%n],c)) for i in range(n)]
    else: bm.faces.new(B)
    for i in range(n): bm.faces.new((A[i],A[(i+1)%n],B[(i+1)%n],B[i]))
    M=Matrix.Translation(at)@Euler(rot,'XYZ').to_matrix().to_4x4(); bmesh.ops.transform(bm,matrix=M,verts=bm.verts); return bm_obj(name,bm,mat,bev,seg)
def ringpoly(name,pts,w,depth,mat,bev=.004,at=(0,0,0),rot=(0,0,0)):
    """a frame following an outline"""
    bm=bmesh.new(); n=len(pts); cx=sum(p[0] for p in pts)/n; cy=sum(p[1] for p in pts)/n; ins=[]
    for i in range(n):
        p0,p1,p2=Vector(pts[i-1]),Vector(pts[i]),Vector(pts[(i+1)%n]); e0=(p1-p0).normalized(); e1=(p2-p1).normalized(); n0=Vector((-e0.y,e0.x)); n1=Vector((-e1.y,e1.x)); m=(n0+n1).normalized(); 
        if m.dot(Vector((cx,cy))-p1)<0: m=-m
        ins.append(p1+m*(w/max(.3,abs(m.dot(n0)))))
    R=[[bm.verts.new((p[0],p[1],z)) for p in L] for L,z in((pts,-depth/2),(pts,depth*.25),([(Vector(a)*.72+b*.28) for a,b in zip(pts,ins)],depth/2),([(Vector(a)*.3+b*.7) for a,b in zip(pts,ins)],depth/2),(ins,depth*.1),(ins,-depth/2))]
    for k in range(6):
        for i in range(n): bm.faces.new((R[k][i],R[k][(i+1)%n],R[(k+1)%6][(i+1)%n],R[(k+1)%6][i]))
    M=Matrix.Translation(at)@Euler(rot,'XYZ').to_matrix().to_4x4(); bmesh.ops.transform(bm,matrix=M,verts=bm.verts); return bm_obj(name,bm,mat,bev,2,angle=20)
def lathe(name,prof,mat,n=64,at=(0,0,0),rot=(0,0,0),scale=(1,1,1),bev=0):
    P=np.array(prof,float); t=np.linspace(0,TAU,n,endpoint=False); V=np.stack([np.outer(P[:,0],np.cos(t)),np.repeat(P[:,1][:,None],n,1),np.outer(P[:,0],np.sin(t))],-1).reshape(-1,3); I=np.arange(len(P)*n).reshape(len(P),n); F=np.stack([I[:-1],np.roll(I,-1,1)[:-1],np.roll(I,-1,1)[1:],I[1:]],-1).reshape(-1,4)
    M=np.array(Matrix.Translation(at)@Euler(rot,'XYZ').to_matrix().to_4x4()@Matrix.Diagonal((*scale,1))); V=(V@M[:3,:3].T)+M[:3,3]; o=mesh(name,V,F,[mat]); m=o.modifiers.new('e','EDGE_SPLIT'); m.split_angle=math.radians(38); return o
def cbox(name,w,h,d,mat,r=.35,at=(0,0,0),rot=(0,0,0),taper=1):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: k=taper if v.co.y<0 else 1; v.co=Vector((v.co.x*w*k,v.co.y*h,v.co.z*d*k))
    M=Matrix.Translation(at)@Euler(rot,'XYZ').to_matrix().to_4x4(); bmesh.ops.transform(bm,matrix=M,verts=bm.verts); return bm_obj(name,bm,mat,min(w,h,d)*r,4)
