"""Original music + sound effects + mix. Usage: musica.py <work dir>"""
import sys, json, numpy as np, soundfile as sf
W=sys.argv[1]; T=json.load(open(W+'/timeline.json')); SR=48000; D=T['dur']; N=int(D*SR); rng=np.random.default_rng(3)
m=np.zeros(N); fx=np.zeros(N); S={x['n']:x for x in T['shots']}
def add(b,t,a,g=1.):
    i=int(t*SR)
    if i<0 or i>=len(b): return
    a=a[:len(b)-i]; b[i:i+len(a)]+=a*g
def tt(d): return np.arange(int(d*SR))/SR
hz=lambda n:440*2**((n-69)/12)
def pluck(n,d=.45): t=tt(d);f=hz(n);return (np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*4*f*t)*np.exp(-t*30)+.2*np.sin(4*np.pi*f*t))*np.exp(-t*9)*np.minimum(1,t*400)
def bass(n,d=.32): t=tt(d);f=hz(n);return np.tanh(2.2*np.sin(2*np.pi*f*t)+.5*np.sin(4*np.pi*f*t))*np.exp(-t*5)*np.minimum(1,t*200)
def kick(): t=tt(.22);return np.sin(2*np.pi*(48*t+9*(1-np.exp(-t*28))))*np.exp(-t*16)
def noise(d,k,hp=True): t=tt(d);x=rng.standard_normal(len(t));x=np.diff(x,prepend=0) if hp else x;return x*np.exp(-t*k)
def whoosh(d=.35): t=tt(d);x=np.convolve(rng.standard_normal(len(t)),np.ones(14)/14,'same');return x*np.sin(np.pi*t/d)**2
def lp(x,n): return np.convolve(x,np.ones(n)/n,'same')
# 16 beats/bar loop sized so that the piece spans a whole number of bars -> clean loop
bars=round(D/(4*60/138)); beat=D/(bars*4); ch=[(57,[69,72,76]),(53,[69,72,77]),(48,[67,72,76]),(52,[68,71,76])]
mel=[0,2,1,2,0,2,1,2]
fin=[w for w in T['words'] if w['w']=='Finally'][0]['s']; rev=S[11]['lines'][1][0]
quiet=lambda t:(fin-.45<=t<S[8]['s']) or (S[11]['s']+.0<=t<S[12]['s'])
for b in range(bars*4):
    t=b*beat; root,tr=ch[(b//4)%4]
    if quiet(t): continue
    dark=t>S[5]['s']
    add(m,t,kick(),.75); add(m,t,bass(root-12),.30); add(m,t+beat/2,bass(root),.2)
    if b%2: add(m,t,lp(noise(.16,26),2),.30)
    for k in range(2):
        add(m,t+k*beat/2,noise(.05,90),.05)
        add(m,t+k*beat/2,pluck(tr[mel[(b*2+k)%8]]+(0 if dark else 12)),.20)
for x in T['shots'][1:]: add(fx,x['s']-.16,whoosh(),.55)
t=tt(.5); thud=np.sin(2*np.pi*(38*t+6*(1-np.exp(-t*30))))*np.exp(-t*9)+.25*lp(noise(.5,18,False),6)
add(fx,S[6]['s']+.86,thud,.9)
for k in range(4): add(fx,S[10]['s']+.07+k*.2856/2*2,thud[:int(.16*SR)],.4)
t=tt(1.0); add(fx,S[7]['s']+.35,np.sin(2*np.pi*(70*t+70*t*t))*t*.5+whoosh(1.0)*.5,.5)          # shadow rises
t=tt(1.3); drone=(np.sin(2*np.pi*55*t)+.6*np.sin(2*np.pi*58.3*t)+.3*np.sin(2*np.pi*110*t))*np.exp(-t*2.2)*np.minimum(1,t*60)
add(fx,fin-.05,drone,.42); add(fx,rev-.12,drone,.55); add(fx,rev-.12,thud,.7)
t=tt(.35); add(fx,S[5]['s']+.28,np.sin(2*np.pi*(500*t+900*t*t))*np.exp(-t*9),.22)                # wake up
for q in np.arange(S[8]['s'],S[8]['e'],.165): add(fx,q,lp(noise(.07,60,False),8),.55)           # footsteps
v,sr=sf.read(W+'/voce.wav'); v=np.interp(np.arange(N)/SR,np.arange(len(v))/sr,v)
env=lp(np.abs(v),4801); duck=1-.45*np.minimum(1,env/.08)
def out(name,mix): mix=np.tanh(mix*1.05); mix=mix/np.abs(mix).max()*.93; sf.write(W+'/'+name,np.stack([mix,mix],1),SR)
out('mix.wav',v*1.0+m*.42*duck+fx*.5); out('mix_senza_musica.wav',v*1.0+fx*.45)
print('bars',bars,'bpm',round(60/beat,1),'dur',D)
