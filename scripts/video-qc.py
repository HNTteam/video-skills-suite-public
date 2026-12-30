#!/usr/bin/env python3
"""Kiểm tra video trước khi gửi khách (ý tưởng từ blotato/contentskills · skills/quality-check, MIT; viết lại cho dây chuyền này).

  python scripts/video-qc.py --video <rendered.mp4> [--clean <clean-picture.mp4>] [--script <voice-script.txt>] [--out <thư mục>] [--no-listen]

Đo: (1) vùng an toàn: phụ đề, logo bị giao diện TikTok/Reels/Shorts che; (2) phụ đề đè lên hình; (3) khung đen, hình đứng;
(4) khoảng lặng, âm lượng, vỡ tiếng; (5) nghe lại BẢN TRỘN CUỐI rồi so với kịch bản.
Phụ đề đo bằng cách trừ bản "hình sạch" (cùng khung, không phụ đề) nên không cần OCR; thiếu --clean thì bỏ qua (1) phần phụ đề và (2).
Ra: qc-video.json + qc-video.jpg (khung có kẻ vùng an toàn để nhìn bằng mắt). Mã thoát: 0 đạt/cảnh báo, 3 có mục CHƯA ĐẠT.
Tiêu đề và chữ trong đạo cụ KHÔNG đo tự động: phải nhìn qc-video.jpg.
"""
import argparse, difflib, importlib.util, json, os, re, subprocess, sys, threading
import numpy as np

SAFE = dict(top=220, bottom=1920 - 450, left=64, right=1080 - 64, right_low=945, low_y=1160)  # trên khung 1080x1920
W, H, FPS = 270, 480, 5
K = 1080 / W
HERE = os.path.dirname(os.path.abspath(__file__))


def ff(args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True)


def frames(path):
    b = ff(["-v", "error", "-i", path, "-an", "-vf", f"fps={FPS},scale={W}:{H}:flags=area:in_range=auto:out_range=pc,format=gray", "-f", "rawvideo", "-"]).stdout
    return np.frombuffer(b, np.uint8).reshape(-1, H, W)


def bbox(m, min_px=12):
    if m.sum() < min_px:
        return None
    ys, xs = np.where(m.sum(1) >= 2)[0], np.where(m.sum(0) >= 2)[0]
    return None if not len(ys) or not len(xs) else [int(xs[0] * K), int(ys[0] * K), int((xs[-1] + 1) * K), int((ys[-1] + 1) * K)]


def outside(b):
    """Tên các mép bị lấn + số px lấn nhiều nhất."""
    r = {"mép trên": SAFE["top"] - b[1], "mép dưới": b[3] - SAFE["bottom"], "mép trái": SAFE["left"] - b[0],
         "mép phải": b[2] - (SAFE["right_low"] if b[3] > SAFE["low_y"] else SAFE["right"])}
    return {k: v for k, v in r.items() if v > 6}


def runs(ts, gap=0.45):
    out = []
    for t in ts:
        if out and t - out[-1][1] <= gap: out[-1][1] = t
        else: out.append([t, t])
    return [[round(a, 1), round(b + 1 / FPS, 1)] for a, b in out]


def cv():
    p = os.path.join(HERE, "..", "07-audio-media-render", "vieneu-tts-voice", "scripts", "clone-voice.py")
    s = importlib.util.spec_from_file_location("clone_voice", p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
    return m


def compare_words(m, script, segments):
    # Align against independent ASR. Never substitute script tokens for unheard words.
    a, b, tm = m.norm(script).split(), [], []
    for seg in segments:
        # Normalize a whole phrase for Vietnamese compound numbers, then locate it in time.
        tokens = m.norm(seg.text).split()
        b.extend(tokens)
        words = seg.words or []
        tm.extend(words[min(len(words)-1, round(i * len(words) / len(tokens)))].start if words else seg.start
                  for i in range(len(tokens)))
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    diff = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op != "equal":
            diff.append({"kichBan": " ".join(a[i1:i2]), "ngheRa": " ".join(b[j1:j2]),
                         "quanh": round(tm[min(j1, len(tm) - 1)], 1) if tm else None, "soTu": max(i2-i1, j2-j1)})
    same = sum(n.size for n in sm.get_matching_blocks())
    return dict(khop=round(same / max(1, len(a), len(b)), 3),
                lech=sorted(diff, key=lambda d: -d["soTu"])[:15])


def listen(video, script, res, model="auto"):
    try:
        m = cv()
        from faster_whisper import WhisperModel
        x = m.decode(video)
        opts = dict(device="cpu", compute_type="int8", cpu_threads=max(2, (os.cpu_count() or 4) // 2))
        if model == "auto":
            # Prefer a cached medium model. No extra model downloads for an existing installation.
            try:
                w = WhisperModel("medium", local_files_only=True, **opts)
                model = "medium"
            except (OSError, ValueError, RuntimeError):
                model = "small"
                w = WhisperModel(model, **opts)
        else:
            w = WhisperModel(model, **opts)
        segs = w.transcribe(x, language="vi", beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0]
        res.update(model=model, **compare_words(m, script, segs))
    except Exception as e:
        res["loi"] = str(e)


def main():
    for s in (sys.stdout, sys.stderr): s.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(); p.add_argument("--video", required=True); p.add_argument("--clean"); p.add_argument("--script"); p.add_argument("--out", default="."); p.add_argument("--no-listen", action="store_true")
    p.add_argument("--model", default="auto", choices=["auto", "tiny", "base", "small", "medium", "large-v3"])
    a = p.parse_args(); os.makedirs(a.out, exist_ok=True); items = []
    add = lambda lv, name, msg, fix="", at=None: items.append({"muc": lv, "ten": name, "noiDung": msg, "cachSua": fix, **({"luc": at} if at else {})})
    heard, au, pic, store = {}, {}, {}, {}
    script = open(a.script, encoding="utf-8").read() if a.script and os.path.exists(a.script) else ""

    def audio():
        t = ff(["-i", a.video, "-vn", "-af", "silencedetect=n=-45dB:d=1.5,ebur128=peak=true", "-f", "null", "-"]).stderr.decode("utf8", "ignore")
        au["lang"] = [[round(float(x), 1), round(float(y), 1)] for x, y in zip(re.findall(r"silence_start: ([\d.]+)", t), re.findall(r"silence_end: ([\d.]+)", t))]
        g = lambda r: float(re.findall(r, t)[-1]) if re.findall(r, t) else None
        au["lufs"], au["peak"] = g(r"I:\s+(-?[\d.]+) LUFS"), g(r"Peak:\s+(-?[\d.]+) dBFS")

    def picture():
        # Blackdetect's default can mark a whole title on a navy background as black.
        # Keep those candidates for review. Only block on a near-empty, black image.
        filters = ("scale=180:-2:in_range=auto:out_range=tv,format=yuv420p,"
                   "blackdetect@dark=d=0.05:pix_th=0.06,"
                   "blackdetect@blank=d=0.05:pix_th=0.04:pic_th=0.999,"
                   "freezedetect=n=0.0008:d=2")
        result = ff(["-i", a.video, "-an", "-vf", filters, "-f", "null", "-"])
        if result.returncode:
            raise RuntimeError(result.stderr.decode("utf8", "ignore")[-800:])
        t = result.stderr.decode("utf8", "ignore")
        for key, tag in (("den", "blank"), ("toi", "dark")):
            pic[key] = [float(x) for x in re.findall(r"blackdetect@" + tag + r"[^\n]*?black_start:([\d.]+)", t)]
        pic["dung"] = [float(x) for x in re.findall(r"freeze_start: ([\d.]+)", t)]

    th = [threading.Thread(target=f) for f in (audio, picture, lambda: store.update(v=frames(a.video)))]
    if a.clean and os.path.exists(a.clean): th.append(threading.Thread(target=lambda: store.update(c=frames(a.clean))))
    if script and not a.no_listen: th.append(threading.Thread(target=listen, args=(a.video, script, heard, a.model)))
    [t.start() for t in th]; [t.join() for t in th]

    if not len(store.get("v", [])) or not pic or not au:
        raise RuntimeError("Không đọc được video hoặc không hoàn tất phép đo")
    V = store["v"]; n = len(V)
    # lớp đứng yên suốt video (logo, tên kênh): điểm ảnh gần như không đổi ở ≥ 88% số khung
    S = V[:: max(1, n // 90)].astype(np.int16); med = np.median(S, 0); st = (np.abs(S - med) < 9).mean(0) > .88
    st[:, :3] = st[:, -3:] = False; logo = None
    if st.mean() < .04:  # ít bối cảnh thì nền cũng đứng yên, không tách được logo → bỏ qua, xem bằng mắt
        from scipy import ndimage
        lab, k = ndimage.label(ndimage.binary_dilation(st, iterations=3))
        if k: logo = bbox(st & (lab == 1 + int(np.argmax(ndimage.sum(st, lab, range(1, k + 1))))), 30)
        if logo:
            o = outside(logo)
            if o: add("CẢNH BÁO", "logo-vung-an-toan", f"Logo/lớp cố định ở {logo} lấn {', '.join(f'{k} {v} px' for k, v in o.items())}", "Dời lớp cố định vào trong vùng an toàn")
    caps = [None] * n
    if "c" in store:
        C = store["c"]; m = min(n, len(C)); bad, hit, worst = [], [], {}
        for i in range(m):
            d = np.abs(V[i].astype(np.int16) - C[i]) > 45
            b = caps[i] = bbox(d, 25)
            if not b: continue
            o = outside(b)
            if o:
                bad.append(i / FPS)
                for k, v in o.items(): worst[k] = max(worst.get(k, 0), v)
            y0, y1, x0, x1 = int(b[1] / K), int(b[3] / K), int(b[0] / K), int(b[2] / K); q = C[i][y0:y1, x0:x1].astype(np.int16)
            if q.shape[0] > 3 and q.shape[1] > 3 and ((np.abs(np.diff(q, axis=1))[:-1] > 28) | (np.abs(np.diff(q, axis=0))[:, :-1] > 28)).mean() > .12: hit.append(i / FPS)
        nc = sum(b is not None for b in caps)
        if not nc: add("CẢNH BÁO", "phu-de", "Không thấy phụ đề nào (hai bản hình giống hệt)")
        if bad: add("CHƯA ĐẠT" if len(bad) > .05 * nc else "CẢNH BÁO", "phu-de-vung-an-toan", f"{len(bad) * 100 // nc}% thời gian có phụ đề bị lấn: {', '.join(f'{k} tới {v} px' for k, v in worst.items())}", "Dời phụ đề vào vùng an toàn hoặc thu ngắn cụm chữ", runs(bad)[:6])
        r = [x for x in runs(hit) if x[1] - x[0] >= .6]
        if r: add("CẢNH BÁO", "phu-de-de-hinh", f"{len(r)} đoạn phụ đề nằm trên vùng hình nhiều chi tiết", "Dời đạo cụ/nhân vật khỏi dải phụ đề", r[:8])
    else: add("CẢNH BÁO", "phu-de", "Chưa có bản hình sạch nên chưa đo vị trí phụ đề")
    if pic["den"]: add("CHƯA ĐẠT", "khung-den", f"{len(pic['den'])} chỗ có khung đen", "Xem lại chỗ nối cảnh", pic["den"][:8])
    elif pic["toi"]: add("CẢNH BÁO", "nen-toi", "Nền tối chiếm ít nhất 98% khung", "Xem lại chữ và độ tương phản", pic["toi"][:8])
    if pic["dung"]: add("CẢNH BÁO", "hinh-dung", "Hình đứng yên từ 2 giây", "Thêm chuyển động", pic["dung"][:8])
    if au["lufs"] is None: add("CHƯA ĐẠT", "am-thanh", "Video không có tiếng")
    else:
        if au["peak"] is not None and au["peak"] > -0.5: add("CẢNH BÁO", "am-thanh", f"Đỉnh âm {au['peak']} dBFS", "Master sẽ hạ; kiểm tra lại sau master")
        if au["lang"]: add("CẢNH BÁO", "khoang-lang", "Có đoạn lặng từ 1,5 giây", "Rút khoảng nghỉ hoặc để nhạc lấp", au["lang"][:6])
    if heard.get("loi"): add("CHƯA ĐẠT", "nghe-lai", "Chưa nghe lại được: " + heard["loi"])
    elif heard:
        big = [d for d in heard["lech"] if d["soTu"] >= 3]; lv = "CHƯA ĐẠT" if heard["khop"] < .75 else "CẢNH BÁO" if heard["khop"] < .88 or big else None
        if lv: add(lv, "nghe-lai", f"Máy nghe khớp {heard['khop'] * 100:.0f}% số từ kịch bản. Máy có thể nghe nhầm, hãy nghe lại các mốc này", "Đọc lại câu lệch hoặc giảm nhạc/SFX", [f"{d['quanh']}s: «{d['kichBan']}» nghe ra «{d['ngheRa']}»" for d in (big or heard["lech"])[:6]])

    from PIL import Image, ImageDraw
    pick = [int((k + .5) * n / 12) for k in range(12)]; sheet = Image.new("RGB", (6 * 280, 2 * 490), "white"); raw = {}
    for k, i in enumerate(pick):
        b = ff(["-v", "error", "-ss", str(i / FPS), "-i", a.video, "-frames:v", "1", "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]).stdout
        im = Image.frombytes("RGB", (W, H), b); g = ImageDraw.Draw(im, "RGBA"); s = {k2: v / K for k2, v in SAFE.items()}
        for r in ((0, 0, W, s["top"]), (0, s["bottom"], W, H), (0, s["top"], s["left"], s["bottom"]), (s["right"], s["top"], W, s["low_y"]), (s["right_low"], s["low_y"], W, s["bottom"])): g.rectangle(r, fill=(255, 0, 0, 60))
        for bb, c in ((caps[i], (255, 230, 0)), (logo, (0, 255, 120))):
            if bb: g.rectangle([v / K for v in bb], outline=c, width=2)
        g.text((6, H - 16), f"{i / FPS:.1f}s", fill="white"); sheet.paste(im, ((k % 6) * 280 + 5, (k // 6) * 490 + 5))
    sheet.save(os.path.join(a.out, "qc-video.jpg"), quality=88)
    fail = [x for x in items if x["muc"] == "CHƯA ĐẠT"]; verdict = "CHƯA ĐẠT" if fail else "CÓ CẢNH BÁO" if items else "ĐẠT"
    json.dump({"ketLuan": verdict, "video": os.path.abspath(a.video), "vungAnToan": SAFE, "amThanh": au, "logo": logo, "ngheLai": heard, "muc": items}, open(os.path.join(a.out, "qc-video.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"[video-qc] {verdict}")
    for x in items: print(f"  {x['muc']} · {x['ten']}: {x['noiDung']}" + (f" | {x['luc']}" if x.get("luc") else "") + (f" → {x['cachSua']}" if x["cachSua"] else ""))
    sys.exit(3 if fail else 0)


if __name__ == "__main__":
    main()
