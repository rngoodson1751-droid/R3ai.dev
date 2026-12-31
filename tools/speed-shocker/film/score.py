import numpy as np, soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
SR=44100; D=50.0; N=int(D*SR); R=np.random.default_rng(3); mus=np.zeros((N,2)); wet=np.zeros((N,2)); sfx=np.zeros((N,2)); sw=np.zeros((N,2)); vo=np.zeros((N,2))
t_=lambda d: np.arange(int(d*SR))/SR
def lp(x,f,o=2): return sosfilt(butter(o,min(f,SR*.45),'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def add(bus,x,at,g=1,pan=0,send=0,wb=None):
    i=int(at*SR); 
    if i<0: x=x[-i:]; i=0
    x=x[:max(0,N-i)]; l,r=np.cos((pan+1)*np.pi/4)*1.2,np.sin((pan+1)*np.pi/4)*1.2; bus[i:i+len(x),0]+=x*g*l; bus[i:i+len(x),1]+=x*g*r
    if send: w=wet if wb is None else wb; w[i:i+len(x),0]+=x*g*send*l; w[i:i+len(x),1]+=x*g*send*r
def env(n,a,r,p=1): e=np.ones(n); A=max(1,int(a*SR)); Q=max(1,int(r*SR)); e[:A]=np.linspace(0,1,A)[:n]; e[-Q:]*=np.linspace(1,0,Q)[-n:]**p; return e
f0=lambda m: 440*2**((m-69)/12)
def saws(m,d,cut=2500,det=.08,k=5,sweep=None):
    t=t_(d); x=np.zeros((len(t),2))
    for i in range(k): f=f0(m+det*(i-(k-1)/2)); ph=R.random(); s=2*((f*t+ph)%1)-1; p=(i/(k-1)-.5)*1.4 if k>1 else 0; x[:,0]+=s*(1-p)/2; x[:,1]+=s*(1+p)/2
    x/=k**.5; 
    return np.stack([lp(x[:,0],cut,3),lp(x[:,1],cut,3)],1)
def adds(bus,x,at,g=1,send=0):
    i=int(at*SR); x=x[:max(0,N-i)]; bus[i:i+len(x)]+=x*g
    if send: wet[i:i+len(x)]+=x*g*send
def brass(m,at,d,g=1):       # saws whose brightness blooms
    x=saws(m,d,900,.07,5); y=saws(m,d,3400,.07,5); e=env(len(x),.05,.18)[:,None]; b=(np.clip(t_(d)/.22,0,1)*np.exp(-t_(d)*.9))[:,None]; adds(mus,(x*(1-b)+y*b)*e,at,.16*g,.5)
def strings(m,at,d,g=1,cut=2200): x=saws(m,d,cut,.10,6); adds(mus,x*env(len(x),min(.5,d*.3),min(.7,d*.35))[:,None],at,.085*g,.6)
def stac(m,at,g=1,d=.16): x=saws(m,d,2600,.06,3); adds(mus,x*np.exp(-t_(d)*13)[:,None],at,.17*g,.35)
def bass(m,at,d,g=1): t=t_(d); f=f0(m); x=np.sin(2*np.pi*f*t)*.8+lp(2*((f*t)%1)-1,520)*.7; add(mus,np.tanh(x*1.5)*env(len(t),.008,.05),at,.30*g)
def kick(at,g=1): t=t_(.5); add(mus,np.sin(2*np.pi*(46*t+ (150-46)/28*(1-np.exp(-28*t))))*np.exp(-t*7)+hp(R.standard_normal(len(t)),3000)*np.exp(-t*220)*.3,at,.75*g)
def taiko(at,g=1,p=0,f=62): t=t_(1.1); x=np.sin(2*np.pi*(f*t+(f*1.3)/20*(1-np.exp(-20*t))))*np.exp(-t*4.6)+bp(R.standard_normal(len(t)),90,900)*np.exp(-t*16)*.8; add(mus,np.tanh(x*1.4),at,.55*g,p,.45)
def snare(at,g=1): t=t_(.32); add(mus,(bp(R.standard_normal(len(t)),900,7500)*np.exp(-t*17)+np.sin(2*np.pi*190*t)*np.exp(-t*26)*.7),at,.36*g,.05,.3)
def hat(at,g=1,p=.3): t=t_(.07); add(mus,hp(R.standard_normal(len(t)),7500)*np.exp(-t*70),at,.12*g,p)
def crash(at,g=1): t=t_(2.6); add(mus,hp(R.standard_normal(len(t)),3800)*np.exp(-t*1.9),at,.13*g,-.2,.5)
def impact(at,g=1): 
    t=t_(3.2); x=np.sin(2*np.pi*(32*t+(120-32)/9*(1-np.exp(-9*t))))*np.exp(-t*1.5)+lp(R.standard_normal(len(t)),240)*np.exp(-t*3)*1.4+bp(R.standard_normal(len(t)),300,3000)*np.exp(-t*9)*.6; add(mus,np.tanh(x*1.5),at,.8*g,0,.5)
def riser(at,d,g=1): t=t_(d); n=R.standard_normal(len(t)); u=t/d; x=bp(n,300,1500)*(1-u)+hp(n,1800)*u; s=np.sin(2*np.pi*np.cumsum(120*2**(u*3))/SR)*.25; add(mus,(x*.5+s)*u**2.2,at,.42*g,0,.4)
def rev(at,d,g=1): t=t_(d); add(mus,hp(R.standard_normal(len(t)),1500)*(t/d)**4,at-d,.35*g,0,.3)
def bell(m,at,g=1,d=1.8,p=0): t=t_(d); f=f0(m); x=sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*q) for r,a,q in((1,1,2.6),(2,.4,4),(3.01,.25,6),(5.4,.12,10))); add(mus,x,at,.10*g,p,.8)
# D minor.  D2=38
Dm,Bb,F_,C_=[(38,[50,57,62,65]),(34,[46,53,58,62]),(41,[53,57,60,65]),(36,[48,55,60,64])]
# 0-4 the calm, then the tear at 1.44
for m in (38,50,57): strings(m,0,4.4,.9,900)
bell(74,.3,.8,p=-.4); bell(69,.8,.6,p=.4); rev(1.45,1.1,.9); impact(1.45,.9); strings(39,1.45,2.9,.9,1200); strings(63,1.6,2.6,.5,1800)
# 4-12 the threat: ostinato grows
pat=[38,38,50,38,41,38,49,38]
for i in range(32):
    at=4+i*.25; g=.55+i/32*.6; stac(pat[i%8]+12,at,g); 
    if i%4==0: stac(pat[i%8],at,g)
for at in (4,6,8,9.5,10,11,11.5): taiko(at,.8,0,50); taiko(at+.25,.35,.3)
for at,m in ((8,38),(10,39)): impact(at,.65); brass(m,at,1.7,1.1); brass(m+12,at,1.7,.9); brass(m+18 if m==38 else m+17,at,1.7,.5)
riser(10,2,1); rev(12,.8)
# 12-20 suiting up, half time
impact(12,.9); crash(12)
for b,(r,ch) in enumerate((Dm,Bb,Dm,C_)):
    at=12+b*2; bass(r,at,1.9,.55+.1*b)
    for m in ch: strings(m,at,2.15,.7,1300+b*350)
    for i in range(8): stac(ch[(i*3)%4]+12,at+i*.25,.35+b*.12)
    taiko(at,.9); taiko(at+1,.5,-.3); taiko(at+1.5,.6,.3)
    if b>=2: [kick(at+i*.5,.45) for i in range(4)]
for at,m,d in ((14,62,.5),(14.5,65,.5),(15,69,1),(18,62,.5),(18.5,65,.5),(19,70,.9)): brass(m,at,d+.1,.8)
riser(18,2,1.1); [snare(19+i*.125,.25+i*.07) for i in range(8)]; rev(20,.7)
# 20-31 the drop
impact(20,1); crash(20,1.2); crash(27); impact(27,.55)
mel=[(0,62,.75),(.75,65,.25),(1,69,1),(2,70,.75),(2.75,69,.25),(3,65,1),(4,69,.75),(4.75,72,.25),(5,74,1),(6,72,.5),(6.5,70,.5),(7,67,.5),(7.5,69,.5),(8,74,1.5),(9.5,72,.5),(10,70,.5),(10.5,69,.5)]
for b,(r,ch) in enumerate((Dm,Bb,F_,C_,Dm,Bb)):
    at=20+b*2; L=min(2,31-at)
    for m in ch: strings(m,at,L+.1,.75,2600); strings(m+12,at,L+.1,.35,3600)
    for i in range(int(L*4)): bass(r+(12 if i%4==3 else 0),at+i*.25,.23,.85); stac(ch[(i*3)%4]+12,at+i*.25,.55)
    for i in range(int(L*2)): kick(at+i*.5); (snare(at+i*.5,.95) if i%2 else taiko(at+i*.5,.75))
    for i in range(int(L*8)): hat(at+i*.125,.5+.5*(i%2==0),.35*(-1)**i)
    taiko(at+1.25,.5,.4); taiko(at+1.625,.5,-.4)
for a,m,d in mel: brass(m,20+a,d+.08,1.05); brass(m-12,20+a,d+.08,.7)
# 31-35 under the dome: everything drops away
rev(31,.5); impact(31,.6)
for m in (46,53,58,62,65): strings(m,31,2.1,.8,1100)
for m in (48,55,60,64): strings(m,33,2.2,.9,1300)
for i in range(4): t=31+i; kick(t,.4); kick(t+.3,.25)
for a,m in ((31.5,74),(32,77),(32.5,81),(33.5,79),(34,76),(34.5,72)): bell(m,a,.7,p=.3*(-1)**m)
# 35-40 together
riser(35,2.0,1.5); [snare(35+i*.25,.3+i*.06) for i in range(4)]; [snare(36+i*.125,.45+i*.07) for i in range(8)]; [taiko(35+i*.5,.6+i*.1) for i in range(4)]
for m in (38,50,57,62): strings(m,35,2.05,.9,2200)
rev(37,.6); impact(37,1.1); crash(37,1.4)
for m in (34,46,53,58,62,65): strings(m,37,1.1,1.1,4000)
for m in (36,48,55,60,64,67): strings(m,38,1.1,1.1,4500)
for i in range(8): kick(37+i*.25,.9); bass(34 if i<4 else 36,37+i*.25,.23,1)
for i in range(4): snare(37.25+i*.5,.9)
for a,m,d in ((37,74,.5),(37.5,77,.5),(38,79,.5),(38.5,81,.5)): brass(m,a,d+.06,1.2); brass(m-12,a,d+.06,.9)
impact(39,1.35); crash(39,1.5)
for m in (38,50,57,62,66,69,74): strings(m,39,2.4,1.0,3200)
# 40-45 home
for at,ch,d in ((40.5,(43,50,55,59,62),2.1),(42.5,(45,52,57,61,64),2.6)): 
    for m in ch: strings(m,at,d,.8,1500)
for a,m in ((41,74),(41.5,78),(42,81),(42.75,79),(43.25,78),(44,76)): bell(m,a,.9,2.4)
rev(45,.9,1.2)
# 45-49 the name
impact(45,1.2); crash(45,1.3); taiko(45,1); taiko(45.25,.6,.3); taiko(45.5,.8,-.3)
for m in (38,50,57,62,66,69,74,78): strings(m,45,4.2,1,3800)
for a,m,d in ((45,69,.5),(45.5,74,.5),(46,78,2.4)): brass(m,a,d,1.1); brass(m-12,a,d,.8)
bell(86,46.1,.9,3); bell(90,46.4,.6,3,.4)
# ---- sound effects
def boom(at,g=1,p=0): t=t_(2.2); add(sfx,np.tanh((lp(R.standard_normal(len(t)),500)*np.exp(-t*2.6)*2.4+np.sin(2*np.pi*(38*t+6*(1-np.exp(-14*t))))*np.exp(-t*3))*1.3),at,.62*g,p,.4,sw)
def whoosh(at,d=.8,g=1,p0=-.8,p1=.8,lo=250,hi=2600): t=t_(d); n=bp(R.standard_normal(len(t)),lo,hi)*np.sin(np.pi*t/d)**2.2; p=(np.linspace(p0,p1,len(t))+1)*np.pi/4; i=int(at*SR); x=np.stack([n*np.cos(p),n*np.sin(p)],1)*.55*g; x=x[:N-i]; sfx[i:i+len(x)]+=x
def zap(at,g=1,p=0,f=1500): t=t_(.17); add(sfx,np.sin(2*np.pi*(260*t+(f-260)/26*(1-np.exp(-26*t))))*np.exp(-t*17)+hp(R.standard_normal(len(t)),2500)*np.exp(-t*60)*.3,at,.17*g,p,.25,sw)
def stomp(at,g=1): t=t_(1.5); add(sfx,np.tanh(np.sin(2*np.pi*(34*t+4*(1-np.exp(-18*t))))*np.exp(-t*3.4)*1.6+bp(R.standard_normal(len(t)),200,1800)*np.exp(-t*12)*.6+np.sin(2*np.pi*311*t)*np.exp(-t*9)*.10),at,.7*g,0,.35,sw)
def nano(at,d,g=1,f=2400):      # a rush of tiny metal ticks
    for i in range(int(d*95)): u=R.random(); t=t_(.045); add(sfx,np.sin(2*np.pi*f*(1+R.random()*1.6)*t)*np.exp(-t*110),at+u*d,.045*g*np.sin(np.pi*min(1,u*1.05))**.6,R.random()*1.6-.8,.3,sw)
    t=t_(d); add(sfx,bp(R.standard_normal(len(t)),900,5200)*np.sin(np.pi*t/d)**1.5,at,.07*g)
def clang(at,g=1,f=420): t=t_(.9); add(sfx,sum(np.sin(2*np.pi*f*r*t)*np.exp(-t*q) for r,q in((1,7),(1.51,9),(2.32,12),(3.77,17)))*.3+bp(R.standard_normal(len(t)),1500,6000)*np.exp(-t*50)*.6,at,.30*g,0,.4,sw)
def ping(at,g=1,p=0): t=t_(.7); f=700+R.random()*500; add(sfx,np.sin(2*np.pi*f*t+3*np.sin(2*np.pi*f*1.41*t)*np.exp(-t*9))*np.exp(-t*7)+lp(R.standard_normal(len(t)),700)*np.exp(-t*18)*1.2,at,.16*g,p,.5,sw)
def beam(at,d,g=1): t=t_(d); x=lp(2*((55*t)%1)-1,900)*(1+.4*np.sin(2*np.pi*31*t))+bp(R.standard_normal(len(t)),500,4200)*.7+np.sin(2*np.pi*(440+30*np.sin(2*np.pi*13*t))*t)*.12; add(sfx,np.tanh(x*1.2)*env(len(t),.05,.12),at,.33*g,0,.2,sw)
def crackle(at,d,g=1):
    for i in range(int(d*26)): t=t_(.03+R.random()*.04); add(sfx,hp(R.standard_normal(len(t)),1800)*np.exp(-t*60),at+R.random()*d,.16*g*R.random(),R.random()*1.4-.7,.2,sw)
def jet(at,d,g=1): t=t_(d); add(sfx,(bp(R.standard_normal(len(t)),120,1100)+hp(R.standard_normal(len(t)),4000)*.12)*env(len(t),.25,.35),at,.26*g)
whoosh(1.0,1.2,1,-.2,.2,150,1500); boom(1.45,.8)
for a in (4.5,5.4,6.3,7.2): stomp(a,.6+.12*(a-4))
whoosh(6.6,.8,.6,.6,-.8); whoosh(8.7,1.1,.9,-.7,.7,120,900); whoosh(10.0,1.8,.5,-.5,.5,200,1400)
nano(12.3,2.0,1.25); clang(14.4,.8,520); crackle(14.7,.9,.7); nano(16.2,1.9,1.25,1900); clang(18.15,.8,390)
for i in range(6): clang(18.2+i*.07,.35,640+i*60)
whoosh(18.1,.7,1,-.8,.8); jet(20,3,1.2); whoosh(20.9,.9,1.3,.8,-.8); whoosh(22.1,.8,1.2,-.8,.8)
for i in range(19): zap(23.1+i*.1,1,.3*(-1)**i,1400+R.random()*500)
for a in (23.35,23.65,23.95,24.3,24.6): boom(a,.42,R.random()-.5)
for i in range(6): whoosh(25.3+i*.05,.75,.55,-.9+i*.3,.9-i*.3,900,6000)
for i in range(6): boom(26.35+i*.05,.45,i*.3-.7); clang(26.35+i*.05,.3,700+i*70)
nano(27.2,.9,1,1300); stomp(27.9,.6); whoosh(28.5,.85,1.5,-.3,.4,120,1800); boom(29.24,1.35); clang(29.24,1.1,180); stomp(30.2,.8)
t=t_(3.9); add(sfx,(np.sin(2*np.pi*98*t)+.5*np.sin(2*np.pi*147*t+np.sin(2*np.pi*3*t)))*env(len(t),.3,.5),31,.06)
for i in range(20): ping(31.75+i*.16,1.2,R.random()*1.4-.7) if 31.75+i*.16<34.9 else None
crackle(35.2,1.8,1.3); beam(37,2,1.25); boom(37,.8); boom(39,1.7); boom(39.12,1.1); whoosh(39.0,2.0,1.1,-.3,.3,100,900)
whoosh(44.4,.7,.8); 
# ---- C.L.A.R.U.S.
cue={'a':.35,'b':4.15,'c':10.15,'d':14.35,'e':17.05,'f':18.75,'g':31.35,'h':35.35,'i':40.75,'j':46.9}; duck=np.ones(N)
for n,at in cue.items():
    x,sr=sf.read(f'{n}.wav'); x=resample_poly(x,441,240) if sr==24000 else x; x=hp(x,90); x/=np.sqrt(np.mean(x[np.abs(x)>.02]**2)); i=int(at*SR); x=x[:N-i]; y=x*.155; y+=np.concatenate([np.zeros(int(.021*SR)),bp(x,1200,6000)*.02])[:len(y)]; vo[i:i+len(y)]+=y[:,None]; a=max(0,i-int(.12*SR)); duck[a:i+len(y)+int(.1*SR)]=.42
duck=sosfilt(butter(1,5,'low',fs=SR,output='sos'),duck,zi=np.array([[0,0]])*1.0)[0] if False else np.convolve(np.pad(duck,(4000,4000),'edge'),np.hanning(8001)/np.hanning(8001).sum(),'valid')[:N]
ir=R.standard_normal((int(2.6*SR),2))*np.exp(-t_(2.6)*2.6)[:,None]; ir=np.stack([lp(ir[:,0],5200),lp(ir[:,1],5200)],1); ir/=np.sqrt((ir**2).sum(0))
for d,w,g in ((mus,wet,.55),(sfx,sw,.45)): d+=np.stack([fftconvolve(w[:,c],ir[:,c])[:N] for c in (0,1)],1)*g
sf.write('stem_mus.wav',mus*.3,SR); sf.write('stem_sfx.wav',sfx*.3,SR)
rms=lambda x: np.sqrt(np.mean(x**2)); print('mus',rms(mus[20*SR:30*SR]),'sfx',rms(sfx[20*SR:30*SR]),'vo',rms(vo[int(4.3*SR):8*SR]))
m=mus*.44; s=sfx*.46; mix=(m+s)*duck[:,None]+vo; mix=np.tanh(mix*1.05); fade=np.ones(N); e=int(49*SR); fade[e-int(1.4*SR):e]=np.linspace(1,0,int(1.4*SR))**1.3; fade[e:]=0; mix=(mix*fade[:,None])[:e]; mix/=max(1,np.abs(mix).max()/.97); sf.write('mix.wav',mix,SR)
for a in range(0,49,4): print(a,'mix %.3f vo %.3f'%(rms(mix[a*SR:(a+4)*SR]),rms(vo[a*SR:(a+4)*SR])))
