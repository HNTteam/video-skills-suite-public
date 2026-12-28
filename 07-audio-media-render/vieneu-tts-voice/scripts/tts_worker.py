#!/usr/bin/env python3
"""Tiến trình đọc TTS cho clone-voice.py — chạy bằng Python có VieNeu (bản hệ thống hoặc venv thử bản mới).

  python tts_worker.py <jobs.json> <result.json>

jobs.json: {"engine": "vieneu", "ref": "<ref.wav>"|null, "voice": "<giọng có sẵn>"|null,
            "jobs": [{"text", "out", "seed", "text_overrides", "phoneme_dict"}], "embed": ["<wav>", ...]}
result.json: {"version", "seconds", "outs": [...], "emb": {"<wav>": [..192..]}}
Embedding = bộ mã hoá giọng của chính VieNeu (encode_reference) — dùng đo độ giống giọng, không gửi đi đâu.
"""
import json
import sys
import time

import numpy as np


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    import vieneu
    from vieneu import Vieneu
    from importlib.metadata import version
    tts = Vieneu()
    t0 = time.time()
    outs = []
    voice = tts.get_preset_voice(job["voice"]) if job.get("voice") else None
    if job.get("voice_blend"):  # giọng MỚI = trộn đặc trưng giọng của vài giọng có sẵn: [{"name": "Adam bựa", "w": 0.6, "codes": true}, ...]
        parts = [(tts.get_preset_voice(b["name"]), float(b.get("w", 1))) for b in job["voice_blend"]]
        base = next((v for (v, _), b in zip(parts, job["voice_blend"]) if b.get("codes")), parts[0][0])
        e = sum(w * np.asarray(v["speaker_emb"], dtype=np.float32) / np.linalg.norm(v["speaker_emb"]) for v, w in parts)
        voice = {**base, "speaker_emb": (e / np.linalg.norm(e) * np.linalg.norm(base["speaker_emb"])).astype(np.float32)}
    for j in job.get("jobs", []):
        np.random.seed(int(j.get("seed", 0)) % (2**32))  # bộ lấy mẫu ONNX của VieNeu dùng np.random → cùng seed = cùng bản đọc
        kw = {}
        if j.get("text_overrides"):
            kw["text_overrides"] = j["text_overrides"]
        if j.get("phoneme_dict"):
            kw["phoneme_dict"] = j["phoneme_dict"]
        t = time.time()
        if voice is not None:
            audio = tts.infer(j["text"], voice=voice, **kw)
        else:
            audio = tts.infer(j["text"], ref_audio=job["ref"], **kw)
        tts.save(audio, j["out"])
        outs.append({"out": j["out"], "seconds": round(time.time() - t, 2)})
    emb = {}
    for w in job.get("embed", []):
        try:
            e, _ = tts.encode_reference(w, denoise=False)
            emb[w] = np.asarray(e, dtype=np.float32).reshape(-1).tolist()
        except Exception as ex:  # file quá ngắn…
            emb[w] = None
            print(f"embed lỗi {w}: {ex}", file=sys.stderr)
    json.dump({"version": version("vieneu"), "seconds": round(time.time() - t0, 1), "outs": outs, "emb": emb},
              open(sys.argv[2], "w", encoding="utf-8"))


if __name__ == "__main__":
    main()
