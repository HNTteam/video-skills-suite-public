#!/usr/bin/env python3
"""Bộ nhận dạng thứ hai (VietASR, Apache-2.0, chạy CPU, mô hình nằm sẵn trong gói) — chạy bằng venv riêng:

  <.tools/viet-asr-0.1.0>/Scripts/python.exe -I asr_worker.py <list.json> <result.json>

list.json: ["a.wav", ...]  →  result.json: {"a.wav": {"text": "...", "words": [{"w","start","end"}]}}
  ... asr_worker.py --serve      tiến trình thường trực cho voice.py: mỗi dòng vào là một đường dẫn wav, mỗi dòng ra là JSON kết quả.
Không lên mạng (VIETASR_OFFLINE=1).
"""
import json
import os
import subprocess
import sys

import numpy as np


def load16k(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def main():
    os.environ.setdefault("VIETASR_OFFLINE", "1")
    try:
        sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    import vietasr
    p = vietasr.Pipeline.new().add("vietasr", {"emit_words": True}).build()

    def one(f):
        try:
            r = p.transcribe(load16k(f), sample_rate=16000.0)
            words = [{"w": w.get("word", ""), "start": w.get("start"), "end": w.get("end")} for s in (r.segments or []) for w in (s.get("words") or [])]
            return {"text": r.text or "", "words": words}
        except Exception as ex:
            return {"text": "", "words": [], "error": str(ex)}
    if sys.argv[1] == "--serve":
        sys.stdin.reconfigure(encoding="utf-8")
        print(json.dumps({"ready": True}), flush=True)
        for line in sys.stdin:
            if line.strip(): print(json.dumps(one(line.strip()), ensure_ascii=False), flush=True)
        return
    files = json.load(open(sys.argv[1], encoding="utf-8"))
    json.dump({f: one(f) for f in files}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
