#!/usr/bin/env python3
"""Lệnh CŨ cho kịch bản nhiều nhân vật (giữ để dự án cũ trộn lại được). Việc mới dùng `npm run voice` (voice.py).
Từ 4.6.1 chỉ còn VieNeu đọc mới; bản OmniVoice / ZONOS3 đã đọc sẵn trong dự án vẫn được `mix` chọn và ghép như trước.

  python duo-voice.py omni|zonos ...                                   ĐÃ GỠ (4.6.1) — báo lệnh thay thế
  python duo-voice.py vieneu --cast <cast.json> --work <thư mục>      VieNeu đọc (bỏ qua câu đã có "vieneu" trong cast)
  python duo-voice.py mix    --cast <cast.json> --work <thư mục> --out <voice.wav> [--bias 0.0] [--engines vieneu,omni,zonos]

cast.json: {"voices": {"cau": {"preset": "Hải Đăng", "ref": "<wav 3–10 s>", "refText": "<lời đúng>"}, ...}, "takes": 2,
            "lines": [{"who": "cau", "text": "Lời đúng từng chữ.", "tag": "[thở dài]"?, "gap": 0.4, "scene": 1?, "vieneu": ["<bản đã chọn>.wav"]?, "force": "vieneu|omni"?}]}
Chọn: đọc đúng lời là điều kiện trước (không kém bản kia quá 0,04 và không vỡ tiếng), rồi mới tới diễn cảm + giống giọng.
Âm sắc câu OmniVoice được nắn (EQ ±6 dB) theo giọng VieNeu của cùng nhân vật để hai bộ nghe liền nhau. Không atempo, không đổi cao độ.
Ra: voice.wav, speakers.json, duo-report.json và voice.wav.license.json (trọng số OmniVoice là CC-BY-NC).

Lớp diễn cảm (4.6, tuỳ chọn — câu không có "camXuc" chạy y như cũ):
  python duo-voice.py refs --cast <cast.json> --work <thư mục>   tạo mẫu cảm xúc RIÊNG cho từng nhân vật từ chính giọng của nó
  - Mỗi câu thêm "camXuc": vui | mỉa | tỉnh bơ | hoảng | bực | ngạc nhiên | thì thầm | buồn | hỏi | giải thích (xem EMO).
  - Mỗi cảm xúc → thẻ đọc, dấu câu khi đọc (lời phụ đề giữ nguyên), mẫu cảm xúc của nhân vật, độ to, khoảng nghỉ,
    chen lời (gối đầu vài phần mười giây khi giành lời). "gap" ghi tay trong câu vẫn được ưu tiên.
  - Chọn bản: đúng lời trước, rồi mới tới hợp cảm xúc (dải cao độ + độ nhấn gần mục tiêu của cảm xúc) và giống giọng.
  - Giọng nhân vật: "preset" (giọng có sẵn của VieNeu) hoặc "blend": [{"name": "...", "w": 0.6, "codes": true}, ...]
    (trộn đặc trưng của vài giọng có sẵn → giọng mới). "ref" chưa có thì `refs` tự đọc một câu mẫu để làm.
  - Mẫu cảm xúc chỉ được làm từ giọng của chính nhân vật (preset/blend). Không dùng giọng người khác làm mẫu.

Vùng giọng + kiểm mối nối (4.6, tuỳ chọn):
  - "vung": "bac" | "nam" | "trung" trong cast.json → mọi giọng có sẵn (kể cả từng giọng trong "blend") phải đúng vùng đó
    (theo bảng giọng của VieNeu); sai vùng thì dừng. "bac" còn đổi câu mẫu cảm xúc sang lời chuẩn miền Bắc.
  - "text_overrides" / "phoneme_dict" trong cast.json: sửa cách đọc từ hay sai (gửi cho VieNeu).
  - Câu có camXuc: chỉ gối lời khi câu sau mở bằng thán từ (ơ, à, ừ, ê, này, ối…); độ to cảm xúc của một nhân vật
    đổi tối đa 4 dB giữa hai câu liền (trừ thì thầm); bản lệch giọng xa hơn 0,1 so với bản VieNeu tốt nhất bị loại;
    nền phòng rất nhỏ (-66 dBFS) liên tục để chỗ nối không bị "tắt hẳn rồi bật".
  - Tính cách từng giọng (tuỳ chọn, trong "voices"): "mauCamXuc" {cảm xúc: câu mẫu riêng}, "tamNhan" (nhân dải cao độ mục tiêu),
    "nhipNghi" (nhân khoảng nghỉ trước câu của nhân vật), "mauGiongToiThieu" (độ giống tối thiểu của mẫu cảm xúc, mặc định 0.75).
  - mix --cao-do: chọn bản bằng cả cao độ từng chữ và tên riêng ("tenRieng": ["Cung", "Cầu"] trong cast) — tên đọc sai bị trừ nặng.
  - mix luôn ghi "kiemNoi" (mối nối: cụt đầu/cuối, tiếng tách, chồng lời, nhảy độ to, lệch âm sắc, nghỉ quá dài)
    và "kiemThanh" (sai thanh, sai -n/-ng, -t/-c, l/n theo cả hai bộ nhận dạng) vào duo-report.json.
"""
import argparse, importlib.util, json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("cv", os.path.join(HERE, "clone-voice.py")); cv = importlib.util.module_from_spec(_s); _s.loader.exec_module(cv)
SR = 48000

# tam = dải cao độ (nửa cung, p10–p90) mong muốn, đo bằng pYIN; gap = nghỉ trước câu khi đổi người nói (đã trừ ~0,14 s đệm đầu/cuối của mỗi câu);
# chen = gối đầu (s). Gap/tam đặt theo cách diễn đo ở video mẫu (đổi lượt trung vị 0,24 s, gần 1/3 lượt nối liền).
EMO = {
    "vui":        {"tag": "[cười]",       "dau": "!",   "dB": 1.0,  "gap": .20, "tam": (9, 15)},
    "mỉa":        {"tag": None,           "dau": ".",   "dB": -1.0, "gap": .35, "tam": (5, 10)},
    "tỉnh bơ":    {"tag": None,           "dau": ".",   "dB": -1.5, "gap": .35, "tam": (3, 7)},
    "hoảng":      {"tag": None,           "dau": "!",   "dB": 2.0,  "gap": .08, "chen": .10, "tam": (10, 17)},
    "bực":        {"tag": "[bực]",        "dau": "!",   "dB": 2.5,  "gap": .10, "chen": .08, "tam": (8, 16)},
    "ngạc nhiên": {"tag": "[ngạc nhiên]", "dau": "?!",  "dB": 1.0,  "gap": .12, "tam": (9, 15)},
    "thì thầm":   {"tag": None,           "dau": "...", "dB": -8.0, "gap": .30, "tam": (3, 8)},
    "buồn":       {"tag": "[thở dài]",    "dau": "...", "dB": -2.0, "gap": .45, "tam": (3, 8)},
    "hỏi":        {"tag": None,           "dau": "?",   "dB": 0.0,  "gap": .20, "tam": (5, 12)},
    "ngập ngừng": {"tag": None,           "dau": "...", "dB": -1.0, "gap": .30, "tam": (6, 11)},
    "giải thích": {"tag": None,           "dau": ".",   "dB": 0.0,  "gap": .30, "tam": (5, 10)},
}
# câu mẫu tự viết cho từng cảm xúc (để nhân vật tự đọc ra mẫu cảm xúc của chính nó)
EMO_LINES = {
    "vui": "Ha ha, trời ơi, lời rồi, lời thật rồi nè!", "mỉa": "Ừ, giỏi lắm. Mua đúng đỉnh luôn, không lệch một đồng.",
    "tỉnh bơ": "Ừ. Chuyện đó bình thường mà.", "hoảng": "Chết rồi, chết rồi, giá rơi kìa, làm sao bây giờ!",
    "bực": "Trời ơi, nói hoài mà không chịu nghe gì hết!", "ngạc nhiên": "Ủa, thật hả? Sao lại vậy được?",
    "thì thầm": "Nhỏ nhỏ thôi... đừng để ai nghe thấy nha...", "buồn": "Thôi... lỗ hết rồi. Hôm nay buồn thật.",
    "hỏi": "Vậy giờ mình phải làm sao đây?", "ngập ngừng": "Ờ... thì... chắc là... mình cũng không biết nữa.", "giải thích": "Khi người cần mua đông hơn người bán, thì giá sẽ lên.",
}
BASE_LINE = "Xin chào, hôm nay mình kể bạn nghe chuyện giá cả, chuyện người mua và người bán nha."
# lời chuẩn miền Bắc (cast "vung": "bac")
EMO_LINES_BAC = {
    "vui": "Ha ha, trời ơi, lãi rồi, lãi thật rồi!", "mỉa": "Ừ, giỏi lắm. Mua đúng đỉnh luôn, không lệch một đồng.",
    "tỉnh bơ": "Ừ. Chuyện đó bình thường thôi.", "hoảng": "Chết rồi, chết rồi, giá rơi kìa, làm sao bây giờ!",
    "bực": "Trời ơi, nói mãi mà chẳng chịu nghe gì cả!", "ngạc nhiên": "Ơ, thật à? Sao lại thế được?",
    "thì thầm": "Khẽ thôi... đừng để ai nghe thấy nhé...", "buồn": "Thôi... lỗ hết rồi. Hôm nay buồn thật.",
    "hỏi": "Thế bây giờ mình phải làm sao?", "ngập ngừng": "Ờ... thì... chắc là... mình cũng không biết nữa.", "giải thích": "Khi người cần mua đông hơn người bán, thì giá sẽ lên.",
}
BASE_LINE_BAC = "Xin chào, hôm nay mình kể bạn nghe chuyện giá cả, chuyện người mua và người bán nhé."
VUNG = {"bac": "Bắc", "nam": "Nam", "trung": "Trung"}
# thán từ mở đầu câu: chỉ những câu này mới được gối lời lên câu trước
THAN_TU = ("ơ", "à", "ừ", "ê", "này", "ối", "ôi", "a", "ủa", "hả", "ờ", "ấy", "kìa", "trời", "thôi", "dạ", "vâng", "hừ", "chết")


def lines_for(c):
    return (EMO_LINES_BAC, BASE_LINE_BAC) if c.get("vung") == "bac" else (EMO_LINES, BASE_LINE)


def preset_regions():
    """Vùng của từng giọng có sẵn, đọc từ bảng giọng đi kèm gói vieneu (không cần nạp mô hình)."""
    import importlib.util as iu
    sp = iu.find_spec("vieneu")
    if not sp or not sp.origin: return {}
    f = os.path.join(os.path.dirname(sp.origin), "assets", "voices_v3_turbo.json")
    if not os.path.exists(f): return {}
    return {k: v.get("region") for k, v in json.load(open(f, encoding="utf-8")).get("presets", {}).items()}


def check_region(c, regions=None):
    """cast "vung" → mọi giọng có sẵn (và từng giọng trong blend) phải cùng vùng. Trả danh sách lỗi."""
    want = VUNG.get((c.get("vung") or "").lower())
    if not want: return []
    regions = preset_regions() if regions is None else regions; bad = []
    for who, v in c["voices"].items():
        names = ([v["preset"]] if v.get("preset") else []) + [b["name"] for b in v.get("blend") or []]
        for n in names:
            r = regions.get(n)
            if r is None: bad.append(f"{who}: không rõ vùng của giọng {n!r}")
            elif r != want: bad.append(f"{who}: giọng {n!r} là giọng {r}, cast cần giọng {want}")
    return bad


def starts_with_interjection(text):
    w = cv.norm(cv.strip_tags(text)).split()
    return bool(w) and w[0] in THAN_TU


TONE = {"\u0300": "huyền", "\u0301": "sắc", "\u0309": "hỏi", "\u0303": "ngã", "\u0323": "nặng"}


def tone_split(syl):
    """'người' → ('nguơi', 'huyền'): phần chữ không dấu thanh + tên thanh."""
    import unicodedata as ud
    d = ud.normalize("NFD", syl); t = next((TONE[ch] for ch in d if ch in TONE), "ngang")
    return ud.normalize("NFC", "".join(ch for ch in d if ch not in TONE)), t


def tone_errors(expected, heard):
    """Lỗi phát âm theo bộ nhận dạng: cùng chữ khác thanh; cuối -n/-ng, -t/-c; đầu l/n. Danh sách {chu, nghe, loai}."""
    import difflib
    a, b = cv.norm(cv.strip_tags(expected)).split(), cv.norm(heard or "").split(); out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b).get_opcodes():
        if op != "replace": continue
        for x, y in zip(a[i1:i2], b[j1:j2]):
            (bx, tx), (by, ty) = tone_split(x), tone_split(y)
            if bx == by and tx != ty: out.append({"chu": x, "nghe": y, "loai": f"thanh {tx}→{ty}"})
            elif bx.endswith("ng") and by == bx[:-1] or by.endswith("ng") and bx == by[:-1]: out.append({"chu": x, "nghe": y, "loai": "cuối -n/-ng"})
            elif bx[:-1] == by[:-1] and {bx[-1:], by[-1:]} == {"t", "c"}: out.append({"chu": x, "nghe": y, "loai": "cuối -t/-c"})
            elif bx[1:] == by[1:] and {bx[:1], by[:1]} == {"l", "n"}: out.append({"chu": x, "nghe": y, "loai": "đầu l/n"})
    return out


def pitch_tones(f, text, words=None):
    """Kiểm thanh bằng cao độ: mỗi chữ khớp với từ nghe được (mốc thời gian whisper) → hướng cao độ trong chữ.
    Chỉ bắt lỗi rõ: sắc mà rơi mạnh, huyền/nặng mà vút lên mạnh. Trả (số chữ đã đo, danh sách nghi sai)."""
    import difflib, librosa
    words = words if words is not None else [w for s in cv.transcribe(f, words=True) for w in (s.words or [])]
    x = cv.decode(f); hop = 160
    F, v, pr = librosa.pyin(x, fmin=65, fmax=500, sr=16000, frame_length=1024, hop_length=hop)
    F = np.where(v, F, np.nan); med = np.nanmedian(F) if np.isfinite(F).any() else None
    if med is None: return 0, []
    a = cv.norm(cv.strip_tags(text)).split(); hw = [(cv.norm(w.word), w.start, w.end) for w in words]; b = [h[0] for h in hw]
    n, bad = 0, []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b).get_opcodes():
        if op != "equal": continue
        for k in range(i2 - i1):
            syl, (_, t0, t1) = a[i1 + k], hw[j1 + k]
            seg = F[int(t0 * 16000 / hop): int(t1 * 16000 / hop) + 1]; seg = seg[np.isfinite(seg)]
            if len(seg) < 5: continue
            st = 12 * np.log2(seg / med); q = max(1, len(st) // 3); slope = float(np.median(st[-q:]) - np.median(st[:q])); n += 1
            tone = tone_split(syl)[1]
            if tone == "sắc" and slope < -3 or tone in ("huyền", "nặng") and slope > 3:
                bad.append({"chu": syl, "thanh": tone, "doiCaoDo": round(slope, 1)})
    return n, bad


def join_check(rows, clips, out, sr):
    """Kiểm từng mối nối của bản ghép. rows có start/end/who/text/dB; clips = [(start_mẫu, x)]. Trả danh sách lỗi."""
    probs = []; db = lambda y: 20 * np.log10(np.sqrt((y[np.abs(y) > .01] ** 2).mean()) + 1e-9) if (np.abs(y) > .01).any() else -99
    for k, (r, (s0, x)) in enumerate(zip(rows, clips)):
        n = int(.02 * sr); act = np.sqrt((x[np.abs(x) > .01] ** 2).mean()) if (np.abs(x) > .01).any() else 0
        raw = r.get("_raw")
        if raw is not None and len(raw) > 4 * n:
            if np.sqrt((raw[:n] ** 2).mean()) > .35 * act: probs.append({"cau": r["cau"], "loi": "cụt đầu câu (bản đọc bắt đầu giữa tiếng)"})
            if np.sqrt((raw[-n:] ** 2).mean()) > .35 * act: probs.append({"cau": r["cau"], "loi": "cụt cuối câu (bản đọc dừng giữa tiếng)"})
        e3 = max(2, int(.003 * sr))  # tiếng tách: mép câu không về 0 / nhảy mẫu ở 3 ms đầu, cuối (đo trên chính câu, không lẫn câu gối lời)
        if len(x) > 2 * e3 and (abs(x[0]) > .02 or abs(x[-1]) > .02 or np.abs(np.diff(x[:e3])).max() > .12 or np.abs(np.diff(x[-e3:])).max() > .12):
            probs.append({"cau": r["cau"], "loi": "tiếng tách ở mối nối"})
        if k:
            p = rows[k - 1]; g = r["start"] - p["end"]
            if g < -.02 and not starts_with_interjection(r["text"]): probs.append({"cau": r["cau"], "loi": f"chồng lời {-g:.2f} s mà câu không mở bằng thán từ"})
            if g < -.3: probs.append({"cau": r["cau"], "loi": f"chồng lời quá dài {-g:.2f} s"})
            if g > .9: probs.append({"cau": r["cau"], "loi": f"nghỉ quá dài {g:.2f} s"})
            same = [q for q in rows[:k] if q["who"] == r["who"]]
            if same:
                q = same[-1]; j = rows.index(q)
                d = (db(x) - db(clips[j][1])) - (r.get("dB", 0) - q.get("dB", 0))
                if abs(d) > 4: probs.append({"cau": r["cau"], "loi": f"nhảy độ to {d:+.1f} dB so với câu {q['cau']} cùng nhân vật"})
    return probs


def emo(l):
    e = (l.get("camXuc") or "").strip().lower()
    if e and e not in EMO: sys.exit(f"camXuc lạ: {e!r} — dùng một trong: {', '.join(EMO)}")
    return EMO.get(e)


def spoken(l, with_tag):
    """Lời đưa cho bộ đọc: thẻ + dấu câu theo cảm xúc. Lời phụ đề (l['text']) không đổi."""
    t, e = l["text"].strip(), emo(l); tag = l.get("tag") or (e or {}).get("tag")
    if e and e["dau"] and t[-1:] in ".!?…" and not t.endswith(("...", "?!", "!?")): t = t.rstrip(".!?…") + e["dau"]
    elif e and e["dau"] and t[-1:] not in ".!?…": t += e["dau"]
    return f"{tag} {t}" if tag and with_tag else t


def profile(f):
    """(dải cao độ nửa cung p10–p90, dao động độ to dB) — đo bằng pYIN như khi đo video mẫu (mục tiêu "tam" lấy từ đó)."""
    x = cv.decode(f)
    try:
        import librosa
        f0, vf, vp = librosa.pyin(x, fmin=65, fmax=500, sr=cv.SR_AN, frame_length=1024, hop_length=160); v = f0[vf & (vp > .5)]
        r = np.array([np.sqrt((x[i:i + 400] ** 2).mean() + 1e-12) for i in range(0, max(1, len(x) - 400), 160)]); d = 20 * np.log10(r); d = d[d > d.max() - 30]
        if len(v) >= 6 and len(d) > 5:
            st = 12 * np.log2(v / np.median(v))
            return round(float(np.percentile(st, 90) - np.percentile(st, 10)), 1), round(float(np.percentile(d, 90) - np.percentile(d, 20)), 1)
    except ImportError:
        pass
    f0, en = [], []
    for i in range(0, len(x) - 720, 160):
        w = x[i:i + 720] - x[i:i + 720].mean(); e = float(np.sqrt((w * w).mean()))
        if e < .004: continue
        en.append(20 * np.log10(e)); c = np.fft.irfft(np.abs(np.fft.rfft(w * np.hanning(720), 1440)) ** 2)[:720]; k = 40 + int(c[40:213].argmax())
        if c[k] > .45 * c[0]: f0.append(cv.SR_AN / k)
    if len(f0) < 8: return None
    st = 12 * np.log2(np.array(f0) / np.median(f0)); en = np.array(en)
    return round(float(np.percentile(st, 90) - np.percentile(st, 10)), 1), round(float(np.percentile(en, 90) - np.percentile(en, 20)), 1)


def fit(p, e):
    """0–1: dải cao độ của bản đọc gần dải mục tiêu của cảm xúc tới đâu."""
    if not p or not e: return None
    lo, hi = e["tam"]; r = p[0]
    return round(max(0.0, 1 - (max(lo - r, 0) + max(r - hi, 0)) / 6), 3)


def voice_kw(v):
    return {"voice": v.get("preset"), "blend": v.get("blend")} if (v.get("preset") or v.get("blend")) else {"ref": v["ref"]}


def load(path):
    c = json.load(open(path, encoding="utf-8")); base = os.path.dirname(os.path.abspath(path))
    full = lambda p: p if os.path.isabs(p) else os.path.join(base, p)
    for v in c["voices"].values(): v["ref"] = full(v["ref"])
    for l in c["lines"]: l["vieneu"] = [full(p) for p in l.get("vieneu", [])]
    c["_base"] = base
    return c


def emo_for(c, l):
    """Cảm xúc theo tính cách nhân vật: voice "tamNhan" nhân dải cao độ mục tiêu (VD nhí nhảnh 1.15, điềm đạm 0.75)."""
    e = emo(l); k = float(c["voices"].get(l["who"], {}).get("tamNhan", 1) or 1)
    return {**e, "tam": (e["tam"][0] * k, e["tam"][1] * k)} if e and k != 1 else e


def emo_ref(c, work, who, l):
    """Mẫu cảm xúc của chính nhân vật (do `refs` tạo) hoặc mẫu chung của nhân vật."""
    e = (l.get("camXuc") or "").strip().lower(); f = os.path.join(work, "refs", "refs.json")
    R = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    r = R.get(who, {}).get(e)
    return (r["file"], r["text"]) if r and os.path.exists(r["file"]) else (c["voices"][who]["ref"], c["voices"][who]["refText"])


def lex(c):
    """Sửa cách đọc của cast (text_overrides / phoneme_dict) — chỉ thêm khi cast có, để khoá đệm của dự án cũ không đổi."""
    return {k: c[k] for k in ("text_overrides", "phoneme_dict") if c.get(k)}


def stop_bad_region(c):
    bad = check_region(c)
    if bad: sys.exit("Sai vùng giọng:\n  " + "\n  ".join(bad))


def refs(a):
    """Tạo mẫu chung (nếu thiếu) + mẫu cảm xúc cho từng nhân vật, bằng CHÍNH giọng của nhân vật (preset/blend)."""
    c = load(a.cast); d = os.path.join(a.work, "refs"); os.makedirs(d, exist_ok=True); stop_bad_region(c)
    LINES, BASE = lines_for(c); f = os.path.join(d, "refs.json"); R = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    for who, v in c["voices"].items():
        kw = voice_kw(v)
        if not os.path.exists(v["ref"]):
            if "ref" in kw: sys.exit(f"{who}: thiếu file mẫu {v['ref']}")
            cv.run_tts([{"text": BASE, "out": v["ref"], "seed": 11, **lex(c)}], work=d, **kw); v["refText"] = BASE
            raw = json.load(open(a.cast, encoding="utf-8")); raw["voices"][who]["refText"] = BASE
            json.dump(raw, open(a.cast, "w", encoding="utf-8"), ensure_ascii=False, indent=1); print(who, "mẫu chung:", v["ref"])
        VL = {**LINES, **(v.get("mauCamXuc") or {})}; kt = float(v.get("tamNhan", 1) or 1)  # câu mẫu + mục tiêu theo tính cách
        need = sorted({(l.get("camXuc") or "").strip().lower() for l in c["lines"] if l["who"] == who} - {""} - set(R.get(who, {})))
        if not need: continue
        jobs = [{"text": VL[e], **lex(c), "out": os.path.join(d, f"{who}-{list(EMO).index(e):02d}-{k}.wav"), "seed": 300 + 17 * k + list(EMO).index(e), "_e": e}
                for e in need for k in range(1, (a.takes or 4) + 1)]
        cv.run_tts([{k: x for k, x in j.items() if k != "_e"} for j in jobs], work=d, **(kw if "ref" not in kw else {"ref": v["ref"]}))
        emb = cv.run_tts([], embed=[j["out"] for j in jobs] + [v["ref"]], work=d)["emb"]
        for e in need:
            best = None
            for j in (j for j in jobs if j["_e"] == e):
                heard = " ".join(s.text.strip() for s in cv.transcribe(j["out"])); acc, _ = cv.compare(VL[e], heard)
                sim = cv.cosine(emb.get(j["out"]), emb.get(v["ref"])) if emb.get(j["out"]) and emb.get(v["ref"]) else 1.0
                te = tone_errors(VL[e], heard); p = profile(j["out"]); sc = acc + .6 * (fit(p, {**EMO[e], "tam": (EMO[e]["tam"][0] * kt, EMO[e]["tam"][1] * kt)}) or 0) - .05 * len(te)
                print(f"  {who} {e:10} {os.path.basename(j['out'])} đúng {acc:.2f} giống mẫu {sim:.2f} sai thanh {len(te)} dải {p}")
                # mẫu cảm xúc phải đúng lời VÀ vẫn là chính giọng đó (không trôi giọng/giọng vùng khác)
                if acc >= .8 and sim >= float(v.get("mauGiongToiThieu", .75)) and (best is None or sc > best[0]): best = (sc, j["out"])
            if best: R.setdefault(who, {})[e] = {"file": best[1], "text": VL[e]}; print(who, e, "→", os.path.basename(best[1]))
            else: print(who, e, ": không bản nào đọc đúng lời, dùng mẫu chung")
        json.dump(R, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


OLD_ENGINE_MSG = ("Bộ đọc OmniVoice / ZONOS3 đã gỡ ở bản 4.6.1. Bản đọc cũ của dự án vẫn được `mix` dùng lại; đọc mới (có thẻ cảm xúc) bằng: "
                  "npm run voice -- from-cast --cast cast.json --dir <thư mục>  rồi  npm run voice -- run ... (xem vieneu-tts-voice/SKILL.md mục 3).")


def read(a, eng):
    if eng in ("omni", "zonos"): sys.exit(OLD_ENGINE_MSG)
    c = load(a.cast); os.makedirs(a.work, exist_ok=True); n = a.takes or c.get("takes", 2); by = {}; stop_bad_region(c); L = lex(c)  # --takes: đọc thêm bản cho một bộ
    only = {int(x) for x in (a.cau or "").split(",") if x.strip()}  # --cau 1,9: chỉ đọc lại vài câu
    for i, l in enumerate(c["lines"], 1):
        if eng == "vieneu" and l["vieneu"]: continue
        if only and i not in only: continue
        for k in range(1, n + 1):
            f = os.path.abspath(os.path.join(a.work, f"{eng[0]}{i:03d}-{k}.wav")); key = f + ".txt"
            # bản 1 có thẻ cảm xúc, các bản sau xen kẽ có/không để còn đường chọn
            t = spoken(l, bool(k % 2))
            # có cảm xúc: bản lẻ dùng mẫu cảm xúc của nhân vật, bản chẵn dùng mẫu chung (để còn đường chọn)
            ref, rt = emo_ref(c, a.work, l["who"], l) if l.get("camXuc") and k % 2 else (c["voices"][l["who"]]["ref"], c["voices"][l["who"]]["refText"])
            kk = t + "|" + ref if l.get("camXuc") else t  # câu không cảm xúc giữ khoá cũ → bản đã đọc của dự án cũ không bị đọc lại
            if L: kk += "|" + json.dumps(L, ensure_ascii=False, sort_keys=True)
            if os.path.exists(f) and os.path.exists(key) and open(key, encoding="utf-8").read() == kk: continue
            by.setdefault(ref, []).append({"text": t, "out": f, "seed": 1000 * k + i, "ref": ref, "ref_text": rt, "_key": kk, **L})
    jobs = [j for js in by.values() for j in js]; print(eng, "cần đọc", len(jobs), "bản", flush=True)
    done = lambda js: [open(j["out"] + ".txt", "w", encoding="utf-8").write(j["_key"]) for j in js]
    strip = lambda js: [{k: v for k, v in j.items() if k != "_key"} for j in js]
    for ref, js in by.items(): cv.run_tts(strip(js), ref=ref, work=a.work); done(js)


def wav(f, zc=False):
    b = cv.decode(f, SR).copy(); on = np.where(np.abs(b) > 0.01)[0]
    s0, e0 = max(0, on[0] - int(.04 * SR)), min(len(b), on[-1] + int(.10 * SR))
    zc = np.where(np.diff(np.signbit(b)))[0] if zc else []  # câu có camXuc: cắt ở điểm qua 0 gần nhất → không tách tiếng
    if len(zc): s0 = int(zc[np.argmin(np.abs(zc - s0))]); e0 = int(zc[np.argmin(np.abs(zc - e0))]) + 1
    b = b[s0:max(e0, s0 + 1)]
    b *= 0.115 / np.sqrt((b[np.abs(b) > .01] ** 2).mean())
    b = np.where(np.abs(b) > .7, np.sign(b) * (.7 + .19 * np.tanh((np.abs(b) - .7) / .19)), b)
    # khoảng im quá 0,42 s trong câu rút còn 0,42 s
    w = int(.02 * SR); q = np.array([np.sqrt((b[j:j + w] ** 2).mean()) for j in range(0, len(b) - w, w)]) < .006; keep = np.ones(len(b), bool); j = 0
    while j < len(q):
        e = j
        while e < len(q) and q[e]: e += 1
        ex = (e - j) * w - int(.42 * SR)
        if ex > 0 and j > 0 and e < len(q): m = (j + e) * w // 2; keep[m - ex // 2: m + ex // 2] = False
        j = max(e, j + 1)
    b = b[keep].astype(np.float32); f8 = int(.008 * SR); b[:f8] *= np.linspace(0, 1, f8); b[-f8:] *= np.linspace(1, 0, f8)
    return b


def ltas(xs, N=4096):
    p = np.zeros(N // 2 + 1); w = np.hanning(N)
    for x in xs:
        for i in range(0, len(x) - N, N // 2):
            s = x[i:i + N]
            if (s * s).mean() > 4e-4: p += np.abs(np.fft.rfft(s * w)) ** 2
    fr = np.fft.rfftfreq(N, 1 / SR); d = 10 * np.log10(p / max(p.sum(), 1e-12) + 1e-12)
    cen = np.geomspace(90, 10500, 26); return cen, np.array([d[(fr > c / 1.18) & (fr < c * 1.18)].mean() if ((fr > c / 1.18) & (fr < c * 1.18)).any() else np.nan for c in cen])


def match_eq(x, cen, g):
    X = np.fft.rfft(x, len(x) + 8192); fr = np.fft.rfftfreq(len(x) + 8192, 1 / SR)
    return np.fft.irfft(X * 10 ** (np.interp(np.log(np.maximum(fr, 1)), np.log(cen), g) / 20))[:len(x)].astype(np.float32)


def mix(a):
    import soundfile as sf
    c = load(a.cast); n = max(c.get("takes", 2), a.takes or 0); T = []
    for i, l in enumerate(c["lines"], 1):
        own = l["vieneu"] or [os.path.abspath(os.path.join(a.work, f"v{i:03d}-{k}.wav")) for k in range(1, n + 1)]
        T += [(i, "vieneu", f) for f in own if os.path.exists(f)]
        for eng in ("omni", "zonos"):
            T += [(i, eng, f) for f in (os.path.abspath(os.path.join(a.work, f"{eng[0]}{i:03d}-{k}.wav")) for k in range(1, n + 1)) if os.path.exists(f)]
    if a.engines: T = [t for t in T if t[1] in a.engines.split(",")]  # VD --engines vieneu → bản chỉ VieNeu
    cf = os.path.join(a.work, "cham.json"); C = json.load(open(cf, encoding="utf-8")) if os.path.exists(cf) else {}
    sig = lambda f: f"{f}|{int(os.path.getmtime(f))}"; todo = [f for _, _, f in T if sig(f) not in C]
    if todo:
        refs = [v["ref"] for v in c["voices"].values()]; emb = cv.run_tts([], embed=todo + refs, work=a.work)["emb"]; a2 = cv.run_asr2(todo, work=a.work) or {}
        for f in todo: C[sig(f)] = {"w": " ".join(s.text.strip() for s in cv.transcribe(f)), "v": a2.get(f, {}).get("text"), "e": emb.get(f), "x": cv.expressiveness(f), "p": profile(f)}
        C["_ref"] = {**C.get("_ref", {}), **{r: emb.get(r) for r in refs}}; json.dump(C, open(cf, "w", encoding="utf-8"), ensure_ascii=False)
    rows = []; dirty = [False]
    for i, l in enumerate(c["lines"], 1):
        cand = []
        for j, eng, f in T:
            if j != i: continue
            z = C[sig(f)]; t = cv.score_take(l["text"], f, z["w"], z["v"], cv.cosine(z["e"], C["_ref"][c["voices"][l["who"]]["ref"]]), None)
            acc = (t["khop"] + (t["khopVietASR"] if t["khopVietASR"] is not None else t["khop"])) / 2
            hf = fit(z.get("p") or profile(f), emo_for(c, l)); ex = hf if hf is not None else z["x"]
            te = []
            if l.get("camXuc"):  # lỗi thanh/âm cuối: ghi bộ nào nghe ra; cả hai cùng nghe sai thì trừ nặng hơn
                tw = {x["chu"]: x for x in tone_errors(l["text"], z["w"])}; tv = {x["chu"]: x for x in tone_errors(l["text"], z["v"])} if z["v"] is not None else {}
                te = [{**(tw.get(k) or tv[k]), "boNghe": "cả hai" if k in tw and k in tv else ("whisper" if k in tw else "VietASR")} for k in dict.fromkeys(list(tw) + list(tv))]
            cand.append({"saiThanh": te, "boDoc": eng, "file": f, "dungLoi": round(acc, 3), "dienCam": z["x"], "hopCamXuc": hf, "giong": t["giongGiong"], "nhip": t["nhip"]["pace"], "ghiChu": t["ghiChu"], "nghe": z["w"],
                         "diem": round(acc + .35 * ex + .25 * (t["giongGiong"] or .7) - .06 * len(t["ghiChu"]) - sum(.05 if x["boNghe"] == "cả hai" else .02 for x in te) + (a.bias if eng != "vieneu" else 0), 3)})
        top = max(x["dungLoi"] for x in cand); ok = [x for x in cand if x["dungLoi"] >= top - .04 and "vỡ tiếng" not in x["ghiChu"]] or cand
        if l.get("camXuc"):  # cùng một người trong cả đoạn: bỏ bản trôi giọng xa hơn bản VieNeu giống nhất
            gv = [x["giong"] for x in cand if x["boDoc"] == "vieneu" and x["giong"] is not None]
            if gv: ok = [x for x in ok if x["giong"] is None or x["giong"] >= max(gv) - .1] or ok
        if l.get("force"): ok = [x for x in cand if x["boDoc"] == l["force"]] or ok
        if a.cao_do and l.get("camXuc"):
            # chấm kỹ (chậm): thanh từng chữ theo cao độ + tên riêng (cast "tenRieng") phải nghe đúng; ưu tiên bản đúng cảm xúc
            ten = {cv.norm(t) for t in c.get("tenRieng", [])}
            for x in ok:
                z = C[sig(x["file"])]
                if "pt" not in z: z["pt"] = pitch_tones(x["file"], l["text"]); dirty[0] = True
                x["caoDo"] = {"do": z["pt"][0], "nghi": z["pt"][1]}
                sai_ten = [t for t in x["saiThanh"] if t["chu"] in ten] + [b for b in z["pt"][1] if b["chu"] in ten]
                x["saiTen"] = sai_ten
                x["diem"] = round(x["diem"] - .04 * len(z["pt"][1]) - sum(.12 if t.get("boNghe") == "cả hai" else .06 for t in sai_ten), 3)
            if any((x["hopCamXuc"] or 0) >= .5 for x in ok): ok = [x for x in ok if (x["hopCamXuc"] or 0) >= .5]
        rows.append({"cau": i, "who": l["who"], "text": l["text"], "chon": max(ok, key=lambda x: x["diem"]), "cacBan": cand})
    if dirty[0]: json.dump(C, open(cf, "w", encoding="utf-8"), ensure_ascii=False)
    # âm sắc chuẩn của mỗi nhân vật = các câu VieNeu của chính nhân vật đó
    eq = {}
    for w in c["voices"]:
        A = [wav(next(x["file"] for x in r["cacBan"] if x["boDoc"] == "vieneu")) for r in rows if r["who"] == w and any(x["boDoc"] == "vieneu" for x in r["cacBan"])]
        for eng in ("omni", "zonos"):
            B = [wav(x["file"]) for r in rows if r["who"] == w for x in r["cacBan"] if x["boDoc"] == eng][:12]
            if A and B:
                cen, p = ltas(A); _, q = ltas(B); g = np.nan_to_num(np.clip(p - q, -6, 6)); eq[(w, eng)] = (cen, np.convolve(np.pad(g, 1, mode="edge"), [.25, .5, .25], "valid"))
    # dòng thời gian: "gap" của câu TRƯỚC (cách cũ) nếu có; không có thì theo cảm xúc của câu sau khi đổi người nói
    clips, cur, sp, prev, last_db = [], 0, [], None, {}
    for r, l in zip(rows, c["lines"]):
        x = wav(r["chon"]["file"], zc=bool(l.get("camXuc")))
        if (r["who"], r["chon"]["boDoc"]) in eq: x = match_eq(x, *eq[(r["who"], r["chon"]["boDoc"])]); x *= 0.115 / np.sqrt((x[np.abs(x) > .01] ** 2).mean()); x = np.clip(x, -.92, .92)
        e = emo(l); gdb = (e or {}).get("dB", 0)
        if e and l.get("camXuc", "").strip().lower() != "thì thầm" and r["who"] in last_db:  # cảm xúc lên/xuống từ từ, không nhảy
            gdb = float(np.clip(gdb, last_db[r["who"]] - 4, last_db[r["who"]] + 4))
        if e: last_db[r["who"]] = gdb
        if e and gdb: x = np.clip(x * 10 ** (gdb / 20), -.95, .95).astype(np.float32)
        r["dB"] = gdb; r["_raw"] = cv.decode(r["chon"]["file"], SR)
        start = cur
        if prev is not None:
            pl, pend = prev
            nn = float(c["voices"].get(l["who"], {}).get("nhipNghi", 1) or 1)  # điềm đạm: nghỉ lâu hơn trước khi nói (VD 1.5)
            if "gap" in pl: g = pl["gap"]
            # mặc định đo từ cách diễn của video mẫu: đổi người nói ~0,25 s (gần 1/3 lượt gần như nối liền), cùng người ~0,16 s
            elif pl["who"] != l["who"]: g = -(e or {}).get("chen", 0) if (e or {}).get("chen") and starts_with_interjection(l["text"]) else (e or {}).get("gap", .25)
            else: g = .16
            if "gap" not in pl and g > 0: g *= nn
            start = max(0, pend + int(g * SR))
        r["start"], r["end"] = round(start / SR, 2), round((start + len(x)) / SR, 2)
        sp.append({"scene": l.get("scene", r["cau"]), "who": r["who"], "start": round(start / SR, 3), "end": round((start + len(x)) / SR, 3)})
        clips.append((start, x.astype(np.float32))); cur = start + len(x); prev = (l, cur)
    tail = int(c["lines"][-1].get("gap", .4) * SR) if c["lines"] else 0
    out = np.zeros(max(s0 + len(x) for s0, x in clips) + tail, np.float32)
    for s0, x in clips: out[s0:s0 + len(x)] += x
    if any(l.get("camXuc") for l in c["lines"]):  # nền phòng rất nhỏ, liên tục (cố định hạt giống → chạy lại ra y hệt)
        nz = np.random.default_rng(7).standard_normal(len(out)).astype(np.float32); nz = np.convolve(nz, np.ones(24) / 24, "same")
        out += nz * (10 ** (-66 / 20) / (np.sqrt((nz ** 2).mean()) + 1e-12))
    out = np.clip(out, -.98, .98); cur = len(out)
    kn = join_check(rows, clips, out, SR)
    for r in rows: r.pop("_raw", None)
    sf.write(a.out, out, SR); d = os.path.dirname(os.path.abspath(a.out)); json.dump(sp, open(os.path.join(d, "speakers.json"), "w"), indent=1)
    om = [r["cau"] for r in rows if r["chon"]["boDoc"] == "omni"]; lic = a.out + ".license.json"
    if om: json.dump({"engine": "OmniVoice", "commercial": False, "license": "CC-BY-NC, trọng số mô hình", "cau": om}, open(lic, "w", encoding="utf-8"), ensure_ascii=False)
    elif os.path.exists(lic): os.remove(lic)
    json.dump({"tong": round(cur / SR, 2), "kiemNoi": kn, "kiemThanh": {r["cau"]: r["chon"].get("saiThanh", []) for r in rows if r["chon"].get("saiThanh")}, "omni": om, "zonos": [r["cau"] for r in rows if r["chon"]["boDoc"] == "zonos"], "eqDb": {f"{w}-{g}": [round(float(x), 1) for x in e[1]] for (w, g), e in eq.items()}, "rows": rows}, open(os.path.join(d, "duo-report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    zn = sum(r["chon"]["boDoc"] == "zonos" for r in rows)
    print(f"{len(rows)} câu, {cur / SR:.1f} s: OmniVoice {len(om)}, ZONOS3 {zn}, VieNeu {len(rows) - len(om) - zn}")
    print("Mối nối:", "không thấy lỗi" if not kn else ""); [print(f"  câu {p['cau']}: {p['loi']}") for p in kn]
    for r in rows: x = r["chon"]; print(f"{r['start']:6.1f} {r['cau']:2d} {r['who']:4} {x['boDoc']:6} đúng {x['dungLoi']:.2f} diễn {x['dienCam']:.2f} {r['text'][:46]}" + (f"  !{'; '.join(x['ghiChu'])}" if x["ghiChu"] else ""))


if __name__ == "__main__":
    for s in (sys.stdout, sys.stderr): s.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("cmd", choices=["omni", "vieneu", "zonos", "mix", "refs"]); p.add_argument("--takes", type=int); p.add_argument("--engines")
    p.add_argument("--cast", required=True); p.add_argument("--work", required=True); p.add_argument("--out"); p.add_argument("--bias", type=float, default=0.0); p.add_argument("--cau", help="vieneu/omni/zonos: chỉ đọc các câu này, VD 1,9,15"); p.add_argument("--cao-do", action="store_true", help="mix: chấm thêm thanh từng chữ bằng cao độ + tên riêng (chậm hơn)")
    a = p.parse_args()
    if a.cmd == "mix" and not a.out: p.error("mix cần --out")
    mix(a) if a.cmd == "mix" else refs(a) if a.cmd == "refs" else read(a, a.cmd)
