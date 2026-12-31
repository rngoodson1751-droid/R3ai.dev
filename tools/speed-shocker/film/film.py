"""Films the trailer. film.py stills name:t[,name:t...]   or   film.py shoot name [name...]   (WxH in SIZE, default 1920x1080)"""
import sys,os,subprocess,base64,time; from playwright.sync_api import sync_playwright
W,H=(int(x) for x in os.environ.get('SIZE','1920x1080').split('x')); OUT=os.environ.get('OUT','/home/claude/game/film'); FPS=30; os.makedirs(OUT,exist_ok=True); here=os.path.dirname(os.path.abspath(__file__))
INIT="""let s=7;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};window.__seed=x=>{s=x};window.__now=0;window.__q=[];performance.now=()=>window.__now;window.requestAnimationFrame=f=>window.__q.push(f);window.__step=()=>{window.__now+=1000/30;const q=window.__q;window.__q=[];q.forEach(f=>f(window.__now))};try{localStorage.setItem('speed-shocker-1',JSON.stringify({mk:1,done:0,sound:false,voice:false}))}catch{}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); c=b.new_context(viewport={'width':W,'height':H}); g=c.new_page(); g.set_default_timeout(400000)
    g.on('pageerror',lambda e: print('ERR',e,(e.stack or '')[:500],flush=True)); g.on('console',lambda m: print('LOG',m.text[:300],flush=True) if m.type=='error' and 'load resource' not in m.text else None)
    c.route('**/three@0.160.0/**',lambda r: r.fulfill(path='/home/claude/lib/package/'+r.request.url.split('three@0.160.0/')[1],content_type='text/javascript',headers={'access-control-allow-origin':'*'})); c.route('**/fonts.g*/**',lambda r:r.abort())
    c.route('**/suits/*-hq.webp',lambda r:(lambda f: r.fulfill(path=f,content_type='image/webp') if os.path.exists(f) else r.continue_())('/home/claude/game/big/'+r.request.url.split('/')[-1])); c.route('**/film.js',lambda r:r.fulfill(path=here+'/film.js',content_type='text/javascript'))
    g.add_init_script(INIT); g.goto('http://localhost:8123/live/index.html'); g.wait_for_function('window.SS',polling=400); print('loaded',flush=True)
    g.evaluate("async()=>{const m=await import('/film.js');window.F=await m.studio()}"); print('studio',flush=True)
    shot="()=>{__step();return document.querySelector('#c').toDataURL('image/jpeg',.94)}"
    def begin(n,at=0): g.evaluate("async n=>{__seed([...n].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7));await F.start(n)}",n)
    if sys.argv[1]=='stills':
        for it in sys.argv[2].split(','):
            n,*ts=it.split(':'); begin(n); cur=0
            for t in map(float,ts):
                k=int(round(t*FPS)); g.evaluate("([a,b])=>{SS.mute=1;for(let i=a;i<b;i++){__step();F.adv(1/30)}SS.mute=0}",[cur,k]); cur=k; t0=time.time(); d=g.evaluate(shot); open(f'{OUT}/{n}_{t}.jpg','wb').write(base64.b64decode(d.split(',')[1])); print(n,t,round(time.time()-t0,2),flush=True)
    else:
        for n in sys.argv[2:]:
            begin(n); N=int(round(g.evaluate("n=>F.len(n)",n)*FPS)); tmp=f'{OUT}/{n}.part.mp4'; t0=time.time()
            ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-r',str(FPS),tmp],stdin=subprocess.PIPE)
            for i in range(N): d=g.evaluate(shot); g.evaluate("()=>F.adv(1/30)"); ff.stdin.write(base64.b64decode(d.split(',')[1]))
            ff.stdin.close(); ff.wait()==0 and os.rename(tmp,f'{OUT}/{n}.mp4'); print(n,N,round(time.time()-t0),flush=True)
    b.close()
