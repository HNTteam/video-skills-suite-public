#!/usr/bin/env python3
"""So hai bộ giọng đọc cùng các câu (trước/sau, hoặc VieNeu/ZONOS): đo bằng 2 bộ nhận dạng + độ giống giọng + nhịp,
và tạo bộ NGHE MÙ (X/Y đảo ngẫu nhiên từng câu, khoá giải ở file riêng).

  python scripts/voice-ab.py --sentences <6-cau.txt> --a <thư mục A> --b <thư mục B> --ref <ref.wav> --out <thư mục> [--names "Trước,Sau"]

Mỗi thư mục chứa cau-1.wav … cau-N.wav. Kết quả: <out>/bang-so-sanh.json + .md, <out>/nghe-mu/cau-N-X.wav / -Y.wav, <out>/nghe-mu/KHOA.json
Lưu ý: độ giống giọng đo bằng bộ mã hoá của VieNeu → có thể thiên vị giọng do VieNeu đọc; không dùng một mình để quyết.
"""
import argparse
import importlib.util
import json
import os
import random
import shutil
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
CV = os.path.join(HERE, "..", "07-audio-media-render", "vieneu-tts-voice", "scripts", "clone-voice.py")
spec = importlib.util.spec_from_file_location("cv", CV)
cv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cv)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    p = argparse.ArgumentParser()
    p.add_argument("--sentences", required=True); p.add_argument("--a", required=True); p.add_argument("--b", required=True)
    p.add_argument("--ref"); p.add_argument("--out", required=True); p.add_argument("--names", default="A,B"); p.add_argument("--seed", type=int, default=7)
    a = p.parse_args()
    sents = [l.strip() for l in open(a.sentences, encoding="utf-8") if l.strip()]
    names = a.names.split(",")
    os.makedirs(a.out, exist_ok=True)
    files = {k: [os.path.join(d, f"cau-{i}.wav") for i in range(1, len(sents) + 1)] for k, d in zip(names, (a.a, a.b))}
    allf = [f for v in files.values() for f in v if os.path.exists(f)]
    asr2 = cv.run_asr2(allf, work=a.out) or {}
    emb = cv.run_tts([], embed=allf + ([a.ref] if a.ref else []), work=a.out)["emb"] if a.ref else {}
    ref_emb = emb.get(a.ref) if a.ref else None
    table = {k: [] for k in names}
    for k in names:
        for i, (s, f) in enumerate(zip(sents, files[k]), 1):
            if not os.path.exists(f):
                table[k].append({"cau": i, "thieu": True}); continue
            h1 = " ".join(x.text.strip() for x in cv.transcribe(f))
            h2 = asr2.get(f, {}).get("text") if asr2 else None
            r1, _ = cv.compare(s, h1)
            r2 = cv.compare(s, h2)[0] if h2 is not None else None
            fm = cv.form_metrics(f, s)
            table[k].append({"cau": i, "khopWhisper": r1, "khopVietASR": r2, "giong": None if ref_emb is None else round(cv.cosine(emb.get(f), ref_emb) or 0, 3),
                             "nhip": fm["pace"], "ngatDaiNhat": fm["maxPause"], "nghe": h1, "ngheVietASR": h2, "giay": round(len(cv.decode(f)) / 16000, 2)})
    summ = {}
    for k in names:
        ok = [r for r in table[k] if not r.get("thieu")]
        g = [r["giong"] for r in ok if r["giong"] is not None]
        summ[k] = {"khopWhisperTB": round(float(np.mean([r["khopWhisper"] for r in ok])), 3) if ok else None,
                   "khopVietASRTB": round(float(np.mean([r["khopVietASR"] for r in ok if r["khopVietASR"] is not None])), 3) if ok and asr2 else None,
                   "cauDatCa2": sum(1 for r in ok if r["khopWhisper"] >= 0.85 and (r["khopVietASR"] is None or r["khopVietASR"] >= 0.85)),
                   "giongTB": round(float(np.mean(g)), 3) if g else None}
    # nghe mù
    rnd = random.Random(a.seed)
    blind = os.path.join(a.out, "nghe-mu"); os.makedirs(blind, exist_ok=True)
    key = {}
    for i in range(1, len(sents) + 1):
        pair = names[:]; rnd.shuffle(pair)
        for lab, k in zip(("X", "Y"), pair):
            src = files[k][i - 1]
            if os.path.exists(src):
                shutil.copyfile(src, os.path.join(blind, f"cau-{i}-{lab}.wav"))
        key[f"cau-{i}"] = {"X": pair[0], "Y": pair[1]}
    json.dump(key, open(os.path.join(blind, "KHOA.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"cau": sents, "tongKet": summ, "chiTiet": table}, open(os.path.join(a.out, "bang-so-sanh.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    md = ["| Câu | " + " | ".join(f"{k}: Whisper / VietASR / giống" for k in names) + " |", "|---|" + "---|" * len(names)]
    for i, s in enumerate(sents):
        cells = []
        for k in names:
            r = table[k][i]
            v2 = "" if r.get("khopVietASR") is None else f"{r['khopVietASR']:.2f}"
            cells.append("thiếu" if r.get("thieu") else f"{r['khopWhisper']:.2f} / {v2} / {'' if r['giong'] is None else r['giong']}")
        md.append(f"| {i + 1}. {s} | " + " | ".join(cells) + " |")
    md.append("")
    for k in names:
        md.append(f"- **{k}**: khớp Whisper TB {summ[k]['khopWhisperTB']}, VietASR TB {summ[k]['khopVietASRTB']}, đạt cả 2 bộ: {summ[k]['cauDatCa2']}/{len(sents)} câu, giống giọng TB {summ[k]['giongTB']}")
    open(os.path.join(a.out, "bang-so-sanh.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
    print("\n".join(md))


if __name__ == "__main__":
    main()
