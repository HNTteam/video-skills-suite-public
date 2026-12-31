"""Synthesised sound: nothing to license. In a project's sound.py: from sfx import *; m = Mix(seconds); m.voice(); m.fx(t, pop(), .5); m.groove(0, 20); m.save('mix.wav')"""
import numpy as np, soundfile as sf, json, subprocess, re
from scipy.signal import butter, sosfilt, resample_poly
SR = 48000; rg = np.random.default_rng(3)
def T(d): return np.arange(int(d*SR))/SR
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def lp(x, a): return sosfilt(butter(2, a, 'low', fs=SR, output='sos'), x)
def env(d, a=.005, p=6): t = T(d); return np.minimum(t/a, 1)*np.exp(-p*t/d)
def sweep(f0, f1, d, k=1): t = T(d); return 2*np.pi*np.cumsum(f0*(f1/f0)**((t/d)**k))/SR
def noise(d): return rg.standard_normal(int(d*SR))
def pop(f=420): return np.sin(sweep(f, f*2.6, .09))*env(.09, .002, 4)
def whoosh(d=.4, lo=400, hi=3500): return bp(noise(d), lo, hi)*np.sin(np.pi*T(d)/d)**2*1.6
def boom(d=1.2, f=62): return np.sin(sweep(f*2.2, f, d, .3))*env(d, .003, 5)+lp(noise(d), 200)*env(d, .003, 9)*.8
def boing(): t = T(.45); return np.sin(2*np.pi*np.cumsum(260+170*t/.45+60*np.sin(2*np.pi*17*t))/SR)*env(.45, .004, 4)
def ding(f=1320, d=.9): t = T(d); return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-6*t))*env(d, .002, 5)
def bell(d): t = T(d); return (np.sin(2*np.pi*1900*t)+.6*np.sin(2*np.pi*2530*t)+.4*np.sin(2*np.pi*4100*t))*np.abs(np.sin(2*np.pi*13*t))**.4*np.minimum(1, (d-t)/.01)*.4
def key(): return bp(noise(.03), 1200, 6000)*env(.03, .001, 5)
def buzz(d=.35, f=110): return lp(np.sign(np.sin(2*np.pi*f*T(d))), 900)*env(d, .005, 3)
def riser(d=.8): return bp(noise(d), 600, 7000)*(T(d)/d)**2.5+.3*np.sin(sweep(110, 880, d))*(T(d)/d)**2
def mf(m): return 440*2**((m-69)/12)
def pluck(m, d=.32, b=.5): t = T(d); f = mf(m); return (np.sin(2*np.pi*f*t)+b*np.sin(4*np.pi*f*t)*np.exp(-18*t)+.25*np.sin(8*np.pi*f*t)*np.exp(-40*t))*env(d, .003, 6)
def pad(ms, d, a=1.2): t = T(d); x = sum(np.sin(2*np.pi*mf(m)*t*(1+q)+rg.random()*6)+.35*np.sin(4*np.pi*mf(m)*t*(1-q)) for m in ms for q in (-.003, 0, .0035)); return lp(x, 1500)*np.minimum(1, t/a)*np.minimum(1, (d-t)/.25)/len(ms)/3
class Mix:
    def __init__(s, seconds): s.N = int(seconds*SR); s.v, s.m, s.f = (np.zeros(s.N) for _ in range(3))
    def _add(s, b, t, x, g): i = int(t*SR); x = x[:max(0, s.N-i)]; b[i:i+len(x)] += x*g
    def fx(s, t, x, g=.5): s._add(s.f, t, x, g)
    def music(s, t, x, g=.5): s._add(s.m, t, x, g)
    def voice(s):
        for k, d in json.load(open('voice/timing.json')).items():
            if d['start'] is None: continue
            x, sr = sf.read(f'voice/{k}.wav'); x = resample_poly(x, SR, sr) if sr != SR else x; s._add(s.v, d['start'], x/np.sqrt((x[np.abs(x) > .02]**2).mean())*.17, 1)
    CH = [(45, [69, 72, 76]), (41, [69, 72, 77]), (48, [67, 72, 76]), (43, [67, 71, 74])]
    def groove(s, a, b, bpm=132, chords=None, level=1., busy=True):
        """bouncy pizzicato bed between a and b seconds; pass other chords per chapter so ten minutes do not loop one idea"""
        B = 30/bpm; n = 0; t = a; C = chords or s.CH
        while t < b-.05:
            r, c = C[n//8 % len(C)]; q = n % 8
            if q in (0, 3, 6): s.music(t, pluck(r-12 if q == 0 else r, .36, .8), .5*level)
            if q % 2: [s.music(t, pluck(x, .16), .11*level) for x in c]
            if busy and rg.random() < .45: s.music(t, pluck(c[n*5 % 3]+(12 if n % 16 > 11 else 0), .3), .17*level)
            if q in (0, 4): s.music(t, np.sin(sweep(130, 48, .16, .4))*env(.16, .002, 4), .5*level)
            if q in (2, 6): s.music(t, bp(noise(.12), 1200, 6000)*env(.12, .001, 7), .2*level)
            t += B; n += 1
    def save(s, out, target=-14):
        v = np.tanh(sosfilt(butter(2, 80, 'high', fs=SR, output='sos'), s.v)*1.3)/1.3; e = np.clip(np.sqrt(lp(v**2, 6).clip(0))/.08, 0, 1); du = 1-.55*e
        y = v+s.m*.27*du+s.f*.30*(1-.35*e); y = np.stack([y+.05*np.roll(s.m, 300)*du, y+.05*np.roll(s.m, -300)*du], 1); y = np.tanh(y*1.5)/1.5; sf.write('_raw.wav', y/abs(y).max()*.9, SR)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', '_raw.wav', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(re.search(r'"input_i" : "(-?[\d.]+)"', r)[1])
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '_raw.wav', '-af', f'volume={target-I}dB,alimiter=limit=0.87:level=0,aresample={SR}', out], check=True); d = lambda x: 20*np.log10(np.sqrt((x**2).mean())+1e-9)
        w = np.abs(v) > .01; print(f'{out}: {target} LUFS target. Over speech: voice {d(v[w]) if w.any() else -99:.0f} dB, music {d((s.m*.27*du)[w]) if w.any() else -99:.0f} dB, effects {d((s.f*.3*(1-.35*e))[w]) if w.any() else -99:.0f} dB (keep music and effects at least 8 dB under the voice)')
