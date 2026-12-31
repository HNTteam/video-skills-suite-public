"""Sound effects for this film, timed from voice.json. Run: python sfx_phim.py   (writes sfx.wav next to it; export mixes it in)"""
import json, os, sys, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.environ.get("CEL_TOOLS", os.path.join(HERE, "..", "..", "tools")))
from sfx import *
V=json.load(open(os.path.join(HERE, "voice.json"))); L={l['id']:l for l in V['lines']}; D=V['duration']; C=.06
def w(i,s,n=1): return [x['t0'] for x in L[i]['words'] if x['w'].strip('.,!?').lower()==s][n-1]
buf=np.zeros(int(D*SR))
def fx(t,x,g):
    i=max(0,int(t*SR)); x=x[:max(0,len(buf)-i)]; buf[i:i+len(x)]+=x*g
st={k:max(0,L[k]['t0']-C) for k in L}; st['mo']=0
end=st['g1']
rat=bp(noise(.6),900,5000)*np.abs(np.sin(2*np.pi*15*T(.6)))**3*np.linspace(.2,1,int(.6*SR)); fx(end-.6,rat,.35)
fx(w('mo','năm')-.05,pop(380),.45)
for k,f in zip(['g1','g2','g3','g4','g5'],[392,440,494,523,587]): fx(st[k]+.02,ding(f*2,.7),.30)
fx(st['g1']+.1,whoosh(1.4,200,1400),.22)
for i in range(7): fx(st['g1']+.9+i*.22,pop(500+90*(i%3)),.13)
fx(st['g2']+.15,np.sin(sweep(180,620,1.3,.8))*env(1.3,.05,2.2),.16); fx(st['g2']+.2,whoosh(1.0,300,2500),.25)
fx(st['g3']-.05,whoosh(1.7,150,1800),.42); fx(st['g3']+.1,riser(1.3),.12)
for i in range(6): fx(st['g3']+.5+i*.31,bell(.12) if i%3==0 else key(),.12)
for i in range(3): fx(st['g4']+1.0+i*.55,np.sin(sweep(300,420,.1))*env(.1,.01,4),.13)
t=w('g5','trọng')-.05; tr=w('g5','lại')-t+.12; hit=t+tr+np.sqrt(2*2.35/13)
fx(t+tr-.05,np.sin(sweep(900,120,.62,1.2))*env(.62,.02,1.2),.30); fx(hit,boom(1.1,58),.95); fx(hit,bp(noise(.5),300,2600)*env(.5,.002,7),.55)
rgn=np.random.default_rng(5)
for i in range(9): fx(hit+.03+rgn.random()*.55,(ding(500+rgn.random()*900,.28) if i%2 else bp(noise(.09),500,3000)*env(.09,.001,6)),.12+.1*rgn.random())
fx(st['ro']+.02,buzz(.22,95),.12); fx(w('ro','xe')-.05,boom(.5,75),.4); fx(w('ro','xe')+.25,bp(noise(1.0),1500,5000)*np.abs(np.sin(2*np.pi*9*T(1.0)))**6*np.linspace(1,.1,SR),.12); fx(w('ro','cả')-.05,boom(.5,65),.45)
fx(st['to']+.05,ding(1568,1.1),.26); fx(w('to','trên')-.2,whoosh(.6,300,2200),.35); fx(w('to','trên')+.42,boing(),.34)
fx(st['bill'],whoosh(.3,500,4000),.22); tt=w('bill','đủ')+.32; fx(tt,ding(2093,.9),.34); fx(tt+.09,ding(2637,1.1),.30); fx(tt-.05,key(),.3)
sf.write(os.path.join(HERE, 'sfx.wav'),buf/max(1,abs(buf).max()),SR); print('đỉnh',abs(buf).max(),'dài',D,'rơi lúc',round(hit,2))
