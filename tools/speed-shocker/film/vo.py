import sys,numpy as np,soundfile as sf; from kokoro_onnx import Kokoro
k=Kokoro('/home/claude/voice/k.onnx','/home/claude/voice/v.bin')
L={'a':("Good evening, New York. I'm afraid the sky is broken.",.94),'b':("Something very large is walking down the avenue. It did not wait for the light.",1.02),'c':("This looks like a job for two.",.96),'d':("One is very fast.",.95),'e':("The other is very clever.",.95),'f':("They are family.",.92),'g':("Stay close. There is room for two in here.",.98),'h':("Now, both of you. Together!",1.04),'i':("World saved. Do try to be home for dinner.",.94),'j':("Your turn, Captain.",.94)}
for n,(t,s) in L.items(): a,sr=k.create(t,voice='bf_emma',speed=s,lang='en-gb'); sf.write(f'{n}.wav',a,sr); print(n,round(len(a)/sr,2),t)
