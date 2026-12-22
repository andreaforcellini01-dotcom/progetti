"""Voice-over with Kokoro. Usage: voce.py <kokoro.onnx> <voices dir> <out dir>"""
import sys, json, glob, os, re
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
onnx, vdir, out = sys.argv[1:4]
V = {os.path.basename(f)[:-4]: np.fromfile(f, np.float32).reshape(-1,1,256) for f in glob.glob(vdir+'/*.bin') if os.path.basename(f)[:-4] in('am_puck','am_onyx','af_heart')}
np.savez(out+'/voices.npz', **V)
k = Kokoro(onnx, out+'/voices.npz')
SR = 24000
# shot, voice, pitch factor, speed, silence after (s), text
N = ('am_puck', 1.13, 1.03)
L = [
 (1,*N,.10,"In this town, everybody has to return their shadow before sunset."),
 (2,*N,.12,"You hand it in at the desk, and you get it back in the morning."),
 (3,*N,.12,"Nobody knows why."),
 (3,*N,.30,"Nobody asks."),
 (4,*N,.15,"But today, Milo fell asleep on the bus."),
 (5,*N,.15,"When he woke up, the sun was already gone."),
 (6,*N,.18,"He ran to the desk."),
 (6,*N,.45,"Closed."),
 (7,*N,.30,"Then his shadow stood up."),
 (7,*N,.30,"It said,"),
 (7,'am_onyx',.84,.85,.35,"Finally."),
 (8,*N,.25,"And it ran straight to his house."),
 (9,*N,.12,"Milo chased it home, and looked through the window."),
 (9,*N,.30,"His shadow was eating dinner with his mom."),
 (10,*N,.12,"He banged on the glass."),
 (10,*N,.12,"His mom looked right at him and said,"),
 (10,'af_heart',1.03,.98,.35,"Aw. Somebody forgot to return their shadow."),
 (11,*N,.75,"Milo looked down."),
 (11,*N,.75,"He was the shadow."),
 (12,*N,.12,"Now he waits at the desk every night, hoping somebody picks him up."),
 (12,*N,.05,"Because,"),
]
def trim(a, th=.012):
    i = np.where(np.abs(a) > th)[0]; return a[max(0,i[0]-240):i[-1]+900]
def pitch(a, f):
    n = int(len(a)/f); return np.interp(np.linspace(0,len(a)-1,n), np.arange(len(a)), a)
t = .12; clips = []; words = []; shots = {}
for shot, v, p, sp, gap, text in L:
    a,_ = k.create(text, voice=v, speed=sp, lang='en-us')
    a = pitch(trim(a), p); a = a/np.abs(a).max()*.85; d = len(a)/SR
    # word timing: proportional to phoneme count, snapped around the comma pause
    ws = text.split(); w8 = [len(re.sub(r'[ˈˌ ]','',k.tokenizer.phonemize(w,'en-us')))+1.2+(2.2 if w[-1] in ',.' and i<len(ws)-1 else 0) for i,w in enumerate(ws)]
    tt = t
    for w,x in zip(ws,w8):
        dd = d*x/sum(w8); words.append(dict(w=w.strip('.,') if w!='Because,' else 'Because...', s=round(tt,3), e=round(tt+dd,3), v=v, shot=shot)); tt += dd
    clips.append((t,a)); s = shots.setdefault(shot,[t,0,[]]); s[1]=t+d+gap; s[2].append([round(t,3),round(t+d,3)])
    t += d+gap
y = np.zeros(int(t*SR)+10)
for s,a in clips: i=int(s*SR); y[i:i+len(a)] += a[:len(y)-i]
sf.write(out+'/voce.wav', y, SR)
ks = sorted(shots); T = [dict(n=n, s=0 if n==1 else shots[n][0]-.05, lines=shots[n][2]) for n in ks]
for i,x in enumerate(T): x['e'] = T[i+1]['s'] if i+1<len(T) else t
json.dump(dict(dur=t, shots=T, words=words), open(out+'/timeline.json','w'), indent=1)
for x in T: print(x['n'], round(x['s'],2), round(x['e'],2))
