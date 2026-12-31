"""Vietnamese narrator and word times (local, free): used when script.json says "lang": "vi".
  python viet_lines.py speak <piece> [--voice "Hải Đăng"|clip.wav] [--only id1,id2]
  python viet_lines.py align <piece>
speak: VieNeu-TTS writes voice/<id>.wav for each line. --voice takes a preset name, or a clean 3-8 s clip of YOUR OWN voice.
       "own": true on a line keeps your own recording (save it as voice/<id>.wav, .m4a or .mp3 first).
align: faster-whisper listens to each line and its words are matched to the script; the times go into voice.json.
       Without faster-whisper the letter-count estimate from voice.mjs stays, which is close for Vietnamese.
Needs: pip install vieneu soundfile   (optional: faster-whisper)
Modelled on turkish_lines.py (MIT)."""
import sys, json, re, os, subprocess, difflib, glob, shutil
import numpy as np
def arg(k, d=None): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
def norm(s): return re.sub(r"[\W_]", "", s.lower())
def load(p):
    with open(p, encoding="utf-8-sig") as f: return json.load(f)
cmd, piece = sys.argv[1], os.path.abspath(sys.argv[2]); VD = os.path.join(piece, "voice")
S = load(os.path.join(VD, "script.json"))
def tts():
    from vieneu import Vieneu
    try: return Vieneu()
    except Exception:  # onnxruntime refuses weights behind cache symlinks: swap them for real files, then try once more
        from huggingface_hub import constants
        for f in glob.glob(constants.HF_HUB_CACHE + "/*/snapshots/**/*", recursive=True):
            if os.path.islink(f): r = os.path.realpath(f); os.remove(f); shutil.copy(r, f)
        return Vieneu()
if cmd == "speak":
    import soundfile as sf
    only = arg("--only"); only = only.split(",") if only else None; eng = None
    for L in S["lines"]:
        out = os.path.join(VD, L["id"] + ".wav")
        if L.get("own"):
            src = next((p for p in (os.path.join(VD, L["id"] + e) for e in (".m4a", ".mp3", ".aac", ".wav")) if os.path.exists(p)), None)
            if not src: sys.exit(f'line "{L["id"]}" is marked own, but there is no recording voice/{L["id"]}.wav')
            if src != out: subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-ac", "1", "-ar", "48000", out], check=True)
            print(f"voice: {L['id']} (own recording)"); continue
        if only and L["id"] not in only: continue
        v = arg("--voice", L.get("voice", S.get("voice", "Hải Đăng"))); eng = eng or tts()
        kw = dict(ref_audio=v, denoise=True) if os.path.exists(v) else dict(voice=v)
        sf.write(out, np.asarray(eng.infer(L.get("say", L["text"]), **kw)).squeeze(), 48000); print(f"voice: {L['id']} ({v})")
elif cmd == "align":
    try: from faster_whisper import WhisperModel
    except ImportError: print("align: faster-whisper is not installed, keeping estimated word times"); sys.exit(0)
    vj = os.path.join(piece, "voice.json"); V = load(vj)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(VD, "voice.wav"), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    au = np.frombuffer(pcm, np.float32)
    try: model = WhisperModel(os.environ.get("WHISPER_VI_MODEL", "small"), device="cpu", compute_type="int8")
    except Exception as e: print(f"align: no whisper model ({str(e)[:80]}), keeping estimated word times"); sys.exit(0)
    ok = tot = 0
    for L in V["lines"]:
        a, b = max(0, L["t0"] - .08), L["t1"] + .3
        segs, _ = model.transcribe(au[int(a * 16000):int(b * 16000)], language="vi", word_timestamps=True, condition_on_previous_text=False)
        H = [(norm(w.word), a + w.start, a + w.end) for s in segs for w in s.words if norm(w.word)]
        W = L["words"]; A = [norm(w["w"]) for w in W]; n, m = len(A), len(H); tot += n
        if not m: print(f"  {L['id']}: heard nothing, estimate kept"); continue
        sim = lambda i, j: difflib.SequenceMatcher(None, A[i], H[j][0]).ratio()
        D = np.zeros((n + 1, m + 1)); D[:, 0] = range(n + 1); D[0, :] = range(m + 1)
        for i in range(1, n + 1):
            for j in range(1, m + 1): D[i, j] = min(D[i-1, j] + 1, D[i, j-1] + 1, D[i-1, j-1] + 1.6 * (1 - sim(i-1, j-1)))
        for w in W: w["est"] = True
        i, j = n, m
        while i and j:
            c = 1.6 * (1 - sim(i-1, j-1))
            if abs(D[i, j] - D[i-1, j-1] - c) < 1e-9:
                if sim(i-1, j-1) >= .6: W[i-1].update(t0=round(H[j-1][1], 3), t1=round(H[j-1][2], 3)); W[i-1].pop("est", None); ok += 1
                i -= 1; j -= 1
            elif abs(D[i, j] - D[i-1, j] - 1) < 1e-9: i -= 1
            else: j -= 1
        i = 0
        while i < n:
            if not W[i].get("est"): i += 1; continue
            k = i
            while k < n and W[k].get("est"): k += 1
            s, e = (W[i-1]["t1"] if i else L["t0"]), (W[k]["t0"] if k < n else L["t1"]); q = (max(e, s) - s) / (k - i)
            for z in range(i, k): W[z].update(t0=round(s + (z - i) * q, 3), t1=round(s + (z - i + 1) * q, 3))
            i = k
        for i, w in enumerate(W):
            prev = W[i-1]["t0"] + .04 if i else L["t0"] - .1
            w["t0"] = round(max(w["t0"], prev), 3); w["t1"] = round(max(w["t1"], w["t0"] + .05), 3)
        print(f"  {L['id']}: heard: {' '.join(h[0] for h in H)}")
    with open(vj, "w", encoding="utf-8") as f: json.dump(V, f, ensure_ascii=False, indent=1)
    print(f"align: {ok}/{tot} words heard ({round(100 * ok / max(1, tot))}%)")
