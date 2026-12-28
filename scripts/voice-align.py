#!/usr/bin/env python3
"""
Lấy mốc thời gian TỪNG TỪ (mili-giây) từ file giọng đọc bằng faster-whisper.

  python scripts/voice-align.py --audio projects/<du-an>/03-audio-voice/voice.wav \
      --out projects/<du-an>/03-audio-voice/words.json [--model small] [--lang vi]

Đầu ra words.json:
  { "audio": "...", "durationSec": 41.23, "language": "vi",
    "words": [ { "w": "Đừng", "start": 0.12, "end": 0.38, "p": 0.97 }, ... ] }

Không chỉnh tốc độ/nén giọng (cấm atempo) — script chỉ ĐỌC file, không sửa.
Cài: pip install faster-whisper   (CPU chạy được; có GPU thì thêm --device cuda)
"""
import argparse
import json
import sys


def main():
    for st in (sys.stdout, sys.stderr):  # console Windows (cp1252) không in được tiếng Việt
        try:
            st.reconfigure(encoding="utf-8")
        except Exception:
            pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", default="small", help="tiny|base|small|medium|large-v3 (vi nên dùng small trở lên)")
    ap.add_argument("--lang", default="vi")
    ap.add_argument("--device", default="auto")
    ap.add_argument("--prompt", default=None, help="Kịch bản/thuật ngữ gợi ý để nhận đúng chính tả")
    a = ap.parse_args()

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("[voice-align] Thiếu faster-whisper. Chạy: pip install faster-whisper", file=sys.stderr)
        sys.exit(3)

    # Giải mã bằng ffmpeg của dây chuyền (16 kHz mono float32) thay vì PyAV: faster-whisper 1.2.x gọi
    # av.open(metadata_errors=...) mà PyAV ≥ 15 đã bỏ → lỗi TypeError trên máy cài bản av mới.
    import subprocess
    import numpy as np
    dec = subprocess.run(["ffmpeg", "-v", "error", "-i", a.audio, "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"], capture_output=True)
    if dec.returncode != 0:
        print("[voice-align] ffmpeg không đọc được file giọng: " + dec.stderr.decode("utf-8", "replace")[:300], file=sys.stderr)
        sys.exit(4)
    audio = np.frombuffer(dec.stdout, dtype=np.float32)

    device = a.device
    if device == "auto":
        # GPU nhỏ (≤ 4 GB) hoặc thiếu cuDNN/cuBLAS của CUDA 12 hay làm ctranslate2 lỗi giữa chừng → mặc định CPU int8.
        # Muốn dùng GPU: --device cuda (cần NVIDIA ≥ 4 GB VRAM + cuDNN 9/cuBLAS 12).
        device = "cpu"
    compute = "int8" if device == "cpu" else "int8_float16"
    model = WhisperModel(a.model, device=device, compute_type=compute, cpu_threads=0)
    segments, info = model.transcribe(
        audio,
        language=a.lang,
        word_timestamps=True,
        vad_filter=True,
        initial_prompt=(a.prompt[:800] if a.prompt else None),
        beam_size=5,
    )
    words = []
    for seg in segments:
        for w in seg.words or []:
            t = w.word.strip()
            if not t:
                continue
            words.append({"w": t, "start": round(w.start, 3), "end": round(w.end, 3), "p": round(w.probability, 3)})
    out = {
        "audio": a.audio,
        "device": device,
        "durationSec": round(info.duration, 3),
        "language": info.language,
        "model": a.model,
        "words": words,
    }
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"[voice-align] {len(words)} từ, {info.duration:.2f}s -> {a.out}")


if __name__ == "__main__":
    main()
