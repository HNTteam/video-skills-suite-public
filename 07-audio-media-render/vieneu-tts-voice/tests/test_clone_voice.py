"""Kiểm thử nhanh phần không cần model của clone-voice.py (chạy: python 07-audio-media-render/vieneu-tts-voice/tests/test_clone_voice.py)."""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
spec = importlib.util.spec_from_file_location("cv", os.path.join(ROOT, "scripts", "clone-voice.py"))
cv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cv)
FAIL = []


def check(name, cond, info=""):
    print(("✓ " if cond else "✗ ") + name + ("" if cond else f"  ({info})"))
    if not cond:
        FAIL.append(name)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    # số đọc bằng chữ = số viết
    check("hai mươi lăm = 25", cv.norm("hai mươi lăm") == "25", cv.norm("hai mươi lăm"))
    check("một trăm mười tám phẩy chín = 118,9", cv.norm("một trăm mười tám phẩy chín") == cv.norm("118,9"))
    check("1.990.000 = một triệu chín trăm chín mươi nghìn", cv.norm("1.990.000") == cv.norm("một triệu chín trăm chín mươi nghìn"))
    check("phần trăm = %", cv.norm("một phần trăm") == cv.norm("1%"))
    check("chữ thường không bị đổi", cv.norm("Giá đi lên.") == "giá đi lên")
    # thẻ cảm xúc không được tính là lời, hai bộ đọc dùng chung
    check("bỏ thẻ cảm xúc khi so lời", cv.strip_tags("[cười] Trời ơi, [thở dài] mệt ghê.") == "Trời ơi, mệt ghê.", cv.strip_tags("[cười] Trời ơi, [thở dài] mệt ghê."))
    check("VieNeu chỉ nhận thẻ nó hiểu", cv.vieneu_tags("[ngạc nhiên] Ủa, [cười] vậy hả?") == "Ủa, [cười] vậy hả?", cv.vieneu_tags("[ngạc nhiên] Ủa, [cười] vậy hả?"))
    check("câu không thẻ giữ nguyên", cv.strip_tags("Giá đi lên.") == "Giá đi lên.")
    # từ điển đọc
    ov, ph, info = cv.load_lexicon("auto", "Đặt TP ở đỉnh cũ, chương trình ưu đãi")
    check("tự bật mục trading khi có thuật ngữ", "trading" in info["sections"], info["sections"])
    check("TP đọc 'tê pê'", ov.get("TP") == "tê pê", ov.get("TP"))
    check("'ưu' có phiên âm sửa", "ưu" in ph, list(ph)[:5])
    ov2, _, info2 = cv.load_lexicon("auto", "Hôm nay trời đẹp.")
    check("câu thường không bật trading", "trading" not in info2["sections"], info2["sections"])
    check("gợi ý đổi lời chỉ là gợi ý", any("ưu đãi" in k for k in info["suggest"]) if isinstance(info["suggest"], dict) else True)
    # so khớp bỏ qua từ viết tắt (bộ nghe không chấm được)
    r, _, sk = cv.compare_masked("Đường EMA hai mươi đỡ giá.", "Đường em ấy hai mươi đỡ giá.", ["EMA"])
    check("bỏ qua từ viết tắt khi chấm", r >= 0.99 and sk == 1, (r, sk))
    # đếm âm tiết: viết tắt theo chữ cái, áp dụng cách đọc
    check("đếm âm tiết có viết tắt", cv.syllables("Đặt TP ở đỉnh", {"TP": "tê pê"}) == 5, cv.syllables("Đặt TP ở đỉnh", {"TP": "tê pê"}))
    # file từ điển hợp lệ
    lx = json.load(open(os.path.join(ROOT, "lexicon", "doc-thuat-ngu.json"), encoding="utf-8"))
    check("từ điển có mục chung + trading", {"chung", "trading"} <= set(lx), list(lx))
    duo_tests()
    voice_tests()
    print(f"\n{'ĐẠT' if not FAIL else 'LỖI'}: {len(FAIL)} lỗi")
    sys.exit(1 if FAIL else 0)


def duo_tests():
    """Lớp diễn cảm của duo-voice.py: luật vùng giọng, gối lời, kiểm thanh, kiểm mối nối (không cần mô hình)."""
    import numpy as np
    sp = importlib.util.spec_from_file_location("duo", os.path.join(ROOT, "scripts", "duo-voice.py"))
    duo = importlib.util.module_from_spec(sp); sp.loader.exec_module(duo)
    reg = {"Minh Đức": "Bắc", "Thiền Tâm Đức": "Bắc", "Quang Sơn": "Trung", "Đức Trí": "Nam"}
    ok = {"vung": "bac", "voices": {"cau": {"preset": "Minh Đức"}, "cung": {"blend": [{"name": "Thiền Tâm Đức"}, {"name": "Minh Đức"}]}}}
    check("giọng Bắc đúng vùng thì qua", duo.check_region(ok, reg) == [], duo.check_region(ok, reg))
    bad = {"vung": "bac", "voices": {"cau": {"blend": [{"name": "Quang Sơn"}, {"name": "Minh Đức"}]}, "cung": {"preset": "Đức Trí"}}}
    check("giọng Trung/Nam trong cast miền Bắc bị chặn (kể cả trong blend)", len(duo.check_region(bad, reg)) == 2, duo.check_region(bad, reg))
    check("cast không ghi vùng thì không chặn", duo.check_region({"voices": bad["voices"]}, reg) == [])
    check("bảng vùng đọc được từ gói vieneu", duo.preset_regions().get("Đức Trí") in (None, "Nam"))
    check("câu mẫu miền Bắc không dùng từ miền Nam", not any(w in " ".join(duo.EMO_LINES_BAC.values()).lower().split() for w in ("nha", "nè", "hả", "ủa", "hoài", "vậy")))
    check("mở bằng thán từ → được gối lời", duo.starts_with_interjection("Ơ, hôm qua mình mua rồi à?"))
    check("không có thán từ → không gối lời", not duo.starts_with_interjection("Bình tĩnh. Hôm qua Mít cũng hét y như thế."))
    te = duo.tone_errors("Mua đúng cái đỉnh luôn", "mua đùng cái đinh luôn")
    check("bắt sai thanh sắc→huyền và hỏi→ngang", [x["loai"] for x in te] == ["thanh sắc→huyền", "thanh hỏi→ngang"], te)
    check("bắt sai cuối -n/-ng", any(x["loai"] == "cuối -n/-ng" for x in duo.tone_errors("bán hàng", "bán hàn")))
    check("bắt sai cuối -t/-c", any(x["loai"] == "cuối -t/-c" for x in duo.tone_errors("mặt trời", "mặc trời")))
    check("bắt sai đầu l/n", any(x["loai"] == "đầu l/n" for x in duo.tone_errors("lên giá", "nên giá")))
    check("đọc đúng thì không lỗi thanh", duo.tone_errors("Ơ, thật à?", "ơ thật à") == [])
    sr = 48000; t = np.arange(int(.5 * sr)) / sr; tone = (.2 * np.cos(2 * np.pi * 200 * t)).astype(np.float32)
    fade = tone.copy(); f = int(.01 * sr); fade[:f] *= np.linspace(0, 1, f); fade[-f:] *= np.linspace(1, 0, f)
    rows = [{"cau": 1, "who": "a", "text": "Một hai ba.", "start": 0.0, "end": .5, "_raw": np.concatenate([np.zeros(2000, np.float32), fade, np.zeros(2000, np.float32)])},
            {"cau": 2, "who": "b", "text": "Bốn năm sáu.", "start": .4, "end": .9, "_raw": tone}]
    out = np.zeros(int(1.2 * sr), np.float32); clips = [(0, fade), (int(.4 * sr), tone)]
    for s0, x in clips: out[s0:s0 + len(x)] += x
    pr = [p["loi"] for p in duo.join_check(rows, clips, out, sr)]
    check("mối nối: bắt chồng lời khi không có thán từ", any("chồng lời" in p for p in pr), pr)
    check("mối nối: bắt bản đọc bị cụt đầu/cuối", any("cụt đầu" in p for p in pr) and any("cụt cuối" in p for p in pr), pr)
    check("mối nối: bắt tiếng tách khi cắt không fade", any("tiếng tách" in p for p in pr), pr)
    check("mối nối: câu sạch không báo cụt", not any(p.startswith("cụt") for p in [q["loi"] for q in duo.join_check(rows[:1], clips[:1], out, sr)]))
    loud = [{"cau": 1, "who": "a", "text": "A.", "start": 0, "end": .5, "dB": 0}, {"cau": 2, "who": "a", "text": "B.", "start": .7, "end": 1.2, "dB": 0}]
    o2 = np.zeros(int(1.5 * sr), np.float32); c2 = [(0, fade), (int(.7 * sr), fade * 3)]
    cc = {"voices": {"cau": {"tamNhan": 1.2}, "cung": {"tamNhan": 0.8}}}
    hi, lo = duo.emo_for(cc, {"who": "cau", "camXuc": "vui"})["tam"], duo.emo_for(cc, {"who": "cung", "camXuc": "vui"})["tam"]
    check("tính cách: nhí nhảnh mở rộng, điềm đạm thu hẹp dải cao độ mục tiêu", hi[1] > duo.EMO["vui"]["tam"][1] > lo[1], (hi, lo))
    check("tính cách: không ghi thì giữ mục tiêu gốc", duo.emo_for({"voices": {"a": {}}}, {"who": "a", "camXuc": "vui"})["tam"] == duo.EMO["vui"]["tam"])
    check("mối nối: bắt nhảy độ to cùng nhân vật", any("nhảy độ to" in p["loi"] for p in duo.join_check(loud, c2, o2, sr)))



def voice_tests():
    """Lệnh voice.py: đọc thẻ (Việt + Anh, đầu + giữa câu), báo thẻ lạ, hiệu ứng nghỉ / nhấn / chậm đo được, phụ đề không bao giờ có thẻ."""
    import importlib.util as iu
    import numpy as np
    sp = iu.spec_from_file_location("voice", os.path.join(os.path.dirname(HERE), "scripts", "voice.py")); vo = iu.module_from_spec(sp); sp.loader.exec_module(vo)
    S = vo.parse_line("[hoảng] Chết rồi, [nhấn]mua ngay[/nhấn]! [nghỉ 0.5s] [deadpan] Bình tĩnh [cười] đã.", 1)
    check("thẻ: tách 2 đoạn theo cảm xúc + nghỉ", len(S) == 2 and S[0]["emo"] == "hoảng" and S[1]["emo"] == "tỉnh bơ" and abs(S[0]["pause"] - .5) < 1e-9, S)
    check("thẻ: [nhấn]…[/nhấn] đánh dấu đúng chữ", [w for w, e in S[0]["words"] if e] == ["mua", "ngay!"], S[0]["words"])
    cap = " ".join(vo.seg_text(x) for x in S)
    check("thẻ: phụ đề không có thẻ nào", "[" not in cap and "]" not in cap, cap)
    check("thẻ: [cười] giữa câu đưa cho bộ đọc đúng chỗ", vo.engine_text(S[1]).startswith("Bình tĩnh [cười] đã"), vo.engine_text(S[1]))
    check("thẻ: tiếng Anh = tiếng Việt", vo.parse_line("[whisper] Khẽ thôi.")[0]["emo"] == "thì thầm" and vo.parse_line("[sigh] Thôi.")[0]["native"] == {0: ["[thở dài]"]})
    # VoiceStudio (tùy chọn): mỗi giọng một bộ đọc, thẻ đổi sang thẻ OmniVoice, chặn thương mại, thiếu cài đặt thì báo rõ
    vs = vo.VoiceStudioEngine(); vs.caps = {"omnivoice-gguf": {"inline_tags": {"reactions": ["[laughter]", "[sigh]"]}}}
    check("voicestudio: [cười]/[thở dài] → [laughter]/[sigh], bỏ [hắng giọng]", vs.text("Ơ [cười] thôi [thở dài] [hắng giọng] nhé", "omnivoice-gguf") == "Ơ [laughter] thôi [sigh] nhé")
    cfg = {"voices": {"a": {"preset": "Hải Đăng"}, "b": {"giong": "giong-a", "engine": "voicestudio"}}}
    check("voicestudio: chỉ giọng ghi engine voicestudio bị tính là phi thương mại", vo.noncommercial_voices(cfg) == ["b"])
    check("voicestudio: dự án ghi thuongMai=true bị coi là thương mại", vo.voice_use({**cfg, "thuongMai": True}) == "commercial" and vo.voice_use({**cfg, "thuongMai": False}) == "personal")
    class A: pass
    a = A(); a.config = os.path.join(HERE, "_vs_tmp.json"); a.script = a.config; a.out = a.config + ".wav"; a.work = None; a.force = False
    import json as _j; _j.dump({**cfg, "thuongMai": True}, open(a.config, "w", encoding="utf-8"))
    try: vo.run(a); msg = ""
    except SystemExit as e: msg = str(e)
    os.remove(a.config)
    check("voicestudio: dự án thương mại → dừng trước khi đọc, nói rõ lý do", "THƯƠNG MẠI" in msg and "vieneu" in msg, msg)
    os.environ["VSS_VOICESTUDIO"] = os.path.join(HERE, "_khong_co_voicestudio"); vs2 = vo.VoiceStudioEngine(); vs2.port = 39999; vs2.url = "http://127.0.0.1:39999"
    try: vs2.load(); msg = ""
    except SystemExit as e: msg = str(e)
    os.environ.pop("VSS_VOICESTUDIO")
    check("voicestudio: chưa cài → báo rõ, chỉ cách quay về vieneu", "Chưa cài VoiceStudio" in msg and "vieneu" in msg, msg)
    for bad, want in (("[vuii] Lãi rồi.", "[vui]"), ("[nhấn]Mua", "thiếu [/nhấn]"), ("Mua[/chậm]", "không có [chậm]"), ("[nghỉ 9s] A.", "0 đến 5")):
        try: vo.parse_line(bad, 3); msg = ""
        except vo.TagError as e: msg = str(e)
        check(f"thẻ: báo lỗi rõ cho {bad!r}", want in msg and "câu 3" in msg, msg)
    # ---- thẻ tiếng Anh kiểu ElevenLabs (nguồn tags.json), phạm vi, gộp, SFX, thẻ chưa hỗ trợ
    import json as _j2
    db = _j2.load(open(vo.TAGS_FILE, encoding="utf-8")); seen = {}
    for t in db["tags"]:
        ok = all(k in t for k in ("ten", "nhom", "vi", "en", "caiDat", "muc", "ghiChu", "viDu")) and t["muc"] in db["muc"] and t["nhom"] in db["nhom"]
        check(f"tags.json: [{t['ten']}] đủ trường", ok, t)
        for a_ in [t["ten"], *t["vi"], *t["en"]]:
            k_ = vo._key(a_); check(f"tags.json: '{a_}' chỉ thuộc một thẻ", seen.get(k_, t["ten"]) == t["ten"], (seen.get(k_), t["ten"])); seen[k_] = t["ten"]
    for v_ in ("whisper", "whispers", "whispering", "whispered"): check(f"thẻ: biến thể [{v_}] = thì thầm", vo.parse_line(f"[{v_}] Khẽ thôi.")[0]["emo"] == "thì thầm")
    S = vo.parse_line("[excited] Lãi rồi! [laughs] tiếp nhé. [sad] Thôi.", 1)
    check("thẻ: phản ứng giữa câu KHÔNG cắt cảm xúc đang giữ", S[0]["emo"] == "vui" and "tiếp" in vo.seg_text(S[0]) and S[1]["emo"] == "buồn", [(x["emo"], vo.seg_text(x)) for x in S])
    check("thẻ: dòng mới luôn trung tính", vo.parse_line("Không thẻ.")[0]["emo"] is None and vo.parse_line("Không thẻ.")[0]["mod"] == {})
    S = vo.parse_line("[whispers, playful] Mua thêm nhé.")
    check("thẻ: [whispers, playful] = mẫu thì thầm + dấu câu / cao độ của vui", S[0]["emo"] == "thì thầm" and S[0]["mod"].get("tamTu") == "vui" and vo.engine_text(S[0]).endswith("!"), S[0])
    S = vo.parse_line("[shouts] Bán [normal] đi.")
    check("thẻ: [shouts] +4 dB, [normal] về trung tính", S[0]["mod"].get("dB") == 4 and S[1]["mod"] == {} and S[1]["emo"] is None, S)
    S = vo.parse_line("[rushed] Nhanh lên. [slowly] Mua thấp.")
    check("thẻ nhịp: [rushed] rút khoảng nghỉ (không atempo), [slowly] = chèn lặng giữa chữ", S[0]["mod"].get("nhip") == .5 and S[1]["slow"] and not S[0]["slow"], S)
    S = vo.parse_line("[thunder] Giá sập [sfx: coin drop] rồi.")
    check("thẻ SFX: không đọc, thành mốc SFX đúng chữ", S[0]["sfx"] == {0: ["thunder"], 2: ["coin drop"]} and "[" not in vo.engine_text(S[0]) and "thunder" not in vo.engine_text(S[0]), S[0])
    for bad, want in (("[british accent] Hello.", "chưa hỗ trợ"), ("[sings] La la.", "chưa hỗ trợ"), ("[exited] Ơ.", "[excited]")):
        try: vo.parse_line(bad, 4); msg = ""
        except vo.TagError as e: msg = str(e)
        check(f"thẻ: {bad!r} → dừng, báo rõ", want in msg and "câu 4" in msg, msg)
    check("voicestudio: thẻ lạ không bao giờ gửi thô, [hít hơi] → [surprise-ah] khi bộ đọc có",
          vs.text("Ơ [hít hơi] [lạ] [whispers] thật [cười]", "x") == "Ơ thật" and (setattr(vs, "caps", {"x": {"inline_tags": {"reactions": ["[surprise-ah]", "[laughter]"]}}}) or vs.text("Ơ [hít hơi] [lạ] thật [cười]", "x") == "Ơ [surprise-ah] thật [laughter]"))
    # ---- file của bộ Content Creator: <ID>-voice-tagged.txt (thẻ Anh) và <ID>-voice-tagged-vi.txt (thẻ Việt cũ) — cùng lời, cùng người nói
    cc = {"voices": {"cau": {"preset": "Hải Đăng"}, "cung": {"preset": "Xuân Vĩnh"}}}; fx = os.path.join(HERE, "fixtures")
    en = vo.parse_script(os.path.join(fx, "ID-voice-tagged.txt"), cc); vi = vo.parse_script(os.path.join(fx, "ID-voice-tagged-vi.txt"), cc)
    cap = lambda ls: [(l["who"], " ".join(vo.seg_text(s) for s in l["segs"])) for l in ls]
    check("Content Creator: file thẻ Anh và file thẻ Việt cho đúng cùng lời + người nói", cap(en) == cap(vi), [x for x in zip(cap(en), cap(vi)) if x[0] != x[1]])
    check("Content Creator: không thẻ nào lọt vào lời phụ đề", not any("[" in t or "]" in t for _, t in cap(en)))
    check("Content Creator: nghỉ mặc định slightly/pause/long = 0,3 / 0,5 / 1 s, gulps = lặng 0,3 s", [round(s["pause"], 2) for l in en for s in l["segs"] if s["pause"]] == [.5, .3, 1.0, .3, .7], [s["pause"] for l in en for s in l["segs"]])
    # ---- engine auto: luật cứng + theo ngữ cảnh + giữ giọng nhân vật đồng nhất
    cfg2 = {"voices": {"cau": {"preset": "Hải Đăng"}, "ba": {"giong": "giong-a"}, "tk": {"thietKe": "male, young adult"}, "pin": {"giong": "giong-a", "engine": "vieneu"}}, "thuongMai": False}
    L = vo.parse_script.__globals__["parse_line"]
    mk = lambda who, t, canh=0: {"who": who, "segs": L(t), "canh": canh, "n": 1}
    lines = [mk("cau", "[vui] Lãi rồi!"), mk("ba", "[explain] Giá lên."), mk("tk", "Chào."), mk("pin", "Chào."), mk("cau", "[gasps] Ơ!")]
    pl, inf, ctx = vo.make_plan(cfg2, lines, st={}, vs_ok=True); E_ = [p["eng"] for p in pl]
    check("auto: giọng có sẵn VieNeu → vieneu, giọng thật → voicestudio, thiết kế → voicestudio, ghim tay thắng", E_[:4] == ["vieneu", "voicestudio", "voicestudio", "vieneu"], pl)
    check("auto: một nhân vật một bộ đọc trong cảnh (chưa đo trộn → không đổi riêng câu)", E_[4] == "vieneu" and "chưa đo trộn" in pl[4]["why"], pl[4])
    st_ok = {"tron": {vo.voice_base_key(cfg2["voices"]["cau"]): {"dat": True, "giong": .9}}}; st_no = {"tron": {vo.voice_base_key(cfg2["voices"]["cau"]): {"dat": False, "giong": .6}}}
    check("auto: đổi riêng câu có [gasps] chỉ khi phép đo trộn đạt", vo.make_plan(cfg2, lines, st=st_ok, vs_ok=True)[0][4]["eng"] == "voicestudio" and vo.make_plan(cfg2, lines, st=st_no, vs_ok=True)[0][4]["eng"] == "vieneu")
    pc = vo.make_plan({**cfg2, "thuongMai": True, "voices": {k: v for k, v in cfg2["voices"].items() if k != "tk"}}, [l for l in lines if l["who"] != "tk"], st={}, vs_ok=True)[0]
    check("auto: dự án thương mại → chỉ VieNeu", all(p["eng"] == "vieneu" for p in pc if p["why"] != "ghim tay") and "thương mại" in pc[0]["why"], pc)
    pn = vo.make_plan({**cfg2, "voices": {k: v for k, v in cfg2["voices"].items() if k != "tk"}}, [l for l in lines if l["who"] != "tk"], st={}, vs_ok=False)[0]
    check("auto: máy chưa cài VoiceStudio → VieNeu", all(p["eng"] == "vieneu" for p in pn) and "chưa cài" in pn[0]["why"], pn)
    try: vo.make_plan(cfg2, lines, st={}, vs_ok=False); msg = ""
    except vo.TagError as e: msg = str(e)
    check("auto: giọng thiết kế mà không được dùng VoiceStudio → dừng, nói rõ", "thiết kế" in msg, msg)
    longl = [mk("ba", " ".join(["chữ"] * 40)) for _ in range(5)]
    check("auto: đọc dài, ít thẻ → VieNeu dù là giọng thật", vo.make_plan(cfg2, longl, st={}, vs_ok=True)[0][0]["eng"] == "vieneu")
    two = [mk("ba", "[vui] A."), mk("ba", "[vui] B.", canh=1)]
    p2 = vo.make_plan({**cfg2, "thoiGianToiDa": 1}, two, st={}, vs_ok=True)[0]
    check("auto: vượt ngân sách thời gian → chuyển khối VoiceStudio sang VieNeu", all(p["eng"] == "vieneu" and "ngân sách" in p["why"] for p in p2), p2)
    sr = 48000; t = np.arange(int(.3 * sr)) / sr; tone = (.2 * np.sin(2 * np.pi * 200 * t)).astype(np.float32); gap = np.zeros(int(.05 * sr), np.float32)
    x = np.concatenate([tone, gap, tone, gap, tone]); times = [(0, .3), (.35, .65), (.7, 1.0)]
    y = vo.apply_emph(x, sr, times, [False, True, False]); r = lambda a, b, z: float(np.sqrt((z[int(a * sr):int(b * sr)] ** 2).mean()))
    check("hiệu ứng [nhấn]: chữ được nhấn to hơn ~3 dB, chữ khác giữ nguyên", abs(20 * np.log10(r(.4, .6, y) / r(.4, .6, x)) - 3) < .2 and abs(r(.05, .25, y) - r(.05, .25, x)) < 1e-6)
    z, nt = vo.apply_slow(x, sr, times)
    check("hiệu ứng [chậm]: dài thêm đúng 2×70 ms, không kéo giãn giọng", abs((len(z) - len(x)) / sr - 2 * vo.SLOW_GAP) < .002 and abs(nt[2][0] - times[2][0] - 2 * vo.SLOW_GAP) < 1e-9)
    a, w = vo.assemble_line([{"x": tone, "words": ["A"], "times": [(0, .3)], "pause": .5}, {"x": tone, "words": ["B"], "times": [(0, .3)], "pause": 0}], sr)
    check("hiệu ứng [nghỉ 0.5s]: khoảng lặng giữa hai chữ đúng 0,5 s (±20 ms)", abs((w[1]["start"] - w[0]["end"]) - .5) < .02, w)
    m = vo.map_words(["Mua", "ngay", "đi"], [type("W", (), {"word": "mua", "start": .1, "end": .3})(), type("W", (), {"word": "đi", "start": .6, "end": .8})()], 1.0)
    check("mốc từng chữ: chữ bộ nhận dạng bỏ sót được nội suy, giữ đúng lời kịch bản", m[0] == (.1, .3) and .3 <= m[1][0] < m[1][1] <= .6 and m[2] == (.6, .8), m)


if __name__ == "__main__":
    main()
