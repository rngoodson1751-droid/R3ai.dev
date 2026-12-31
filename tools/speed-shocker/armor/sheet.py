import numpy as np, cv2, math
from lib import catmull,fix,ring,sdpoly,ss,PI,TAU
from scipy.ndimage import gaussian_filter
PPM=1500; FL=.62
#            colour(linear)          metal rough emissive
PAL=dict(under=((.012,.014,.020),.55,.46,0), navy=((.010,.036,.165),.90,.33,0), navy2=((.007,.014,.045),.88,.38,0), silver=((.50,.55,.62),.95,.33,0), steel=((.15,.175,.215),.95,.38,0), gold=((.80,.42,.11),1.,.27,0), cyan=((.15,.85,1.),0.,.4,1), red=((.50,.006,.010),.80,.30,0), blue=((.004,.060,.56),.80,.30,0), green=((.004,.225,.028),.80,.31,0), green2=((.003,.09,.014),.80,.36,0), yellow=((.93,.53,.006),.50,.30,0), grey=((.155,.165,.185),.93,.37,0), grey2=((.060,.066,.076),.92,.40,0), black=((.012,.013,.016),.7,.30,0), core=((1.,.60,.06),0.,.4,1), eye=((.35,.85,1.),0.,.4,1))
def smooth(pts,n=3):
    P=[(p[0],p[1],len(p)>2) for p in pts]
    for _ in range(n):
        Q=[]
        for i,p in enumerate(P):
            a=P[i-1]; b=P[(i+1)%len(P)]
            if p[2]: Q.append(p)
            else: Q+= [((p[0]*3+a[0])/4,(p[1]*3+a[1])/4,False),((p[0]*3+b[0])/4,(p[1]*3+b[1])/4,False)]
        P=Q
    return [(x,y) for x,y,_ in P]
def hexd(x,y,s):
    """distance to the nearest cell wall of a hexagon lattice with cell size s"""
    r3=math.sqrt(3); x=x/s; y=y/s
    ax=(x+.5)%1-.5; ay=(y+r3/2)%r3-r3/2; bx=x%1-.5; by=y%r3-r3/2
    m=(ax*ax+ay*ay)<(bx*bx+by*by); gx=np.abs(np.where(m,ax,bx)); gy=np.abs(np.where(m,ay,by))
    return (.5-np.maximum(gx,gx*.5+gy*r3/2))*s
class Sheet:
    def __init__(s,name,rows,panels=(),bump=None,base='under',step=9,M=None,seed=0,flat=False,warp=None):
        s.name=name; s.M=M; R=np.array([fix(r) for r in rows],float); y=np.linspace(R[0,0],R[-1,0],4000); C=catmull(R,y); C[:,1:4]=np.maximum(C[:,1:4],1e-4); rad=(C[:,1]+(C[:,2]+C[:,3])/2)/2; L=np.concatenate([[0],np.cumsum(np.hypot(np.diff(y),np.diff(rad)))])
        ny=int(L[-1]*PPM/step)*step+1; t=np.linspace(0,L[-1],ny); ys=np.interp(t,L,y); C=np.stack([np.interp(ys,y,C[:,i]) for i in range(6)],-1); s.t=t; s.ys=ys
        th=np.linspace(-PI,PI,1441); per=np.zeros(ny); per0=max(TAU*(c[1]+(c[2]+c[3])/2)/2 for c in C[::20]); nx=int(per0*PPM/step/2)*step*2+1; ph=np.linspace(-PI,PI,nx); P=np.zeros((ny,nx,3),np.float32)
        for i,r in enumerate(C):
            q=ring(r,th); d=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(q,axis=0).T))]); per[i]=d[-1]; mid=d[720]; f=np.where(th<=0,(d-mid)/mid*PI,(d-mid)/(d[-1]-mid)*PI); a=np.interp(ph,f,th); xz=ring(r,a); P[i,:,0]=xz[:,0]; P[i,:,1]=ys[i]; P[i,:,2]=xz[:,1]
        s.ph=ph; s.per=per; X=np.broadcast_to(ph,(ny,nx)); T=np.broadcast_to(t[:,None],(ny,nx)); Y=np.broadcast_to(ys[:,None],(ny,nx)); k=(per/TAU)[:,None]
        N=s.nrm(P); 
        if bump is not None: P=P+N*bump(X,Y).astype(np.float32)[...,None]; N=s.nrm(P)
        H=np.zeros((ny,nx),np.float32); chan=lambda m: np.array([*PAL[m][0],*PAL[m][1:]],np.float32); A=np.empty((ny,nx,6),np.float32); A[:]=chan(base); E=np.full((ny,nx),1e3,np.float32); U=np.ones((ny,nx),np.float32)
        for q in panels:
            base_p=smooth(q['p'],q.get('sm',3)); sets=[base_p]+([[(-a,v) for a,v in base_p]] if q.get('both',1) else [])
            for pts in sets:
                tt=np.interp([v for _,v in pts],ys,t); aa=np.array([a for a,_ in pts]); kk=np.interp(tt.mean(),t,per)/TAU
                for sh in ((0,TAU,-TAU) if np.abs(aa).max()>PI else (0,)):
                    lo,hi=np.searchsorted(t,[tt.min()-.012,tt.max()+.012]); c0,c1=np.searchsorted(ph,[aa.min()+sh-.012/kk,aa.max()+sh+.012/kk]); 
                    if c1<=c0 or hi<=lo: continue
                    sl=(slice(lo,hi),slice(c0,c1)); d=sdpoly((X[sl]-sh)*kk,T[sl],list(zip(aa*kk,tt))).astype(np.float32); al=np.clip(d*PPM+.5,0,1); bev=q.get('bev',.0055)*.5; h=q.get('h',.007)*FL; e=np.clip(d/bev,0,1); hh=q.get('z',0)*FL+h*np.sin(e*PI/2)**.8
                    if q.get('crown'): hh=hh+q['crown']*.5*ss(0,q.get('cw',.05),d)
                    col=np.empty((*d.shape,6),np.float32); col[:]=chan(q['m'])
                    if 'm2' in q: w=np.clip((d-q.get('in',.014))*PPM+.5,0,1)[...,None]; col=col*(1-w)+chan(q['m2'])*w; hh=hh-q.get('dip',.0025)*ss(q.get('in',.014)-.0015,q.get('in',.014)+.0015,d)
                    for ln in q.get('line',()): g=np.exp(-((d-ln)/.0011)**2); hh=hh-.0022*g; col[...,:3]*=(1-.75*g)[...,None]
                    if 'slat' in q: # sliding lames: fine overlapping seams
                        sp,sk,cx=q['slat']; f=((T[sl]+sk*np.abs(X[sl]-sh-(cx if aa.mean()>=0 or not q.get('both',1) else -cx))*kk)/sp)%1; g=np.exp(-(np.minimum(f,1-f)*sp/.0010)**2)*ss(.004,.007,d); hh=hh-.0020*g-.0016*(1-f)*ss(.004,.012,d); col[...,:3]*=(1-.78*g)[...,None]
                    H[sl]=H[sl]*(1-al)+hh*al; A[sl]=A[sl]*(1-al[...,None])+col*al[...,None]; E[sl]=np.where(d>0,np.minimum(d,1),np.minimum(E[sl],-d+0)); U[sl]*=(1-al)
        # nano-lattice: fine hexagons over the undersuit, and fading in along every plate edge, where the plates "grow" from
        hx=hexd(X*k,T,.0075); wall=(1-ss(.0003,.0010,hx))*(1 if base=='under' else 0); H-=wall*.0009*U; A[...,:3]*=(1-.55*wall*U)[...,None]; A[...,4]+=wall*.2*U
        hx2=hexd(X*k,T,.0052); w2=(1-ss(.0002,.0008,hx2))*(1-ss(.003,.014,E))*ss(.001,.003,E)*(1-U)*(1-A[...,5]); A[...,:3]*=(1-.22*w2)[...,None]
        rng=np.random.default_rng(seed); ns=lambda sg,q: (lambda n: cv2.resize((n/n.std()).astype(np.float32),(nx,ny),interpolation=cv2.INTER_CUBIC))(gaussian_filter(rng.standard_normal((ny//q+2,nx//q+2)),sg))
        big=ns(9,4); med=ns(2.2,2); fin=ns(.7,1); paint=(1-U)*(1-A[...,5])
        A[...,4]=np.clip(A[...,4]+big*.012+med*.012+fin*.010,.06,1); A[...,:3]*=(1+big*.018+med*.016)[...,None]
        chip=np.clip(ss(.0,.0006,E)*(1-ss(.0006,.0030,E))*ss(.15,1.3,med+big*.6),0,1)*paint*.75
        scr=np.zeros((ny,nx),np.float32)
        for _ in range(int(nx*ny/26000)):
            x0,y0=rng.integers(0,nx),rng.integers(0,ny); an=rng.normal(.9,.5); ln=rng.exponential(38)+8; cv2.line(scr,(int(x0),int(y0)),(int(x0+math.cos(an)*ln),int(y0+math.sin(an)*ln)),float(rng.random()**2*.8),1,cv2.LINE_AA)
        wear=np.clip(chip+scr*paint*.40,0,1)[...,None]; A[...,:3]=A[...,:3]*(1-wear)+np.array([.46,.48,.50],np.float32)*wear; A[...,3]=A[...,3]*(1-wear[...,0])+.95*wear[...,0]; A[...,4]=A[...,4]*(1-wear[...,0]*.4)+.34*wear[...,0]*.4; H-=scr*paint*.00018
        gr=(1-ss(.0,.0012,E))*.55+.0; A[...,:3]*=(1-gr*(1-A[...,5]))[...,None]
        cav=np.clip((gaussian_filter(H,9)-H)/.0035,0,1); ao=1-.75*cav; ao*=1-.35*np.clip((gaussian_filter(H,28)-H)/.006,0,1)
        s.A=A; s.ao=ao; s.H=H; hiP=P+N*H[...,None]; hiN=s.nrm(hiP)
        iy=np.arange(0,ny,step); ix=np.arange(0,nx,step); low=P+N*(gaussian_filter(H,step*.9,mode=['nearest','wrap'])*(0 if flat else 1))[...,None]; low[:,-1]=low[:,0]; s.V=low[np.ix_(iy,ix)]; lowN=s.nrm(low)[np.ix_(iy,ix)]; s.VN=lowN
        if warp: s.V=warp(s.V)
        up=lambda a: np.stack([cv2.remap(a[...,c].astype(np.float32),*np.meshgrid(np.arange(nx,dtype=np.float32)/step,np.arange(ny,dtype=np.float32)/step),cv2.INTER_LINEAR) for c in range(3)],-1)
        
        n0=up(lowN); n0/=np.linalg.norm(n0,axis=-1,keepdims=True); du=np.gradient(up(s.V),axis=1); T_=du-n0*np.sum(du*n0,-1,keepdims=True); T_/=np.maximum(np.linalg.norm(T_,axis=-1,keepdims=True),1e-9); B=np.cross(n0,T_); dv=np.gradient(up(s.V),axis=0); B*=np.sign(np.sum(B*dv,-1,keepdims=True)+1e-12)
        s.nm=np.stack([np.sum(hiN*T_,-1),np.sum(hiN*B,-1),np.clip(np.sum(hiN*n0,-1),.05,1)],-1); s.nm/=np.linalg.norm(s.nm,axis=-1,keepdims=True); s.shape=(ny,nx); s.lo=(len(iy),len(ix))
        if M is not None: 
            m=np.array(M,float); s.V=s.V@m[:3,:3].T+m[:3,3]; r=m[:3,:3]/np.cbrt(abs(np.linalg.det(m[:3,:3]))); s.VN=s.VN@np.linalg.inv(r); s.VN/=np.linalg.norm(s.VN,axis=-1,keepdims=True)
    def nrm(s,P):
        dy=np.gradient(P,axis=0); da=np.empty_like(P); da[:,1:-1]=P[:,2:]-P[:,:-2]; da[:,0]=da[:,-1]=P[:,1]-P[:,-2]; n=np.cross(dy,da); l=np.linalg.norm(n,axis=-1,keepdims=True); bad=l[...,0]<1e-10; n/=np.maximum(l,1e-12); n[bad]=(0,1,0) if True else 0
        return n if np.sum(n[...,0]*P[...,0]+n[...,2]*(P[...,2]-P[...,2].mean()))>0 else -n
def pack(sheets,W=4096):
    """shelf-pack every sheet into one atlas"""
    S=sorted(sheets,key=lambda s:-s.shape[0]); x=y=h=0; g=6
    for s in S:
        ny,nx=s.shape
        if x+nx+g>W: x=0; y+=h+g; h=0
        s.at=(x+2,y+2); x+=nx+g; h=max(h,ny)
    Ht=y+h+g; return W,Ht
