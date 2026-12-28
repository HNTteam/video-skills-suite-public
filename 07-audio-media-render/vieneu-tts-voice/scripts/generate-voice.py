#!/usr/bin/env python3
"""
Generate 48kHz Vietnamese voiceover using VieNeu-TTS v3 Turbo (offline CPU/GPU).
Supports 25 built-in preset voices or instant 3-8s voice cloning from studio-library/voices/.
"""
import argparse
import os
import sys


def main():
    parser = argparse.ArgumentParser(description="Synthesize Vietnamese voiceover via VieNeu-TTS")
    parser.add_argument("--text", help="Inline text to synthesize")
    parser.add_argument("--text-file", help="Path to UTF-8 text/markdown script file")
    parser.add_argument("--voice", default="Phạm Tuyên", help="Built-in preset voice name")
    parser.add_argument("--ref-audio", help="Optional 3-8s reference WAV/MP3 for instant voice cloning")
    parser.add_argument("--ref-text", help="Exact transcript of --ref-audio (recommended for cloning)")
    parser.add_argument("--out", required=True, help="Output WAV path (e.g. 03-audio-voice/voice.wav)")
    parser.add_argument("--list-voices", action="store_true", help="List available built-in preset voices")
    args = parser.parse_args()

    try:
        from vieneu import Vieneu
    except ImportError:
        print("Error: 'vieneu' is not installed. Run: pip install vieneu", file=sys.stderr)
        sys.exit(1)

    tts = Vieneu()

    if args.list_voices:
        for label, vid in tts.list_preset_voices():
            print(f" - {label} ({vid})")
        return

    text = args.text
    if args.text_file:
        with open(args.text_file, "r", encoding="utf-8") as f:
            lines = [ln.strip() for ln in f.readlines() if ln.strip() and not ln.strip().startswith("#")]
            text = " ".join(lines)

    if not text:
        print("Error: Provide --text or --text-file", file=sys.stderr)
        sys.exit(1)

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)

    if args.ref_audio:
        audio = tts.infer(text, ref_audio=args.ref_audio, ref_text=args.ref_text or "")
    else:
        audio = tts.infer(text, voice=args.voice)

    tts.save(audio, args.out)
    print(f"Saved 48kHz voiceover -> {os.path.abspath(args.out)}")


if __name__ == "__main__":
    main()
