#!/usr/bin/env python3
"""Bộ chuẩn bị dữ liệu fine-tune LoRA một giọng cho VieNeu v3 Turbo (KHÔNG train, KHÔNG gửi giọng đi đâu).

  cut    --audio <bản-thu.wav> [--audio ...] --script KICH-BAN-THU-AM.txt --out <dataset>
         Tách bản thu dài theo khoảng lặng, nhận dạng từng đoạn, ghép đúng câu trong kịch bản (theo thứ tự),
         ghi <dataset>/raw_audio/0001.wav … và <dataset>/_cat.json. Đoạn không khớp câu nào → liệt kê để bỏ/ghi lại.
  check  --dataset <dataset>
         Kiểm từng clip: 3–15 s, SNR ≥ 25 dB, không vỡ tiếng, lời khớp kịch bản (2 bộ nhận dạng), cùng một người nói
         (độ giống giọng so với trung bình, bộ mã hoá của VieNeu). Ghi metadata.csv (file_name|text) CHỈ với clip đạt,
         và bao-cao.json. Báo tổng số phút so với khuyến nghị 10–30 phút / 100–300 câu.

Quy trình đầy đủ: HUONG-DAN-THU-AM.md. Chỉ dùng giọng của chính bạn hoặc người đã đồng ý bằng văn bản.
"""
import argparse
import importlib.util
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cv", os.path.join(HERE, "..", "scripts", "clone-voice.py"))
cv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cv)
SR = cv.SR_AN


def read_script(p):
    return [l.strip() for l in open(p, encoding="utf-8") if l.strip() and not l.strip().startswith("#")]


def speech_segments(x, min_gap=0.55, min_len=1.0):
    r = cv.frame_rms(x)
    rd = np.array([cv.db(v) for v in r])
    thr = max(np.percentile(rd, 90) - 30, -55)
    on = rd > thr
    segs, start, quiet = [], None, 0
    for k, v in enumerate(on):
        if v:
            if start is None:
                start = k
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet * 0.05 >= min_gap:
                end = k - quiet + 1
                if (end - start) * 0.05 >= min_len:
                    segs.append((start * 0.05, end * 0.05))
                start, quiet = None, 0
    if start is not None and (len(on) - start) * 0.05 >= min_len:
        segs.append((start * 0.05, len(on) * 0.05))
    return segs


def merge_short(clips, raw, min_s=3.0, max_s=15.0):
    """Câu ngắn < 3 s (VieNeu cần 3–15 s): ghép với câu kế tiếp liền nhau trong kịch bản, chèn 0,35 s lặng, lời nối bằng dấu cách."""
    def dur(c):
        return len(cv.decode(os.path.join(raw, c["file_name"]))) / SR
    out, i = [], 0
    while i < len(clips):
        grp = [clips[i]]; d = dur(clips[i]); j = i + 1
        while d < min_s and j < len(clips) and clips[j]["line"] == grp[-1]["line"] + 1 and d + dur(clips[j]) + 0.35 <= max_s:
            grp.append(clips[j]); d += dur(clips[j]) + 0.35; j += 1
        if len(grp) > 1:
            files = [os.path.join(raw, c["file_name"]) for c in grp]
            inputs = sum((["-i", f] for f in files), [])
            parts = "".join(f"[{k}:a]aresample=24000,aformat=channel_layouts=mono[a{k}];" for k in range(len(files)))
            sil = "".join(f"[a{k}]apad=pad_dur=0.35[p{k}];" for k in range(len(files) - 1))
            chain = "".join(f"[p{k}]" for k in range(len(files) - 1)) + f"[a{len(files) - 1}]"
            tmp = os.path.join(raw, "_ghep.wav")
            subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", parts + sil + chain + f"concat=n={len(files)}:v=0:a=1[o]", "-map", "[o]", tmp], check=True)
            for f in files:
                os.remove(f)
            os.replace(tmp, files[0])
            m = dict(grp[0]); m["text"] = " ".join(c["text"] for c in grp); m["nghe"] = " ".join(c["nghe"] for c in grp)
            m["lines"] = [c["line"] for c in grp]; m["khop"] = min(c["khop"] for c in grp)
            out.append(m)
        else:
            out.append(grp[0])
        i = j
    return out


def cmd_cut(a):
    lines = read_script(a.script)
    raw = os.path.join(a.out, "raw_audio"); os.makedirs(raw, exist_ok=True)
    cat = {"clips": [], "unmatched": []}
    li, n = 0, 0
    for f in a.audio:
        x = cv.decode(f)
        for s0, e0 in speech_segments(x):
            tmp = os.path.join(a.out, "_tmp.wav")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-ss", f"{max(0, s0 - 0.15):.2f}", "-to", f"{e0 + 0.2:.2f}", "-ac", "1", "-ar", "24000", tmp], check=True)
            heard = " ".join(t.text.strip() for t in cv.transcribe(tmp))
            # tìm câu khớp nhất trong 4 câu kế tiếp (cho phép người đọc bỏ/lặp câu)
            best, bi = 0, None
            for j in range(li, min(len(lines), li + 4)):
                r, _ = cv.compare(lines[j], heard)
                if r > best:
                    best, bi = r, j
            if bi is None or best < 0.6:
                cat["unmatched"].append({"file": f, "start": round(s0, 2), "end": round(e0, 2), "nghe": heard}); continue
            n += 1
            name = f"{n:04d}.wav"
            os.replace(tmp, os.path.join(raw, name))
            cat["clips"].append({"file_name": name, "text": lines[bi], "line": bi + 1, "khop": best, "nghe": heard, "nguon": f, "start": round(s0, 2), "end": round(e0, 2)})
            li = bi + 1
    cat["clips"] = merge_short(cat["clips"], raw)
    json.dump(cat, open(os.path.join(a.out, "_cat.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    missing = sorted(set(range(1, len(lines) + 1)) - {ln for c in cat["clips"] for ln in c.get("lines", [c["line"]])})
    print(f"Cắt được {len(cat['clips'])} clip, {len(cat['unmatched'])} đoạn không khớp câu nào, {len(missing)} câu kịch bản chưa có bản thu.")
    if missing:
        print("  Câu cần thu (số dòng):", ", ".join(map(str, missing[:40])) + (" …" if len(missing) > 40 else ""))


def cmd_check(a):
    cat = json.load(open(os.path.join(a.dataset, "_cat.json"), encoding="utf-8"))
    clips = cat["clips"]
    files = [os.path.join(a.dataset, "raw_audio", c["file_name"]) for c in clips]
    a2 = cv.run_asr2(files, work=a.dataset) or {}
    emb = cv.run_tts([], embed=files, work=a.dataset)["emb"]
    E = np.array([emb[f] for f in files if emb.get(f) is not None])
    centroid = E.mean(axis=0) if len(E) else None
    sims = [cv.cosine(emb.get(f), centroid) for f in files]
    sv = np.array([s for s in sims if s is not None])
    lo = float(sv.mean() - 2.5 * sv.std()) if len(sv) > 5 else 0
    ok, rows, total = [], [], 0.0
    for c, f, s in zip(clips, files, sims):
        x = cv.decode(f); q = cv.quality(x); d = len(x) / SR
        r1, _ = cv.compare(c["text"], c["nghe"])
        h2 = a2.get(f, {}).get("text") if a2 else None
        r2 = cv.compare(c["text"], h2)[0] if h2 is not None else None
        why = []
        if d < 3 or d > 15: why.append(f"dài {d:.1f} s (cần 3–15)")
        if q["snrDb"] < 25: why.append(f"SNR {q['snrDb']} dB")
        if q["clipPercent"] > 0.05: why.append("vỡ tiếng")
        if max(r1, r2 or 0) < 0.85: why.append(f"lời lệch (khớp {r1}/{r2})")
        if s is not None and s < lo: why.append(f"giọng khác thường (giống {s:.3f} < {lo:.3f}) — có thể người khác/nhiễu")
        rows.append({**c, "giay": round(d, 2), "snrDb": q["snrDb"], "khopVietASR": r2, "giong": None if s is None else round(s, 3), "loi": why})
        if not why:
            ok.append(c); total += d
    with open(os.path.join(a.dataset, "metadata.csv"), "w", encoding="utf-8", newline="\n") as fh:
        for c in ok:
            fh.write(f"{c['file_name']}|{c['text']}\n")
    rep = {"clipDat": len(ok), "clipLoi": len(rows) - len(ok), "phut": round(total / 60, 1), "khuyenNghi": "10–30 phút, 100–300 câu khác nhau", "rows": rows}
    json.dump(rep, open(os.path.join(a.dataset, "bao-cao.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Đạt {len(ok)}/{len(rows)} clip, {rep['phut']} phút → metadata.csv. "
          + ("ĐỦ dữ liệu theo khuyến nghị." if total >= 600 and len(ok) >= 100 else "CHƯA đủ (cần ≥ 10 phút và ≥ 100 câu)."))
    for r in rows:
        if r["loi"]:
            print(f"  ✗ {r['file_name']} (câu {r['line']}): {'; '.join(r['loi'])}")


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("cut"); c.add_argument("--audio", action="append", required=True); c.add_argument("--script", default=os.path.join(HERE, "KICH-BAN-THU-AM.txt")); c.add_argument("--out", required=True)
    c = sub.add_parser("check"); c.add_argument("--dataset", required=True)
    a = p.parse_args()
    {"cut": cmd_cut, "check": cmd_check}[a.cmd](a)


if __name__ == "__main__":
    main()
