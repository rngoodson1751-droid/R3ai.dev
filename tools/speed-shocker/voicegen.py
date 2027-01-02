"""Records every spoken line in Speed Shocker with Kokoro (Apache 2.0). Usage: voicegen.py <game folder> <model folder>. Only makes files that are missing."""
import re,sys,os,json,subprocess,tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
game,model=sys.argv[1],sys.argv[2]
def lid(t):
    h=2166136261
    for c in t: h=((h^ord(c))*16777619)&0xffffffff
    s='';d='0123456789abcdefghijklmnopqrstuvwxyz'
    while h: s=d[h%36]+s;h//=36
    return s or '0'
src={f:open(f'{game}/js/{f}.js').read() for f in('missions','blast','main')}
gad=open(f'{game}/js/gadgets.js').read(); src['gadgets']='\n'.join(x for x in gad.split('\n') if 'this.say(' in x)
lit=lambda s:[m.replace("\\'","'") for m in re.findall(r"'((?:[^'\\\n]|\\.)*)'",s)]
lines={'clarus':[]}
for m in re.finditer(r"who: '(\w+)'",src['missions']):
    w=m[1]; body=src['missions'][m.end():].split("\n    { name:")[0]; got=[]
    for k in('say','thanks'):
        q=re.search(k+r": \[('.*?')\]",body)
        if q: got+=lit(q[1])
    lines.setdefault(w,[]).extend(got)
q=open(f'{game}/js/quests.js').read()      # K('...') is C.L.A.R.U.S., D('...') Dee, N('...') Sigrun
for k,w in(('D','dee'),('N','sigrun')): lines[w]=[t for t in re.findall(r"\b"+k+r"\('((?:[^'\\\n]|\\.)*)'\)",q)]
src['quests']='\n'.join("'"+t+"'" for t in re.findall(r"\bK\('((?:[^'\\\n]|\\.)*)'\)",q))
src['sass']=open(f'{game}/js/sass.js').read().split('export function')[0].split('const SASS')[1]; src['team']='\n'.join("'"+t+"'" for t in re.findall(r"hi: '([^']*)'",open(f'{game}/js/team.js').read()))
npc={t for w in lines for t in lines[w]}
spoken=lambda t:' ' in t and re.search(r'[.!?]$',t) and not re.search(r'[<>{}=;/]|=>',t) and t not in npc
SKIP=re.compile(r'^(Waking up|Hold (Blast|LT|the mouse button to blast)|Tap |Press |Mega Shock|Smiling photon|Shields held|Boulder smashed|Windmill turning|None yet|This browser|Bounced it|Thunder Fists|Smashed it|Team combo|Titan Mode!|That suit did not|The suit could not|Trinity Beam|Father and Son|Your teammate is|Play on your own)')
for f in src:
    for t in lit(src[f]):
        if spoken(t) and not SKIP.search(t) and t not in lines['clarus']: lines['clarus'].append(t)
json.dump(lines,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lines.json'),'w'),indent=1)
if len(sys.argv)>3: print({k:len(v) for k,v in lines.items()}); print('\n'.join(lines['clarus'])); sys.exit()
k=Kokoro(f'{model}/k.onnx',f'{model}/v.bin'); st=k.get_voice_style
CL={'emma':('bf_emma',.96),'isabella':('bf_isabella',.96),'blend':(st('bf_emma')*.5+st('bf_isabella')*.5,.96)}
NPC={'mari':('af_heart',1.02),'prof':('bm_fable',.95),'tim':('af_bella',1.05),'juni':('af_nova',1.02),'coral':('bm_lewis',.98),'prisma':('bf_alice',.95),'mayor':('am_michael',1.0),'dee':('af_sarah',1.04),'sigrun':('bf_lily',.95)}
def say(t): return t.replace('C.L.A.R.U.S.','Clarus').replace('SMASH','smash').replace('BOOST','boost')
def make(folder,v,sp,t):
    out=f'{game}/voice/{folder}/{lid(t)}.mp3'
    if os.path.exists(out): return
    os.makedirs(os.path.dirname(out),exist_ok=True); a,sr=k.create(say(t),voice=v,speed=sp,lang='en-us' if isinstance(v,str) and v[0]=='a' else 'en-gb')
    w=tempfile.mktemp('.wav'); sf.write(w,a,sr); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','40k',out],check=True); os.remove(w)
for w,(v,sp) in NPC.items():
    for t in lines.get(w,[]): make(w,v,sp,t)
for n,(v,sp) in CL.items():
    for t in lines['clarus']: make(n,v,sp,t)
print('done')
