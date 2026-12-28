#!/usr/bin/env python3
"""
Clone giọng chủ kênh bằng VieNeu-TTS v3 Turbo (offline) — dùng cho Mục 0 của MASTER_PROMPT_VI.md.

  check    --audio <file> [--audio <file2> ...] [--extract 1 --out <ref.wav>]
           Đo chất lượng (thời lượng, nhiễu nền, SNR, clip), nhận dạng lời, đề xuất đoạn 3–8 s gồm câu trọn vẹn.
  test     --ref <ref.wav> --ref-text "<câu mẫu>" --sentence "<câu>" [--sentence ...] --outdir <dir>
           Clone vài câu thử, nhận dạng lại từng câu, báo từ có thể bị đọc lệch.
  approve  --name <ten-giong> --ref <ref.wav> --ref-text "<câu mẫu>" --source "<ghi chú nguồn>"
           CHỈ chạy sau khi người dùng nghe và đồng ý. Lưu studio-library/voices/<ten>/ (ref.wav, ref.txt, voice.json).
  script   --name <ten-giong> --text-file <kịch bản> --out <03-audio-voice/voice.wav> [--tries 3] [--pause 0.35]
           Đọc từng câu bằng giọng đã duyệt, nhận dạng lại, câu lệch đọc lại tối đa --tries lần, ghép với khoảng nghỉ
           tự nhiên, ghi <out>.report.json (câu còn nghi ngờ + mốc thời gian). Không tăng tốc / nén giọng.
           Bản 4.3: mỗi câu đọc --takes bản (seed khác nhau), chấm bằng 2 bộ nhận dạng (faster-whisper + VietASR nếu có),
           độ giống giọng (bộ mã hoá giọng của VieNeu), nhịp đọc, vỡ tiếng, khoảng ngắt lạ, chữ thừa cuối câu → chọn bản tốt nhất.
           Từ điển đọc lexicon/doc-thuat-ngu.json tự áp (--lexicon auto|chung|trading|none). Gợi ý đổi lời chỉ in ra, không tự sửa.
  ref-pick --audio <ghi-am> [--audio ...] --outdir <dir> [--top 3] [--name <giọng đang dùng>]
           Chấm nhiều đoạn 3–8 s trong bản ghi âm (SNR, vỡ tiếng, độ đều, độ giống "giọng trung bình", đọc thử 2 câu) → đề xuất.
           KHÔNG thay giọng đã duyệt; chỉ ghi đề xuất + bảng so sánh vào --outdir.
  lexicon  [--test --name <giọng>]  In từ điển đọc; --test: đọc thử từng mục, nhận dạng lại, báo mục còn lệch.
  show     --name <ten-giong>     In thông tin giọng đã duyệt (để dùng lại, bỏ qua bước thử).
  remove   --name <ten-giong>     Gỡ giọng đã đăng ký (chuyển vào studio-library/voices/_removed/, không xoá hẳn).

Lưu ý: nhận dạng (faster-whisper) cũng có thể nghe nhầm — câu bị đánh dấu là "cần nghe lại", không chắc chắn sai.
"""
import argparse
import datetime as dt
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata

import numpy as np

SUITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
VOICES = os.path.join(SUITE, "studio-library", "voices")
SR_AN = 16000  # tần số dùng để phân tích / nhận dạng


def real_path(path):
    """Tên file tiếng Việt có thể lưu dạng dựng sẵn (NFC) hoặc tổ hợp (NFD): gõ một kiểu, ổ đĩa lưu kiểu kia → tìm đúng tên thật."""
    if os.path.exists(path):
        return path
    d, b = os.path.split(path)
    if os.path.isdir(d or "."):
        for n in os.listdir(d or "."):
            if unicodedata.normalize("NFC", n) == unicodedata.normalize("NFC", b):
                return os.path.join(d, n)
    return path


def decode(path, sr=SR_AN):
    path = real_path(path)
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32)


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def frame_rms(x, sr=SR_AN, win=0.05):
    n = int(sr * win)
    k = len(x) // n
    if k == 0:
        return np.array([0.0])
    return np.sqrt(np.mean(x[: k * n].reshape(k, n) ** 2, axis=1) + 1e-12)


def quality(x, sr=SR_AN):
    r = frame_rms(x, sr)
    rd = np.array([db(v) for v in r])
    noise, speech = float(np.percentile(rd, 10)), float(np.percentile(rd, 90))
    clip = float(np.mean(np.abs(x) > 0.985) * 100)
    return {"durationSec": round(len(x) / sr, 2), "peakDb": round(db(np.max(np.abs(x)) if len(x) else 0), 1),
            "noiseFloorDb": round(noise, 1), "speechDb": round(speech, 1), "snrDb": round(speech - noise, 1),
            "clipPercent": round(clip, 3)}


def verdict(q):
    issues = []
    if q["snrDb"] < 25:
        issues.append(f"nhiễu nền cao (SNR {q['snrDb']} dB < 25)")
    if q["noiseFloorDb"] > -45:
        issues.append(f"nền ồn {q['noiseFloorDb']} dBFS (> -45) — có thể nhạc/quạt/phòng vang")
    if q["clipPercent"] > 0.05:
        issues.append(f"bị vỡ tiếng (clip {q['clipPercent']}% mẫu)")
    if q["speechDb"] < -35:
        issues.append(f"giọng quá nhỏ ({q['speechDb']} dBFS)")
    return issues


_whisper = None


def whisper():
    global _whisper
    if _whisper is None:
        from faster_whisper import WhisperModel
        _whisper = WhisperModel(os.environ.get("VSS_WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
    return _whisper


_big = None
BIG_MODEL = os.environ.get("VSS_ACCURATE_MODEL", "large-v3")


def whisper_big():
    """Bộ nghe CHÍNH XÁC (mặc định large-v3, CPU int8 — card GTX 1050 không có cuBLAS 12): chỉ nạp khi cần — tiếng không có kịch bản
    (ghi âm thật, chọn đoạn mẫu clone, lời của đoạn mẫu) và làm trọng tài khi hai bộ chấm lệch nhau. Không tự tải: chưa có trên máy thì
    lùi về medium, rồi small. Nạp ~13 s, nghe ~5× thời lượng."""
    global _big
    if _big is None:
        from faster_whisper import WhisperModel
        for m in (BIG_MODEL, "medium", os.environ.get("VSS_WHISPER_MODEL", "small")):
            try:
                _big = WhisperModel(m, device="cpu", compute_type="int8", cpu_threads=max(2, (os.cpu_count() or 4) - 2), local_files_only=True); _big.name = m; break
            except Exception:
                continue
        if _big is None: return whisper()
    return _big


def release_big():
    """Nhả bộ nghe lớn (~3 GB RAM) ngay khi xong việc."""
    global _big
    _big = None
    import gc; gc.collect()


def transcribe_accurate(path, words=False):
    segs, _ = whisper_big().transcribe(decode(path), language="vi", word_timestamps=words, vad_filter=False, beam_size=5)
    return list(segs)


def transcribe(path, words=False):
    # giải mã bằng ffmpeg (PyAV của faster-whisper 1.2.x lỗi trên máy này — giống scripts/voice-align.py)
    segs, _ = whisper().transcribe(decode(path), language="vi", word_timestamps=words, vad_filter=False, beam_size=5)
    return list(segs)


DIGW = {"không": 0, "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "sáu": 6, "bảy": 7, "bẩy": 7, "tám": 8, "chín": 9, "mười": 10}
BIGW = {"nghìn": 1000, "ngàn": 1000, "triệu": 10**6, "tỷ": 10**9, "tỉ": 10**9}


def _num_words(toks, i):
    """Đọc cụm số bằng chữ bắt đầu ở i → (giá trị chuỗi, vị trí kết thúc) hoặc None. 'hai mươi lăm' → '25'."""
    total = grp = 0; pend = None; j = i; any_ = False
    while j < len(toks):
        w = toks[j]
        if w in DIGW:
            d = DIGW[w]
            if d == 10: grp += 10; pend = None
            elif pend is not None:
                if w in ("mốt", "lăm", "tư") and grp % 100 == 0: grp += pend * 10 + d; pend = None
                else: break
            else: pend = d
            any_ = True
        elif w == "mươi" and any_: grp += (pend if pend is not None else 1) * 10; pend = None
        elif w == "trăm" and any_: grp += (pend if pend is not None else 1) * 100; pend = None
        elif w in ("lẻ", "linh") and any_: pass
        elif w in BIGW and any_: total += (grp + (pend or 0) or 1) * BIGW[w]; grp = 0; pend = None
        else: break
        j += 1
    if not any_:
        return None
    v = str(total + grp + (pend or 0))
    if j + 1 < len(toks) and toks[j] == "phẩy" and toks[j + 1] in DIGW:  # 2 phẩy 5 → 25 (dấu thập phân đã bị bỏ ở số viết)
        k = j + 1; frac = ""
        while k < len(toks) and toks[k] in DIGW and DIGW[toks[k]] < 10: frac += str(DIGW[toks[k]]); k += 1
        return v + frac, k
    return v, j


def norm(s):
    # so khớp "nghe được" với câu gốc: số đọc bằng chữ = số viết bằng số ("hai mươi" = 20, "1.990.000" = "một triệu chín trăm chín mươi nghìn"),
    # bỏ dấu câu, "phần trăm"/% coi như nhau
    s = unicodedata.normalize("NFC", s.lower())
    s = re.sub(r"(?<=\d)[.,](?=\d)", "", s)
    s = re.sub(r"[^\w\s]", " ", s)
    toks = s.split()
    out, i = [], 0
    while i < len(toks):
        r = _num_words(toks, i) if toks[i] in DIGW else None
        if r:
            out.append(r[0]); i = r[1]; continue
        out.append(toks[i]); i += 1
    s = " ".join(out)
    s = re.sub(r"\bphần trăm\b", "", s)
    return " ".join(s.split())


def compare(expected, heard):
    a, b = norm(expected).split(), norm(heard).split()
    sm = difflib.SequenceMatcher(None, a, b)
    diffs = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op != "equal":
            diffs.append({"cau": " ".join(a[i1:i2]), "nghe": " ".join(b[j1:j2])})
    return round(sm.ratio(), 3), diffs


def split_sentences(text):
    text = "\n".join(ln for ln in text.splitlines() if ln.strip() and not ln.strip().startswith("#"))
    parts = re.split(r"(?<=[.!?…])\s+|\n+", text)
    out = []
    for p in (x.strip() for x in parts):
        if not p:
            continue
        while len(p) > 220:  # câu quá dài → cắt ở dấu phẩy gần giữa
            cut = p.rfind(",", 0, 200)
            cut = cut if cut > 40 else 200
            out.append(p[: cut + 1].strip())
            p = p[cut + 1:].strip()
        out.append(p)
    return out


_tts = None


def tts():
    global _tts
    if _tts is None:
        from vieneu import Vieneu
        _tts = Vieneu()
    return _tts


def synth(text, ref, out):
    audio = tts().infer(text, ref_audio=ref)
    tts().save(audio, out)
    return out



# ---------------------------------------------------------------- 4.3: từ điển đọc, đọc nhiều bản, chấm điểm
HERE = os.path.dirname(os.path.abspath(__file__))
LEXICON = os.path.join(HERE, "..", "lexicon", "doc-thuat-ngu.json")
TOOLS = os.path.abspath(os.path.join(SUITE, "..", ".tools"))


def load_lexicon(mode, text=""):
    """Gộp các mục của từ điển. auto = 'chung' + 'trading' nếu kịch bản có thuật ngữ giao dịch."""
    if mode == "none" or not os.path.exists(LEXICON):
        return {}, {}, {}
    lx = json.load(open(LEXICON, encoding="utf-8"))
    secs = ["chung"]
    if mode == "auto":
        tr = lx.get("trading", {})
        if any(re.search(r"(?<!\w)" + re.escape(k) + r"(?!\w)", text) for k in tr.get("tu_khoa", []) + list(tr.get("text_overrides", {}))):
            secs.append("trading")
    elif mode != "chung":
        secs += [x for x in mode.split(",") if x != "chung"]
    ov, ph = {}, {}
    for k in secs:
        ov.update(lx.get(k, {}).get("text_overrides", {}))
        ph.update(lx.get(k, {}).get("phoneme_dict", {}))
    abbr = sorted({w for k in secs for w in lx.get(k, {}).get("viet_tat", [])})
    return ov, ph, {"sections": secs, "suggest": lx.get("goi_y_doi_loi", {}), "abbr": abbr}


def compare_masked(expected, heard, abbr=()):
    """Như compare(), nhưng bỏ qua chỗ lệch nằm ở từ viết tắt (RSI, MACD…): bộ nhận dạng không nghe được tên chữ cái."""
    if not abbr:
        r, d = compare(expected, heard)
        return r, d, 0
    keys = {norm(x) for x in abbr}
    a, b = norm(expected).split(), norm(heard).split()
    sm = difflib.SequenceMatcher(None, a, b)
    good, skipped, diffs = 0, 0, []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            good += i2 - i1
            continue
        ab = [t for t in a[i1:i2] if t in keys]
        skipped += len(ab)
        if len(ab) < i2 - i1 or (op == "insert"):
            diffs.append({"cau": " ".join(a[i1:i2]), "nghe": " ".join(b[j1:j2])})
    n = max(1, len(a) - skipped)
    return round(min(1.0, good / n), 3), diffs, skipped


def find_vietasr_python():
    env = os.environ.get("VSS_VIETASR_PYTHON")
    if env and os.path.exists(env):
        return env
    if os.path.isdir(TOOLS):
        for d in sorted(os.listdir(TOOLS), reverse=True):
            if d.startswith("viet-asr"):
                for sub in ("Scripts/python.exe", "bin/python"):
                    f = os.path.join(TOOLS, d, sub)
                    if os.path.exists(f):
                        return f
    return None


def run_tts(jobs, ref=None, voice=None, embed=(), py=None, work=".", blend=None):
    """Đọc TTS trong tiến trình riêng (Python có VieNeu: bản hệ thống hoặc --tts-python để thử bản khác)."""
    if not jobs and not embed:
        return {"outs": [], "emb": {}, "version": "?"}
    os.makedirs(work, exist_ok=True)
    jf, rf = os.path.join(work, "_tts-jobs.json"), os.path.join(work, "_tts-res.json")
    jobs = [{**j, "text": vieneu_tags(j["text"])} for j in jobs]
    json.dump({"ref": ref, "voice": voice, "voice_blend": blend, "jobs": jobs, "embed": list(embed)}, open(jf, "w", encoding="utf-8"), ensure_ascii=False)
    env = dict(os.environ, HF_HUB_OFFLINE=os.environ.get("HF_HUB_OFFLINE", "1"), PYTHONIOENCODING="utf-8")
    r = subprocess.run([py or sys.executable, os.path.join(HERE, "tts_worker.py"), jf, rf], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        sys.exit("Lỗi đọc TTS:\n" + (r.stderr or "")[-2000:])
    return json.load(open(rf, encoding="utf-8"))


TAG = re.compile(r"\[[^\]]+\]\s*")


def vieneu_tags(text):
    """VieNeu chỉ hiểu ba thẻ; thẻ khác phải bỏ, nếu không bị đọc thành lời."""
    return TAG.sub(lambda m: m.group(0) if m.group(0).strip() in ("[cười]", "[thở dài]", "[hắng giọng]") else "", text).strip()


def strip_tags(text):
    return TAG.sub("", text).strip()


def expressiveness(path):
    """Độ diễn cảm 0–1: dải cao độ (nửa cung, phân vị 8–92) và độ nhấn to/nhỏ. Dùng để chọn giữa các bản đều đọc ĐÚNG lời."""
    x = decode(path)
    if len(x) < 1600:
        return 0.0
    x = x * (0.1 / (np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)) if np.any(np.abs(x) > 0.01) else 1))
    f0, en = [], []
    for i in range(0, len(x) - 720, 160):
        w = x[i:i + 720] - x[i:i + 720].mean()
        e = float(np.sqrt((w * w).mean()))
        if e < 0.015:
            continue
        en.append(20 * np.log10(e))
        c = np.fft.irfft(np.abs(np.fft.rfft(w * np.hanning(720), 1440)) ** 2)[:720]
        k = 40 + int(c[40:213].argmax())
        if c[k] > 0.45 * c[0]:
            f0.append(SR_AN / k)
    if len(f0) < 8:
        return 0.0
    st = 12 * np.log2(np.array(f0) / np.median(f0))
    rng = float(np.percentile(st, 92) - np.percentile(st, 8))
    return round(0.7 * min(1.0, rng / 14) + 0.3 * min(1.0, float(np.std(en)) / 8), 3)


def run_asr2(files, work="."):
    py = find_vietasr_python()
    if not py or not files:
        return None
    lf, rf = os.path.join(work, "_asr2-list.json"), os.path.join(work, "_asr2-res.json")
    json.dump([os.path.abspath(f) for f in files], open(lf, "w", encoding="utf-8"))
    r = subprocess.run([py, "-I", os.path.join(HERE, "asr_worker.py"), lf, rf], capture_output=True, text=True, encoding="utf-8", errors="replace", env=dict(os.environ, VIETASR_OFFLINE="1"))
    if r.returncode != 0:
        print("! VietASR lỗi, chỉ dùng faster-whisper:", (r.stderr or "")[-300:])
        return None
    res = json.load(open(rf, encoding="utf-8"))
    return {f: res.get(os.path.abspath(f), {}) for f in files}


VOWELS = "aăâeêioôơuưyáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ"


def syllables(text, overrides=None):
    for k, v in (overrides or {}).items():
        text = re.sub(r"(?<!\w)" + re.escape(k) + r"(?!\w)", v, text)
    n = 0
    for t in re.findall(r"\w+", text):
        if len(t) >= 2 and t.isupper():
            n += len(t)  # viết tắt đọc theo chữ cái
        elif t.isdigit():
            n += max(1, len(t))
        elif any(c in VOWELS for c in t.lower()):
            n += 1
    return max(1, n)


def cosine(a, b):
    if a is None or b is None:
        return None
    a, b = np.asarray(a, dtype=np.float32), np.asarray(b, dtype=np.float32)
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))


def form_metrics(path, text, overrides=None):
    """Nhịp đọc (âm tiết/giây), khoảng ngắt dài nhất giữa câu, đuôi im lặng/thừa, vỡ tiếng."""
    x = decode(path)
    r = frame_rms(x)
    rd = np.array([db(v) for v in r])
    thr = max(np.percentile(rd, 90) - 28, -55)
    on = np.where(rd > thr)[0]
    if not len(on):
        return {"pace": 0, "maxPause": 9, "tail": 9, "clip": 0, "speechSec": 0}
    a, b = on[0], on[-1]
    speech = (b - a + 1) * 0.05
    gaps, run = [], 0
    for v in rd[a:b + 1] <= thr:
        run = run + 1 if v else 0
        gaps.append(run)
    q = quality(x)
    return {"pace": round(syllables(text, overrides) / max(speech, 0.3), 2), "maxPause": round(max(gaps) * 0.05, 2),
            "tail": round((len(rd) - 1 - b) * 0.05, 2), "clip": q["clipPercent"], "speechSec": round(speech, 2)}


def tail_extra(expected, heard):
    """Số từ nhận dạng THỪA sau từ cuối của câu (giọng đọc lan sang chữ lạ)."""
    a, b = norm(expected).split(), norm(heard).split()
    sm = difflib.SequenceMatcher(None, a, b)
    ops = sm.get_opcodes()
    if ops and ops[-1][0] in ("insert", "replace") and ops[-1][2] == len(a):
        return ops[-1][4] - ops[-1][3]
    return 0


def score_take(text, f, heard1, heard2, sim, sim_ref, abbr=(), overrides=None):
    text = strip_tags(text)
    r1, d1, sk = compare_masked(text, heard1, abbr)
    r2, d2, _ = compare_masked(text, heard2, abbr) if heard2 is not None else (None, None, 0)
    fm = form_metrics(f, text, overrides)
    pen, notes = 0.0, []
    if fm["pace"] < 3.6 or fm["pace"] > 6.8:
        pen += 0.15; notes.append(f"nhịp {fm['pace']} âm tiết/s")
    if fm["maxPause"] > 0.75:
        pen += 0.12; notes.append(f"ngắt lạ {fm['maxPause']} s")
    if fm["clip"] > 0.05:
        pen += 0.2; notes.append("vỡ tiếng")
    extra = max(tail_extra(text, heard1), tail_extra(text, heard2) if heard2 is not None else 0)
    if extra:
        pen += 0.12 * min(extra, 3); notes.append(f"thừa {extra} từ cuối câu")
    simn = None if sim is None else max(0.0, min(1.0, (sim - 0.5) / max(1e-3, (sim_ref or 0.9) - 0.5)))
    asr = (r1 + r2) / 2 if r2 is not None else r1
    score = 0.7 * asr + 0.15 * (simn if simn is not None else 0.7) + 0.15 * (1 - min(1, pen))
    return {"file": f, "khop": r1, "khopVietASR": r2, "nghe": heard1, "ngheVietASR": heard2, "lech": d1, "lechVietASR": d2,
            "giongGiong": None if sim is None else round(sim, 3), "nhip": fm, "ghiChu": notes, "diem": round(score, 3), "vietTatBoQua": sk}


def pick_takes(sents, ref=None, voice=None, takes=3, lexicon="auto", min_match=0.85, work=".", py=None, ref_emb_wav=None, label="", engine="vieneu", ref_text=None, stop_early=True):
    """Đọc mỗi câu tối đa `takes` bản (seed cố định theo câu), dừng sớm khi bản đầu đã đạt cả 2 bộ nhận dạng."""
    allt = " ".join(sents)
    ov, ph, info = load_lexicon(lexicon, allt)
    os.makedirs(work, exist_ok=True)
    cache_f = os.path.join(work, "takes.json")
    cache = json.load(open(cache_f, encoding="utf-8")) if os.path.exists(cache_f) else {}
    lexkey = json.dumps([ov, ph], ensure_ascii=False, sort_keys=True)
    base = lambda s: int.from_bytes(s.encode("utf-8")[:8].ljust(8, b"\0"), "little") % 100000
    rows = [{"cau": i + 1, "text": s, "takes": []} for i, s in enumerate(sents)]
    ref_emb = None
    version = "?"
    t_all = dt.datetime.now()
    for k in range(1, takes + 1):
        todo = [r for r in rows if not r.get("done")]
        if not todo:
            break
        jobs, files = [], []
        for r in todo:
            f = os.path.join(work, f"{r['cau']:03d}-{k}.wav")
            key = f"{r['text']}|{base(r['text']) + k}|{lexkey}|{voice or ''}|{py or ''}" + ("" if engine == "vieneu" else f"|{engine}")
            if not (cache.get(os.path.basename(f), {}).get("key") == key and os.path.exists(f)):
                jobs.append({"text": r["text"], "out": f, "seed": base(r["text"]) + k, "text_overrides": ov, "phoneme_dict": ph})
            files.append((r, f, key))
        regen = {j["out"] for j in jobs}
        need_emb = [f for _r, f, kk in files if f in regen or cache.get(os.path.basename(f), {}).get("emb") is None or cache[os.path.basename(f)].get("key") != kk]
        embed = need_emb + ([ref_emb_wav or ref] if (ref_emb is None and (ref_emb_wav or ref)) else [])
        res = run_tts(jobs, ref=ref, voice=voice, embed=embed, py=py, work=work)
        version = res.get("version", version)
        if ref_emb is None and (ref_emb_wav or ref):
            ref_emb = res["emb"].get(ref_emb_wav or ref)
        a2 = run_asr2([f for _, f, _ in files], work=work)
        for r, f, key in files:
            c = cache.get(os.path.basename(f), {})
            if c.get("key") != key or "nghe" not in c or f in regen:
                c = {"key": key, "nghe": " ".join(x.text.strip() for x in transcribe(f))}
            if f in res.get("emb", {}):
                c["emb"] = res["emb"][f]
            if a2 is not None:
                c["nghe2"] = a2.get(f, {}).get("text", "")
            cache[os.path.basename(f)] = c
            sim = cosine(c.get("emb"), ref_emb)
            tk = score_take(r["text"], f, c["nghe"], c.get("nghe2") if a2 is not None else None, sim, None, info.get("abbr", ()), ov)
            tk["lan"] = k
            tk["boDoc"] = engine
            r["takes"].append(tk)
            ok2 = tk["khopVietASR"] is None or tk["khopVietASR"] >= min_match
            if stop_early and tk["khop"] >= min_match and ok2 and not tk["ghiChu"] and k >= 1 and (tk["khop"] >= 0.97 or (tk["khopVietASR"] or 0) >= 0.97):
                r["done"] = True
        json.dump(cache, open(cache_f, "w", encoding="utf-8"), ensure_ascii=False)
    for r in rows:
        best = max(r["takes"], key=lambda x: x["diem"])
        r["best"] = best
        v2 = best["khopVietASR"]
        both = best["khop"] >= min_match and (v2 is None or v2 >= min_match)
        r["canNgheLai"] = not both or bool(best["ghiChu"])
        r["lyDo"] = ([] if best["khop"] >= min_match else [f"faster-whisper khớp {best['khop']}"]) + \
                    ([] if v2 is None or v2 >= min_match else [f"VietASR khớp {v2}"]) + best["ghiChu"]
        if best.get("vietTatBoQua"):
            r["lyDo"].append(f"có {best['vietTatBoQua']} từ viết tắt — bộ nhận dạng không chấm được, nghe bằng tai")
            r["canNgheLai"] = True
        r["goiY"] = [f"«{a}» → «{b}»" for a, b in info.get("suggest", {}).items() if r["canNgheLai"] and a.lower() in r["text"].lower()]
    return rows, {"lexicon": info.get("sections", []), "textOverrides": ov, "phonemeWords": len(ph), "vieneu": version,
                  "vietasr": bool(find_vietasr_python()), "seconds": round((dt.datetime.now() - t_all).total_seconds(), 1), "label": label}


def cmd_check(a):
    report = []
    for f in a.audio:
        x = decode(f)
        q = quality(x)
        segs = transcribe_accurate(f)  # ghi âm thật, không có kịch bản → bộ nghe chính xác
        cands = []
        for i in range(len(segs)):
            for j in range(i, len(segs)):
                s, e = segs[i].start, segs[j].end
                if e - s > 8.2:
                    break
                if e - s < 3.0:
                    continue
                w = x[int(s * SR_AN): int(e * SR_AN)]
                qq = quality(w)
                score = qq["snrDb"] - 50 * qq["clipPercent"] - abs((e - s) - 6) * 0.5
                cands.append({"start": round(max(0, s - 0.08), 2), "end": round(e + 0.12, 2), "text": " ".join(t.text.strip() for t in segs[i: j + 1]),
                              "snrDb": qq["snrDb"], "clipPercent": qq["clipPercent"], "score": round(score, 1)})
        cands.sort(key=lambda c: -c["score"])
        report.append({"file": f, "quality": q, "issues": verdict(q), "transcript": " ".join(t.text.strip() for t in segs), "candidates": cands[:3]})
    print(json.dumps(report, ensure_ascii=False, indent=1))
    if a.extract:
        best = [c for r in report for c in r["candidates"]]
        if not best:
            sys.exit("Không có đoạn 3–8 s gồm câu trọn vẹn — cần thu lại (nói 2–3 câu liền, mỗi câu 2–4 s).")
        src = report[0] if len(report) == 1 else max(report, key=lambda r: (r["candidates"][0]["score"] if r["candidates"] else -99))
        c = src["candidates"][a.extract - 1]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src["file"], "-ss", str(c["start"]), "-to", str(c["end"]),
                        "-ac", "1", "-ar", "24000", "-af", "afade=t=in:d=0.03,areverse,afade=t=in:d=0.05,areverse", a.out], check=True)
        with open(os.path.splitext(a.out)[0] + ".txt", "w", encoding="utf-8") as fh:
            fh.write(c["text"].strip() + "\n")
        print(f"\nĐoạn mẫu: {a.out} ({c['end'] - c['start']:.2f} s) — câu nhận dạng (cần người dùng sửa cho đúng): {c['text']}")


def cmd_test(a):
    os.makedirs(a.outdir, exist_ok=True)
    rows = []
    for i, s in enumerate(a.sentence, 1):
        out = os.path.join(a.outdir, f"thu-{i}.wav")
        t0 = dt.datetime.now()
        synth(s, a.ref, out)
        heard = " ".join(t.text.strip() for t in transcribe(out))
        ratio, diffs = compare(s, heard)
        rows.append({"file": out, "cau": s, "nghe": heard, "khop": ratio, "lech": diffs, "giay": round((dt.datetime.now() - t0).total_seconds(), 1)})
    print(json.dumps(rows, ensure_ascii=False, indent=1))


def slug(name):
    # "Giọng A" → "giong-a" (gọi bằng tên có dấu hay mã đều ra cùng một giọng)
    s = unicodedata.normalize("NFD", name.strip().lower().replace("đ", "d"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def voice_dir(name):
    name = slug(name)
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", name):
        sys.exit("Tên giọng chỉ gồm a-z, 0-9, '-' (vd. chu-kenh).")
    return os.path.join(VOICES, name)


def load_voice(name):
    d = voice_dir(name)
    meta = os.path.join(d, "voice.json")
    if not os.path.exists(meta):
        sys.exit(f"Chưa có giọng đã duyệt tên '{name}' trong studio-library/voices/.")
    v = json.load(open(meta, encoding="utf-8"))
    if not v.get("approved"):
        sys.exit(f"Giọng '{name}' chưa được người dùng duyệt — không dùng.")
    v["ref"] = os.path.join(d, "ref.wav")
    v["refText"] = open(os.path.join(d, "ref.txt"), encoding="utf-8").read().strip()
    return v


def cmd_approve(a):
    d = voice_dir(a.name)
    if os.path.exists(os.path.join(d, "voice.json")) and not a.replace:
        sys.exit(f"Đã có giọng '{slug(a.name)}'. Dùng --replace để thay (bản cũ chuyển vào _removed/).")
    if os.path.exists(d):
        _move_removed(a.name)
    os.makedirs(d, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.ref, "-ac", "1", "-ar", "24000", os.path.join(d, "ref.wav")], check=True)
    open(os.path.join(d, "ref.txt"), "w", encoding="utf-8").write(a.ref_text.strip() + "\n")
    q = quality(decode(os.path.join(d, "ref.wav")))
    json.dump({"name": slug(a.name), "displayName": a.name.strip(), "approved": True, "approvedAt": dt.datetime.now().isoformat(timespec="seconds"), "source": a.source,
               "engine": "VieNeu-TTS v3 Turbo (offline)", "quality": q,
               "note": "Giọng cá nhân — KHÔNG đóng gói vào bản portable; chép riêng thư mục này sang máy khác."},
              open(os.path.join(d, "voice.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Đã lưu giọng đã duyệt: {d}")


def _move_removed(name):
    d = voice_dir(name)
    if not os.path.exists(d):
        return None
    dst = os.path.join(VOICES, "_removed", f"{slug(name)}-{dt.datetime.now():%Y%m%d-%H%M%S}")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.move(d, dst)
    return dst


def cmd_show(a):
    v = load_voice(a.name)
    print(json.dumps(v, ensure_ascii=False, indent=1))


def cmd_remove(a):
    dst = _move_removed(a.name)
    print(f"Đã gỡ giọng '{a.name}' → {dst}" if dst else f"Không có giọng '{a.name}'.")


OLD_ENGINE_MSG = ("Bộ đọc OmniVoice / ZONOS3 / Chatterbox đã gỡ ở bản 4.6.1. Thẻ cảm xúc giờ đọc bằng lệnh một-cửa: "
                  "npm run voice -- run --script <kịch bản> --config voice.json --out <voice.wav> (xem vieneu-tts-voice/SKILL.md mục 3).")


def cmd_script(a):
    if a.engine != "vieneu":
        sys.exit(OLD_ENGINE_MSG)
    if a.preset:
        v = {"ref": None, "voice": a.preset}
    else:
        v = load_voice(a.name)
    text = open(a.text_file, encoding="utf-8").read()
    sents = split_sentences(text)
    work = os.path.splitext(a.out)[0] + "-cau"
    rows, meta = pick_takes(sents, ref=v.get("ref"), voice=v.get("voice"), takes=a.tries, lexicon=a.lexicon, min_match=a.min_match,
                            work=work, py=a.tts_python, label=a.name or a.preset)
    nc = {"used": 0}
    pieces, t = [], 0.0
    for r in rows:
        f = r["best"]["file"]
        dur = len(decode(f)) / SR_AN
        r["start"], r["end"] = round(t, 2), round(t + dur, 2)
        pause = a.pause * (1.6 if re.search(r"[.!?…]$", r["text"]) else 1.0)
        r["pauseAfter"] = round(pause, 2)
        t += dur + pause
        pieces.append(f)
    lst = os.path.join(work, "concat.txt")
    with open(lst, "w", encoding="utf-8") as fh:
        for f, r in zip(pieces, rows):
            sil = os.path.join(work, f"sil-{int(r['pauseAfter'] * 1000)}.wav")
            if not os.path.exists(sil):
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", str(r["pauseAfter"]), sil], check=True)
            fh.write(f"file '{os.path.abspath(f)}'\nfile '{os.path.abspath(sil)}'\n")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-ar", "48000", "-ac", "1", a.out], check=True)
    slim = [{"cau": r["cau"], "text": r["text"], "start": r["start"], "end": r["end"], "pauseAfter": r["pauseAfter"], "lanDoc": len(r["takes"]), "boDoc": r["best"].get("boDoc", "vieneu"),
             "banChon": r["best"]["lan"], "khop": r["best"]["khop"], "khopVietASR": r["best"]["khopVietASR"], "giongGiong": r["best"]["giongGiong"],
             "nhip": r["best"]["nhip"]["pace"], "nghe": r["best"]["nghe"], "ngheVietASR": r["best"]["ngheVietASR"], "canNgheLai": r["canNgheLai"],
             "lyDo": r["lyDo"], "goiY": r["goiY"], "cacBan": [{k: tk[k] for k in ("lan", "diem", "khop", "khopVietASR", "giongGiong", "ghiChu")} for tk in r["takes"]]} for r in rows]
    rep = {"voice": a.name or a.preset, "out": os.path.abspath(a.out), "sentences": len(rows), **meta,
           "takesTotal": sum(len(r["takes"]) for r in rows), "stillDoubtful": [x for x in slim if x["canNgheLai"]], "rows": slim,
           "note": "Hai bộ nhận dạng cùng nghe đúng → tin cậy cao. Chỉ một bộ lệch → có thể do bộ nhận dạng nghe nhầm; vẫn nên nghe lại các câu canNgheLai. Gợi ý đổi lời KHÔNG được áp tự động."}
    lic = a.out + ".license.json"
    if nc["used"]:
        json.dump({"engine": "OmniVoice", "commercial": False, "license": "CC-BY-NC, trọng số mô hình", "cau": nc["cau"]}, open(lic, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"! {nc['used']} câu đọc bằng OmniVoice: CHỈ NGHE THỬ NỘI BỘ, dây chuyền sẽ chặn xuất master ({os.path.basename(lic)}).")
    elif os.path.exists(lic):
        os.remove(lic)
    json.dump(rep, open(a.out + ".report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Xong {a.out}: {len(rows)} câu, {rep['takesTotal']} bản đọc, còn {len(rep['stillDoubtful'])} câu cần nghe lại, {rep['seconds']} s "
          f"(từ điển: {', '.join(meta['lexicon']) or 'tắt'}; nhận dạng 2: {'VietASR' if meta['vietasr'] else 'không có'}).")
    for r in rep["stillDoubtful"]:
        print(f"  [{r['start']:.2f}–{r['end']:.2f}s] câu {r['cau']}: «{r['text']}» → «{r['nghe']}» / «{r['ngheVietASR']}» ({'; '.join(r['lyDo'])})"
              + (f"  gợi ý: {'; '.join(r['goiY'])}" if r["goiY"] else ""))


def cmd_ref_pick(a):
    """Chấm nhiều đoạn 3–8 s → đề xuất đoạn mẫu tốt nhất. Không đụng giọng đã duyệt."""
    os.makedirs(a.outdir, exist_ok=True)
    cands = []
    for f in a.audio:
        x = decode(f)
        segs = transcribe_accurate(f)  # lời của đoạn mẫu phải đúng từng chữ → bộ nghe chính xác
        for i in range(len(segs)):
            for j in range(i, len(segs)):
                s0, e0 = segs[i].start, segs[j].end
                if e0 - s0 > 8.2:
                    break
                if e0 - s0 < 3.0:
                    continue
                w = x[int(s0 * SR_AN): int(e0 * SR_AN)]
                q = quality(w)
                rd = np.array([db(v) for v in frame_rms(w)])
                voiced = float(np.mean(rd > np.percentile(rd, 90) - 25))
                steady = float(np.std(rd[rd > np.percentile(rd, 90) - 25])) if voiced > 0 else 99
                base = q["snrDb"] - 60 * q["clipPercent"] - abs((e0 - s0) - 6) * 0.6 + 10 * voiced - 0.4 * steady
                cands.append({"file": f, "start": round(max(0, s0 - 0.08), 2), "end": round(e0 + 0.12, 2), "text": " ".join(t.text.strip() for t in segs[i:j + 1]),
                              "snrDb": q["snrDb"], "clip": q["clipPercent"], "tiengNoi": round(voiced, 2), "doDeu": round(steady, 1), "diemAm": round(base, 1)})
    if not cands:
        sys.exit("Không có đoạn 3–8 s gồm câu trọn vẹn.")
    # bỏ đoạn chồng lấn nhau nhiều, giữ top theo điểm âm học
    cands.sort(key=lambda c: -c["diemAm"])
    pick = []
    for c in cands:
        if all(not (c["file"] == p["file"] and min(c["end"], p["end"]) - max(c["start"], p["start"]) > 1.5) for p in pick):
            pick.append(c)
        if len(pick) >= a.top:
            break
    for k, c in enumerate(pick, 1):
        c["ref"] = os.path.join(a.outdir, f"ung-vien-{k}.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", c["file"], "-ss", str(c["start"]), "-to", str(c["end"]), "-ac", "1", "-ar", "24000",
                        "-af", "afade=t=in:d=0.03,areverse,afade=t=in:d=0.05,areverse", c["ref"]], check=True)
    # giọng "trung bình" của cả bản ghi = đoạn dài nhất 8 s khác các ứng viên (tham chiếu chung để so độ giống)
    tests = a.sentence or ["Giá đang về vùng hỗ trợ quan trọng.", "Hôm nay mình chia sẻ một kinh nghiệm nhỏ."]
    current = load_voice(a.name)["ref"] if a.name else None
    allref = [c["ref"] for c in pick] + ([current] if current else [])
    emb_all = run_tts([], embed=allref, work=a.outdir, py=a.tts_python)["emb"]
    centroid = np.mean([np.asarray(emb_all[r]) for r in allref if emb_all.get(r) is not None], axis=0)
    table = []
    for k, c in enumerate(allref, 1):
        lab = f"ứng viên {k}" if k <= len(pick) else "mẫu đang dùng"
        rows, _ = pick_takes(tests, ref=c, takes=1, lexicon="auto", work=os.path.join(a.outdir, f"thu-{k}"), py=a.tts_python, ref_emb_wav=c)
        sims = [cosine(json.load(open(os.path.join(a.outdir, f"thu-{k}", "takes.json"), encoding="utf-8"))[os.path.basename(r["best"]["file"])].get("emb"), centroid) for r in rows]
        asr = [((r["best"]["khop"] + (r["best"]["khopVietASR"] if r["best"]["khopVietASR"] is not None else r["best"]["khop"])) / 2) for r in rows]
        row = {"nhan": lab, "ref": c, "khopTB": round(float(np.mean(asr)), 3), "giongTB": round(float(np.mean([x for x in sims if x is not None] or [0])), 3),
               "files": [r["best"]["file"] for r in rows]}
        if k <= len(pick):
            row.update({kk: pick[k - 1][kk] for kk in ("start", "end", "text", "snrDb", "clip", "tiengNoi", "file")})
        row["diem"] = round(0.6 * row["khopTB"] + 0.4 * row["giongTB"] + (pick[k - 1]["diemAm"] / 200 if k <= len(pick) else 0), 3)
        table.append(row)
    best = max([r for r in table if r["nhan"] != "mẫu đang dùng"], key=lambda r: r["diem"])
    rep = {"deXuat": best["nhan"], "bang": table, "note": "Chỉ là đề xuất. Giọng đã duyệt KHÔNG bị thay. Muốn dùng: nghe các file thu-*, rồi chạy approve --replace với ung-vien-N.wav sau khi chủ giọng đồng ý."}
    json.dump(rep, open(os.path.join(a.outdir, "de-xuat-mau.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{'nhãn':16} {'khớp':>6} {'giống':>6} {'SNR':>5}  đoạn")
    for r in table:
        print(f"{r['nhan']:16} {r['khopTB']:6.3f} {r['giongTB']:6.3f} {r.get('snrDb', ''):>5}  {r.get('start', '')}–{r.get('end', '')} {r.get('text', '')[:60]}")
    print(f"→ Đề xuất: {best['nhan']} ({best['ref']}). Chi tiết: {os.path.join(a.outdir, 'de-xuat-mau.json')}")


def cmd_lexicon(a):
    lx = json.load(open(LEXICON, encoding="utf-8"))
    for k in ("chung", "trading"):
        sec = lx.get(k, {})
        print(f"[{k}] {sec.get('mo_ta', '')}")
        for w, r in sec.get("text_overrides", {}).items():
            print(f"   đọc  {w:8} → {r}")
        if sec.get("phoneme_dict"):
            print(f"   phát âm sửa: {', '.join(sec['phoneme_dict'])}")
    if not a.test:
        return
    v = load_voice(a.name) if a.name else {"ref": None, "voice": a.preset}
    tests = []
    for w in lx.get("trading", {}).get("text_overrides", {}):
        tests.append(f"Nhìn vào {w} ở đây.")
    tests.append("Chương trình ưu đãi chỉ có hôm nay.")
    rows, meta = pick_takes(tests, ref=v.get("ref"), voice=v.get("voice"), takes=1, lexicon="chung,trading", work=a.outdir, py=a.tts_python)
    for r in rows:
        b = r["best"]
        print(f"{'!' if r['canNgheLai'] else 'ok'} {r['text']:34} W: {b['nghe']} | V: {b['ngheVietASR']}")


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check"); c.add_argument("--audio", action="append", required=True); c.add_argument("--extract", type=int); c.add_argument("--out")
    c = sub.add_parser("test"); c.add_argument("--ref", required=True); c.add_argument("--ref-text", default=""); c.add_argument("--sentence", action="append", required=True); c.add_argument("--outdir", required=True)
    c = sub.add_parser("approve"); c.add_argument("--name", required=True); c.add_argument("--ref", required=True); c.add_argument("--ref-text", required=True); c.add_argument("--source", required=True); c.add_argument("--replace", action="store_true")
    c = sub.add_parser("script"); c.add_argument("--name"); c.add_argument("--text-file", required=True); c.add_argument("--out", required=True)
    c.add_argument("--tries", "--takes", dest="tries", type=int, default=3); c.add_argument("--pause", type=float, default=0.35); c.add_argument("--min-match", type=float, default=0.85)
    c.add_argument("--lexicon", default="auto"); c.add_argument("--tts-python"); c.add_argument("--preset", help="giọng có sẵn của VieNeu thay cho --name")
    c.add_argument("--engine", choices=["vieneu", "hybrid", "omnivoice"], default="vieneu", help="chỉ còn vieneu (hybrid/omnivoice đã gỡ — dùng npm run voice)")
    c.add_argument("--omni-ref", help=argparse.SUPPRESS); c.add_argument("--omni-ref-text", help=argparse.SUPPRESS)
    c = sub.add_parser("ref-pick"); c.add_argument("--audio", action="append", required=True); c.add_argument("--outdir", required=True); c.add_argument("--top", type=int, default=3)
    c.add_argument("--name"); c.add_argument("--sentence", action="append"); c.add_argument("--tts-python")
    c = sub.add_parser("lexicon"); c.add_argument("--test", action="store_true"); c.add_argument("--name"); c.add_argument("--preset"); c.add_argument("--outdir", default=os.path.join(SUITE, "projects", "_thu-tu-dien")); c.add_argument("--tts-python")
    c = sub.add_parser("show"); c.add_argument("--name", required=True)
    c = sub.add_parser("remove"); c.add_argument("--name", required=True)
    a = p.parse_args()
    if a.cmd == "check" and a.extract and not a.out:
        sys.exit("--extract cần --out <ref.wav>")
    if a.cmd == "script" and not (a.name or a.preset):
        sys.exit("script cần --name <giọng đã duyệt> hoặc --preset <giọng có sẵn>")
    {"check": cmd_check, "test": cmd_test, "approve": cmd_approve, "script": cmd_script, "show": cmd_show, "remove": cmd_remove,
     "ref-pick": cmd_ref_pick, "lexicon": cmd_lexicon}[a.cmd](a)


if __name__ == "__main__":
    main()
