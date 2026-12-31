#!/usr/bin/env python3
"""voice — MỘT lệnh cho mọi việc giọng đọc: đọc kịch bản có thẻ, TỰ CHỌN bộ đọc (VieNeu / VoiceStudio), tự chấm, đọc lại câu hỏng, ghép, xuất mốc từng chữ.

  python voice.py run   --config voice.json --script script.txt --out 03-audio-voice/voice.wav [--work <thư mục>] [--force]
  python voice.py check --script script.txt [--config voice.json]     kiểm thẻ + vùng giọng + IN KẾ HOẠCH bộ đọc (không đọc)
  python voice.py tags [--md]                                         bảng thẻ (--md: ghi TAGS_VI.md, sinh từ tags.json)
  python voice.py mix  --config voice.json                            đo trộn hai bộ đọc trên từng giọng (cho engine auto)
  python voice.py from-cast --cast cast.json --dir <thư mục>          chuyển cast.json cũ (duo-voice) sang voice.json + script.txt
  python voice.py duo  ...  /  python voice.py clone ...             lối tắt sang duo-voice.py / clone-voice.py (lệnh cũ vẫn chạy)

script.txt — mỗi dòng một câu; "cau: …" chọn giọng (không ghi thì dùng giọng mặc định); "#" là ghi chú; "---" hoặc "# cảnh …" sang cảnh mới.
  Thẻ: tiếng Việt hoặc tiếng Anh kiểu ElevenLabs, trộn trong cùng kịch bản — danh sách duy nhất ở ../tags.json (bảng: ../TAGS_VI.md).
  [excited] [whispers, playful] [sarcastic] [laughs] [gasps] [pause] [slowly] [thunder] … / [vui] [thì thầm] [cười] [nghỉ 0.5s] [nhấn]…[/nhấn]
  Thẻ cảm xúc / cách nói giữ tới thẻ cảm xúc kế tiếp hoặc hết dòng; dòng mới trung tính. Thẻ không bao giờ bị đọc ra hay lên phụ đề; thẻ lạ → dừng.
voice.json — {"vung": "bac", "macDinh": "cau", "voices": {"cau": {"preset" | "blend" | "giong" (giọng đã duyệt) | "ref"+"refText", tính cách…}},
              "tenRieng": ["Mít", "Na"], "lexicon": "auto", "kiem": {"dungLoi": 0.9, "docLai": 2, "trongTai": true},
              "engine": "auto", "thuongMai": false, "thoiGianToiDa": 600}
  "engine": "auto" (mặc định) | "vieneu" | "voicestudio" — ghi ở cả file hoặc từng giọng; ghi tay luôn thắng. auto: thương mại / chưa cài → chỉ VieNeu;
  còn lại chọn theo ngữ cảnh cho từng (nhân vật × cảnh), chạy theo nhóm bộ đọc (mỗi mô hình nạp một lần), hỏng thì cả khối sang bộ đọc kia.
Mỗi câu đọc 1 bản; chỉ đọc lại khi chấm hỏng. Câu không đổi lấy từ bộ nhớ đệm. Không atempo, không đổi cao độ.
"""
import argparse, difflib, hashlib, importlib.util, json, os, re, subprocess, sys, time
import numpy as np

os.environ.setdefault("HF_HUB_OFFLINE", "1")  # mô hình đã có sẵn trên máy: không gọi mạng
HERE = os.path.dirname(os.path.abspath(__file__))
_d = importlib.util.spec_from_file_location("duo", os.path.join(HERE, "duo-voice.py")); duo = importlib.util.module_from_spec(_d); _d.loader.exec_module(duo)
cv = duo.cv
SR = 48000
VERSION = "voice-4"

# ---------------------------------------------------------------- thẻ (nguồn duy nhất: ../tags.json — bộ Content Creator viết đúng các thẻ này)
TAGS_FILE = os.path.join(os.path.dirname(HERE), "tags.json")
TAGDB = json.load(open(TAGS_FILE, encoding="utf-8"))
PAUSE = re.compile(r"^(?:nghỉ|nghi|pause)\s*([\d]+(?:[.,]\d+)?)\s*(s|giây|ms)?$")
SFX_FREE = re.compile(r"^(?:sfx|âm thanh|am thanh|hiệu ứng|hieu ung)\s*:\s*(.+)$")
NATIVE_VIENEU = ("[cười]", "[thở dài]", "[hắng giọng]")  # VieNeu đọc được ba thẻ này; thẻ phản ứng khác do bộ đọc tự đổi hoặc bỏ (có báo)


def _key(s):
    return re.sub(r"\s+", " ", s.strip().lower())


LOOKUP = {}
for _t in TAGDB["tags"]:
    for _a in [_t["ten"], *_t["vi"], *_t["en"]]: LOOKUP.setdefault(_key(_a), _t)
CLOSE = {**{"/" + a: "nhấn" for a, t in LOOKUP.items() if t["caiDat"].get("span") == "nhấn"},
         **{"/" + a: "chậm" for a, t in LOOKUP.items() if t["caiDat"].get("slow")}}
EMPH_DB, SLOW_GAP, SEG_GAP = 3.0, 0.07, 0.16
PAD_HEAD, PAD_TAIL = .04, .10; PAD = PAD_HEAD + PAD_TAIL


class TagError(ValueError):
    pass


class EngineError(SystemExit):
    """Bộ đọc hỏng (chưa cài, không khởi động, lỗi giấy phép…): chế độ auto chuyển cả khối sang bộ đọc kia nếu giấy phép cho phép."""


def find_tag(k):
    """Thẻ trong tags.json (chấp nhận biến thể thường gặp: whisper / whispers / whispering / whispered, slow / slowly…)."""
    for v in (k, re.sub(r"s$", "", k), re.sub(r"es$", "", k), re.sub(r"ing$", "", k), re.sub(r"ing$", "e", k), re.sub(r"ed$", "", k), re.sub(r"d$", "", k), re.sub(r"ly$", "", k)):
        if v in LOOKUP: return LOOKUP[v]
    return None


def merge_feel(cs):
    """Gộp các thẻ cảm xúc / cách nói viết chung một ngoặc. Thì thầm thắng về chất giọng (mẫu thì thầm), cảm xúc kia cho dấu câu + dải cao độ."""
    f = {"dB": 0.0, "tam": 1.0, "nhip": 1.0, "toc": 1.0}
    emos = [c["emo"] for c in cs if c.get("emo")]; other = next((e for e in reversed(emos) if e != "thì thầm"), None)
    f["emo"] = "thì thầm" if "thì thầm" in emos else other
    if f["emo"] == "thì thầm" and other: f["tamTu"] = other; f["dau"] = duo.EMO[other]["dau"]
    for c in cs:
        f["dB"] += c.get("dB", 0); f["tam"] *= c.get("tam", 1); f["nhip"] *= c.get("nhip", 1); f["toc"] *= c.get("toc", 1)
        if c.get("dau"): f["dau"] = c["dau"]
    return f


def parse_line(text, n=0):
    """Một câu kịch bản → các đoạn: {"emo", "mod", "slow", "words": [(chữ, nhấn)], "native": {vị trí: [thẻ]}, "sfx": {vị trí: [mô tả]}, "pause"}.
    Phạm vi: thẻ cảm xúc / cách nói giữ tới thẻ cảm xúc / cách nói kế tiếp hoặc hết dòng; thẻ nhịp giữ tới thẻ nhịp khác / [normal] / hết dòng;
    phản ứng, nghỉ, SFX chỉ tại chỗ. Dòng mới luôn bắt đầu trung tính."""
    segs, lead, feel, pace, emph, label = [], 0.0, {}, {}, False, None

    def mod():
        m = {"dB": feel.get("dB", 0.0), "tam": feel.get("tam", 1.0), "nhip": feel.get("nhip", 1.0) * pace.get("nhip", 1.0), "toc": feel.get("toc", 1.0) * pace.get("toc", 1.0)}
        m = {k: round(v, 3) for k, v in m.items() if abs(v - (0.0 if k == "dB" else 1.0)) > 1e-9}
        for k in ("dau", "tamTu"):
            if feel.get(k): m[k] = feel[k]
        return m

    def new():
        return {"emo": feel.get("emo"), "mod": mod(), "slow": bool(pace.get("slow")), "words": [], "native": {}, "sfx": {}, "pause": 0.0, "the": label}

    def close():
        nonlocal cur
        if cur["words"]: segs.append(cur)
        elif segs:
            for k in ("native", "sfx"):
                for v in cur[k].values(): segs[-1][k].setdefault(len(segs[-1]["words"]), []).extend(v)
        cur = new()

    def restate():
        nonlocal cur
        if cur["words"]: close()
        else: cur.update({"emo": feel.get("emo"), "mod": mod(), "slow": bool(pace.get("slow")), "the": label})

    def pause(sec, raw):
        nonlocal lead
        if not 0 < sec <= 5: raise TagError(f"câu {n}: [{raw}] — khoảng nghỉ phải từ 0 đến 5 giây")
        if cur["words"]: cur["pause"] += sec; close()
        elif segs: segs[-1]["pause"] += sec
        else: lead += sec  # đầu câu: khoảng nghỉ TRƯỚC câu (thay khoảng nghỉ tự động)
    cur = new()
    for part in re.split(r"(\[[^\]]*\])", text):
        if not part: continue
        if not part.startswith("["):
            for w in part.split():
                if re.fullmatch(r"[.,!?…;:]+", w) and cur["words"]: cur["words"][-1] = (cur["words"][-1][0] + w, cur["words"][-1][1])  # dấu câu sau thẻ đóng dính vào chữ trước
                else: cur["words"].append((w, emph))
            continue
        raw = part[1:-1].strip(); whole = _key(raw)
        items = [whole] if (PAUSE.match(whole.replace(",", ".")) or SFX_FREE.match(whole) or find_tag(whole)) else [x for x in (_key(y) for y in raw.split(",")) if x]
        feels, pace_new = [], None
        for k in items:
            m = PAUSE.match(k.replace(",", "."))
            if m: pause(float(m.group(1)) / (1000 if m.group(2) == "ms" else 1), raw); continue
            m = SFX_FREE.match(k)
            if m: cur["sfx"].setdefault(len(cur["words"]), []).append(m.group(1).strip()); continue
            if k in CLOSE:
                if CLOSE[k] == "nhấn":
                    if not emph: raise TagError(f"câu {n}: [/nhấn] không có [nhấn] mở")
                    emph = False
                else:
                    if not pace.get("slow"): raise TagError(f"câu {n}: [/chậm] không có [chậm] mở")
                    pace_new = {}
                continue
            t = find_tag(k)
            if t is None:
                if "accent" in k or k.startswith("giọng "): raise TagError(f"câu {n}: [{raw}] — chưa hỗ trợ thẻ giọng vùng / giọng ngoại: giọng do giọng đọc đã chọn quyết định (\"vung\" trong voice.json)")
                sug = difflib.get_close_matches(k, list(LOOKUP) + ["nghỉ 0.5s", "pause 0.5s", "sfx: coin drop"], n=1, cutoff=.5)
                raise TagError(f"câu {n}: thẻ lạ [{raw}]" + (f" — có phải [{sug[0]}]?" if sug else " — xem `voice.py tags`") + " (dừng trước khi đọc)")
            c = t["caiDat"]
            if t["muc"] == "chua-ho-tro": raise TagError(f"câu {n}: [{raw}] — chưa hỗ trợ: {t['ghiChu']}")
            if c.get("sfx"): cur["sfx"].setdefault(len(cur["words"]), []).append(k)
            elif c.get("span") == "nhấn":
                if emph: raise TagError(f"câu {n}: [nhấn] mở hai lần")
                emph = True
            elif c.get("reset"): feel, pace_new, label = {}, {}, None; restate()
            elif set(c) == {"pause"}: pause(c["pause"], raw)
            elif c.get("native"): cur["native"].setdefault(len(cur["words"]), []).append(c["native"])
            elif t["nhom"] == "nhip": pace_new = dict(c)
            else: feels.append(c)
        if feels: feel = merge_feel(feels); label = raw
        if pace_new is not None: pace = pace_new
        if feels or pace_new is not None: restate()
    if emph: raise TagError(f"câu {n}: thiếu [/nhấn]")
    close()
    if not segs: raise TagError(f"câu {n}: không có lời")
    if lead: segs[0]["lead"] = lead
    return segs


def seg_text(s):
    return " ".join(w for w, _ in s["words"])


def engine_text(s, with_tag=True):
    """Lời đưa cho bộ đọc: thẻ phản ứng đúng chỗ + dấu câu theo cảm xúc. Lời phụ đề = seg_text (không bao giờ có thẻ)."""
    out = []
    for i, (w, _) in enumerate(s["words"]):
        out += s["native"].get(i, []) if with_tag else []; out.append(w)
    t = " ".join(out); e = duo.EMO.get(s["emo"] or ""); dau = (s.get("mod") or {}).get("dau") or (e or {}).get("dau")
    if dau:
        t = (t.rstrip(".!?…") + dau) if t[-1:] in ".!?…" and not t.endswith(("...", "?!", "!?")) else (t if t[-1:] in ".!?…" else t + dau)
    if with_tag and s["native"].get(len(s["words"])): t += " " + " ".join(s["native"][len(s["words"])])  # thẻ cuối đoạn đứng SAU dấu câu
    tag = (e or {}).get("tag")
    if with_tag and tag in NATIVE_VIENEU and tag not in sum(s["native"].values(), []): t = f"{tag} {t}"
    return t


def parse_script(path, cfg):
    voices = cfg.get("voices") or {}; canh = 0; dflt = cfg.get("macDinh") or (next(iter(voices)) if len(voices) == 1 else None); lines = []
    for n, raw in enumerate(open(path, encoding="utf-8").read().splitlines(), 1):
        t = raw.strip()
        if re.match(r"^(-{3,}|#+\s*(cảnh|canh|scene)\b)", t, re.I): canh += bool(lines); continue  # sang cảnh mới
        if not t or t.startswith("#"): continue
        m = re.match(r"^([\w-]+)\s*:\s*(.+)$", t)
        who, body = (m.group(1), m.group(2)) if m and m.group(1) in voices else (dflt, t)
        if who is None: raise TagError(f"dòng {n}: không rõ giọng — ghi 'tên: …' hoặc đặt \"macDinh\" trong voice.json")
        lines.append({"n": n, "who": who, "raw": body, "segs": parse_line(body, n), "canh": canh})
    return lines


# ---------------------------------------------------------------- bộ đọc, bộ chấm (nạp một lần)
class VieNeuEngine:
    name = "vieneu"

    def __init__(self):
        self.tts = None; self.voices = {}

    def load(self):
        if self.tts is None:
            from vieneu import Vieneu
            t = time.time(); self.tts = Vieneu(); self.load_s = time.time() - t
        return self.tts

    def version(self):
        from importlib.metadata import version
        return "vieneu " + version("vieneu")

    def voice(self, spec):
        k = json.dumps({x: spec.get(x) for x in ("preset", "blend")}, ensure_ascii=False, sort_keys=True)
        if k not in self.voices:
            tts = self.load()
            if spec.get("blend"):
                parts = [(tts.get_preset_voice(b["name"]), float(b.get("w", 1))) for b in spec["blend"]]
                base = next((v for (v, _), b in zip(parts, spec["blend"]) if b.get("codes")), parts[0][0])
                e = sum(w * np.asarray(v["speaker_emb"], np.float32) / np.linalg.norm(v["speaker_emb"]) for v, w in parts)
                self.voices[k] = {**base, "speaker_emb": (e / np.linalg.norm(e) * np.linalg.norm(base["speaker_emb"])).astype(np.float32)}
            else:
                self.voices[k] = tts.get_preset_voice(spec["preset"])
        return self.voices[k]

    def synth(self, text, spec, out, seed, ref=None, ov=None, ph=None, ref_text=None):
        tts = self.load(); np.random.seed(int(seed) % (2 ** 32)); kw = {k: v for k, v in (("text_overrides", ov), ("phoneme_dict", ph)) if v}
        text = cv.vieneu_tags(text)
        a = tts.infer(text, ref_audio=ref, **kw) if ref else tts.infer(text, voice=self.voice(spec), **kw)
        tts.save(a, out)

    def embed(self, f):
        try:
            e, _ = self.load().encode_reference(f, denoise=False); return np.asarray(e, np.float32).reshape(-1)
        except Exception:
            return None


class VoiceStudioEngine:
    """VoiceStudio (AGPL) chạy như CHƯƠNG TRÌNH RIÊNG đã cài; suite chỉ gọi API nội bộ 127.0.0.1 của nó, không chứa mã của nó.
    Mặc định engine omnivoice-gguf (trọng số CC-BY-NC → đầu ra ghi "không dùng thương mại"). Chưa cài thì báo rõ, VieNeu vẫn chạy."""
    name = "voicestudio"
    REACT = {"[cười]": "[laughter]", "[thở dài]": "[sigh]", "[hít hơi]": "[surprise-ah]"}  # thẻ suite → thẻ phản ứng OmniVoice; [hắng giọng] không có → bỏ
    NONCOMMERCIAL = {"omnivoice", "omnivoice-gguf", "omnivoice-subprocess", "omnivoice-mlx"}

    @staticmethod
    def root_dir():
        return os.environ.get("VSS_VOICESTUDIO") or os.path.join(cv.TOOLS, "voicestudio")

    @classmethod
    def installed(cls):
        r = cls.root_dir(); py = os.path.join(r, "runtime", "venv", "Scripts" if os.name == "nt" else "bin", "python.exe" if os.name == "nt" else "python")
        return os.path.exists(py) and os.path.exists(os.path.join(r, "app", "resources", "backend", "main.py"))

    def __init__(self):
        self.root = os.environ.get("VSS_VOICESTUDIO") or os.path.join(cv.TOOLS, "voicestudio")
        self.port = int(os.environ.get("VSS_VOICESTUDIO_PORT", "3900")); self.url = f"http://127.0.0.1:{self.port}"
        self.proc = None; self.tts = None; self.load_s = 0.0; self.engines_used = set(); self._vn = None

    def _get(self, path, timeout=5):
        import urllib.request
        with urllib.request.urlopen(self.url + path, timeout=timeout) as r: return json.loads(r.read().decode("utf-8"))

    def _alive(self):
        try: return self._get("/health", 3).get("status") == "ok"
        except Exception: return False

    def env(self):
        r = self.root; e = dict(os.environ)
        e.update({"OMNIVOICE_DATA_DIR": os.path.join(r, "data"), "OMNIVOICE_ENGINES_DIR": os.path.join(r, "engines"), "OMNIVOICE_CACHE_DIR": os.path.join(r, "cache"),
                  "HF_HOME": os.path.join(r, "cache", "hf"), "OMNIVOICE_BIND_HOST": "127.0.0.1", "OMNIVOICE_PORT": str(self.port), "OMNIVOICE_TORCH_VARIANT": "cpu",
                  "PYTHONPATH": os.path.join(r, "app", "resources"), "PYTHONIOENCODING": "utf-8"})
        e.pop("HF_HUB_OFFLINE", None)  # VoiceStudio tự tải mô hình đã được duyệt khi cần
        return e

    def load(self):
        if self.tts: return self.tts
        t = time.time()
        if not self._alive():
            py = os.path.join(self.root, "runtime", "venv", "Scripts" if os.name == "nt" else "bin", "python.exe" if os.name == "nt" else "python")
            main = os.path.join(self.root, "app", "resources", "backend", "main.py")
            if not (os.path.exists(py) and os.path.exists(main)):
                raise EngineError(f"Chưa cài VoiceStudio ở {self.root} (cần app/ và runtime/) — đổi \"engine\" của giọng này về \"vieneu\", hoặc xem SKILL.md mục VoiceStudio.")
            log = open(os.path.join(self.root, "backend.log"), "ab")
            self.proc = subprocess.Popen([py, main], cwd=os.path.dirname(main), env=self.env(), stdout=log, stderr=log,
                                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            for _ in range(240):
                if self._alive(): break
                if self.proc.poll() is not None: raise EngineError(f"VoiceStudio không khởi động được (xem {self.root}\\backend.log)")
                time.sleep(1)
            else: raise EngineError("VoiceStudio khởi động quá 4 phút — dừng.")
        self.caps = self._get("/.well-known/voicestudio-speech", 30).get("tts_engines", {})
        self.ver = self._get("/health").get("version", "?")
        self.tts = True; self.load_s = time.time() - t
        return self.tts

    def version(self):
        v = getattr(self, "ver", "?")
        return f"voicestudio {v} ({', '.join(sorted(self.engines_used)) or '-'})"

    def close(self):
        if self.proc and self.proc.poll() is None:  # chỉ tắt tiến trình chính mình đã mở (cả các tiến trình con của nó)
            if os.name == "nt": subprocess.call(["taskkill", "/PID", str(self.proc.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else: self.proc.terminate()
            try: self.proc.wait(20)
            except Exception: self.proc.kill()
        self.proc = None

    def text(self, text, eng):
        tags = set((self.caps.get(eng) or {}).get("inline_tags", {}).get("reactions") or [])
        for vi, en in self.REACT.items(): text = text.replace(vi, en if en in tags else "")
        text = re.sub(r"\[[^\]]*\]", lambda m: m.group(0) if m.group(0) in tags else "", text)  # thẻ lạ KHÔNG BAO GIỜ gửi thô (VoiceStudio sẽ đọc ra)
        return re.sub(r"\s{2,}", " ", text).strip()

    def synth(self, text, spec, out, seed, ref=None, ov=None, ph=None, ref_text=None):
        import urllib.request, urllib.error, uuid
        self.load(); eng = spec.get("vsEngine", "omnivoice-gguf"); self.engines_used.add(eng)
        if ov:
            for k, v in sorted(ov.items(), key=lambda kv: -len(kv[0])): text = re.sub(rf"(?<!\w){re.escape(k)}(?!\w)", v, text, flags=re.I)
        fields = {"text": self.text(text, eng), "language": "vi", "engine": eng, "seed": str(int(seed) % 2 ** 31), "effect_preset": "raw",
                  "max_chunk_chars": "0", "pronounce": "false", **{k: str(v) for k, v in (spec.get("vsTuyChon") or {}).items()}}
        files = {}
        if ref:
            files["ref_audio"] = (os.path.basename(ref), open(ref, "rb").read()); fields["ref_text"] = ref_text or ""
        elif spec.get("thietKe"):
            fields["instruct"] = spec["thietKe"]
        b = uuid.uuid4().hex; body = b""
        for k, v in fields.items(): body += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode("utf-8")
        for k, (fn, data) in files.items():
            body += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"; filename=\"{fn}\"\r\nContent-Type: audio/wav\r\n\r\n".encode() + data + b"\r\n"
        body += f"--{b}--\r\n".encode()
        rq = urllib.request.Request(self.url + "/generate", data=body, headers={"Content-Type": f"multipart/form-data; boundary={b}"})
        try:
            with urllib.request.urlopen(rq, timeout=1800) as r: open(out, "wb").write(r.read())
        except urllib.error.HTTPError as e:
            d = e.read().decode("utf-8", "replace")
            if "model_licence_required" in d: raise EngineError("VoiceStudio: giấy phép mô hình chưa được chấp nhận — chủ máy cần tự chấp nhận trong VoiceStudio (Model Catalogue) trước.")
            raise EngineError(f"VoiceStudio lỗi {e.code}: {d[:300]}")
        except (urllib.error.URLError, OSError) as e:
            raise EngineError(f"VoiceStudio không trả lời: {e}")

    def embed(self, f):  # đo giống giọng bằng bộ mã hoá VieNeu cho MỌI engine → so sánh được với nhau
        if self._vn is None: self._vn = VieNeuEngine()
        return self._vn.embed(f)


class OmniCppEngine:
    """Chỗ dành cho bộ đọc nhẹ omnivoice.cpp (trọng số CC-BY-NC). Chưa cài thì báo rõ, không bao giờ là bắt buộc."""
    name = "omnicpp"

    def __init__(self):
        self.exe = next((os.path.join(cv.TOOLS, "omnivoice-cpp", f) for f in ("tts-server.exe", "tts-server") if os.path.exists(os.path.join(cv.TOOLS, "omnivoice-cpp", f))), None)

    def load(self):
        if not self.exe: raise EngineError("Chưa cài omnivoice.cpp ở .tools/omnivoice-cpp — bộ đọc chính VieNeu vẫn dùng được (\"engine\": \"vieneu\").")
        raise EngineError("omnivoice.cpp: phần nối chưa làm trong bản này.")


class W:
    """Một chữ nghe được (chung cho VietASR và whisper)."""
    def __init__(self, word, start, end): self.word, self.start, self.end = word, float(start), float(end)


class VietASR:
    def __init__(self):
        self.p = None; self.py = cv.find_vietasr_python()

    def __call__(self, f):
        if not self.py: return None
        if self.p is None:
            self.p = subprocess.Popen([self.py, "-I", os.path.join(HERE, "asr_worker.py"), "--serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                      text=True, encoding="utf-8", env=dict(os.environ, VIETASR_OFFLINE="1", PYTHONIOENCODING="utf-8"))
            json.loads(self.p.stdout.readline())
        self.p.stdin.write(os.path.abspath(f) + "\n"); self.p.stdin.flush()
        return json.loads(self.p.stdout.readline())

    def close(self):
        if self.p: self.p.stdin.close(); self.p.wait(timeout=30)


def whisper_words(f):
    segs = cv.transcribe(f, words=True)
    return " ".join(s.text.strip() for s in segs), [w for s in segs for w in (s.words or [])]


# ---------------------------------------------------------------- hiệu ứng thẻ (đo được)
def map_words(script_words, heard_words, dur):
    """Mốc thời gian cho từng chữ của KỊCH BẢN (không phải chữ nghe được): khớp theo chữ, chữ không khớp thì nội suy."""
    a = [cv.norm(w) or w.lower() for w in script_words]; b = [cv.norm(w.word) for w in heard_words]; T = [None] * len(a)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op in ("equal", "replace") and (i2 - i1) == (j2 - j1):
            for k in range(i2 - i1): T[i1 + k] = (float(heard_words[j1 + k].start), float(heard_words[j1 + k].end))
    known = [i for i, t in enumerate(T) if t]
    for i in range(len(T)):
        if T[i]: continue
        lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
        s0 = T[lo][1] if lo is not None else 0.0; e0 = T[hi][0] if hi is not None else dur
        cnt = (hi if hi is not None else len(T)) - (lo if lo is not None else -1) - 1; pos = i - (lo if lo is not None else -1)
        step = max(e0 - s0, 0.05 * cnt) / max(cnt, 1); T[i] = (s0 + step * (pos - 1), s0 + step * pos)
    return T


def apply_emph(x, sr, times, flags, gain_db=EMPH_DB, ramp=0.025):
    g = np.ones(len(x), np.float32); r = int(ramp * sr); k = 10 ** (gain_db / 20)
    i = 0
    while i < len(flags):
        if not flags[i]: i += 1; continue
        j = i
        while j + 1 < len(flags) and flags[j + 1]: j += 1
        a, b = int(times[i][0] * sr), min(len(x), int(times[j][1] * sr))
        g[a:b] = k; g[max(0, a - r):a] = np.linspace(1, k, a - max(0, a - r)); g[b:b + r] = np.linspace(k, 1, len(g[b:b + r]))
        i = j + 1
    return (x * g).astype(np.float32)


def apply_slow(x, sr, times, gap=SLOW_GAP):
    """Chèn khoảng lặng ngắn ở ranh giới chữ (điểm qua 0 gần nhất) — chậm lại mà không kéo giãn giọng. Trả (âm thanh, mốc mới)."""
    if len(times) < 2: return x, times
    cuts = []
    for (_, e), (s, _) in zip(times, times[1:]):
        c = int((e + s) / 2 * sr); zc = np.where(np.diff(np.signbit(x[max(0, c - 240): c + 240])))[0]
        cuts.append(max(0, c - 240) + int(zc[np.argmin(np.abs(zc - 240))]) if len(zc) else c)
    parts, prev, z = [], 0, np.zeros(int(gap * sr), np.float32); f = int(.004 * sr)
    for c in cuts:
        p = x[prev:c].copy()
        if len(p) > 2 * f: p[-f:] *= np.linspace(1, 0, f)
        if prev and len(p) > 2 * f: p[:f] *= np.linspace(0, 1, f)
        parts += [p, z]; prev = c
    last = x[prev:].copy()
    if len(last) > f: last[:f] *= np.linspace(0, 1, f)
    parts.append(last); y = np.concatenate(parts)
    new = [(s + gap * i, e + gap * i) for i, (s, e) in enumerate(times)]
    return y.astype(np.float32), new


def trim(x, sr):
    on = np.where(np.abs(x) > .01)[0]
    if not len(on): return x[:0], 0
    s0, e0 = max(0, on[0] - int(PAD_HEAD * sr)), min(len(x), on[-1] + int(PAD_TAIL * sr)); y = x[s0:e0].copy(); f = min(int(.008 * sr), len(y) // 2)
    if f: y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y, s0 / sr


def edge_cut(x, sr):
    """Bản đọc gốc bắt đầu/dừng giữa tiếng? (20 ms mép to hơn 0,35 lần mức tiếng nói)."""
    n = int(.02 * sr); a = np.abs(x) > .01
    if len(x) < 4 * n or not a.any(): return []
    act = np.sqrt((x[a] ** 2).mean()); rms = lambda y: np.sqrt((y ** 2).mean())
    return [w for w, y in (("cụt đầu câu (bản đọc bắt đầu giữa tiếng)", x[:n]), ("cụt cuối câu (bản đọc dừng giữa tiếng)", x[-n:])) if rms(y) > .35 * act]


def assemble_line(parts, sr):
    """Ghép các đoạn của một câu: chuẩn độ to, độ to cảm xúc, khoảng nghỉ thẻ [nghỉ] đúng số giây. Trả (âm thanh, chữ có mốc)."""
    out, words, cur = [], [], 0.0
    T = [(trim(p["x"], sr), p) for p in parts]; T = [((y, off), p) for (y, off), p in T if len(y)]
    for k, ((y, off), p) in enumerate(T):
        act = np.abs(y) > .01; y = y * (0.115 / np.sqrt((y[act] ** 2).mean())) * 10 ** (p.get("dB", 0) / 20)
        words += [{"w": w, "start": round(cur + s - off, 3), "end": round(cur + e - off, 3)} for w, (s, e) in zip(p["words"], p["times"])]
        out.append(y.astype(np.float32)); cur += len(y) / sr
        if k < len(T) - 1:
            on = np.where(np.abs(y) > .01)[0]; tail = (len(y) - 1 - on[-1]) / sr
            ny = T[k + 1][0][0]; head = np.where(np.abs(ny) > .01)[0][0] / sr
            g = max(0.0, (p["pause"] or SEG_GAP * p.get("nhip", 1)) - tail - head)  # khoảng lặng NGHE ĐƯỢC đúng bằng số giây của thẻ
            out.append(np.zeros(int(round(g * sr)), np.float32)); cur += g
    x = np.concatenate(out) if out else np.zeros(1, np.float32)
    return np.clip(x, -.95, .95).astype(np.float32), words


# ---------------------------------------------------------------- chọn bộ đọc (engine "auto")
STATS_F = os.path.join(cv.TOOLS, "voice-stats.json")  # kết quả đo theo giọng × bộ đọc × cảm xúc, tốc độ máy, phép đo trộn — chỉ trên máy này
RATE0 = {"vieneu": 6.0, "voicestudio": 15.0, "omnicpp": 15.0}  # giây máy / giây tiếng (đọc + chấm + mẫu cảm xúc lần đầu), đo 2026-12-27 trên máy này; tự cập nhật theo từng lượt
LOAD0 = {"vieneu": 25.0, "voicestudio": 60.0, "omnicpp": 30.0}
ENG_ORDER = ["vieneu", "voicestudio", "omnicpp"]
STRONG = {"vui": "[cười] Ha ha! Trời ơi, lãi rồi! Lãi thật rồi!", "ngạc nhiên": "[hít hơi] Ơ! Thật á? Sao lại thế được?"}  # câu mẫu mạnh hơn khi mẫu thường không đạt


def load_stats():
    try: return json.load(open(STATS_F, encoding="utf-8"))
    except Exception: return {}


def save_stats(st):
    try:
        os.makedirs(os.path.dirname(STATS_F), exist_ok=True); json.dump(st, open(STATS_F, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except OSError: pass


def voice_base_key(v):
    """Danh tính giọng KHÔNG phụ thuộc bộ đọc — để so hai bộ đọc trên cùng một giọng."""
    ident = {x: v.get(x) for x in ("preset", "blend", "giong", "thietKe")}
    if v.get("ref") and not v.get("giong"): ident["ref"] = os.path.basename(v["ref"])
    return hashlib.sha1(json.dumps(ident, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def voice_kind(v):
    if v.get("thietKe") and not v.get("ref") and not v.get("giong"): return "design"
    return "preset" if (v.get("preset") or v.get("blend")) else "clone"


def pin_of(cfg, who):
    e = cfg["voices"][who].get("engine") or cfg.get("engine") or "auto"
    return None if e == "auto" else e


def rate(st, eng):
    r = (st.get("toc") or {}).get(eng)
    return r[0] / r[1] if r and r[1] > 20 else RATE0.get(eng, 8.6)


def line_feats(l):
    nat = [t for s in l["segs"] for v in s["native"].values() for t in v]; words = sum(len(s["words"]) for s in l["segs"])
    return {"gasp": nat.count("[hít hơi]"), "throat": nat.count("[hắng giọng]"), "words": words, "emos": [s["emo"] for s in l["segs"] if s["emo"]],
            "expr": any(s["emo"] or s["mod"] or s["native"] for s in l["segs"]), "sec": words / 4.0 + sum(s["pause"] for s in l["segs"])}


def learned(st, v, emos):
    """Chênh lệch đã đo (VoiceStudio − VieNeu) trên chính giọng này, theo các cảm xúc của khối: đúng lời + 0,6 × hợp cảm xúc."""
    g = (st.get("giong") or {}).get(voice_base_key(v)) or {}; d = []
    for e in emos or ["-"]:
        a, b = (g.get("voicestudio") or {}).get(e), (g.get("vieneu") or {}).get(e)
        if a and b and a[0] >= 2 and b[0] >= 2: d.append((a[1] + .6 * a[2]) / a[0] - (b[1] + .6 * b[2]) / b[0])
    return round(float(np.clip(3 * np.mean(d), -1.5, 1.5)), 2) if d else 0.0


def make_plan(cfg, lines, st=None, vs_ok=None):
    """Kế hoạch đọc, mỗi câu MỘT bộ đọc. Luật cứng trước: ghim tay thắng; dự án thương mại hoặc máy chưa cài VoiceStudio → chỉ VieNeu.
    Rồi chọn theo ngữ cảnh cho từng khối (người nói × cảnh) để giọng nhân vật đồng nhất; chỉ đổi riêng một câu khi phép đo trộn của giọng đó đạt."""
    st = load_stats() if st is None else st
    use = voice_use(cfg); inst = VoiceStudioEngine.installed() if vs_ok is None else vs_ok; allow = inst and use == "personal"
    why_no = None if allow else ("dự án tính là thương mại → chỉ VieNeu" if use != "personal" else "máy chưa cài VoiceStudio → VieNeu")
    blocks = {}
    for i, l in enumerate(lines): blocks.setdefault((l["who"], l.get("canh", 0)), []).append(i)
    plan, info = [None] * len(lines), []
    for (who, canh), idx in blocks.items():
        v = cfg["voices"][who]; F = [line_feats(lines[i]) for i in idx]; pin = pin_of(cfg, who); kind = voice_kind(v); sc = None
        if pin: eng, why = pin, "ghim tay"
        elif kind == "design":
            if not allow: raise TagError(f"giọng {who} là giọng thiết kế (thietKe) — chỉ VoiceStudio làm được, mà {why_no}")
            eng, why = "voicestudio", "giọng thiết kế: chỉ VoiceStudio làm được"
        elif not allow: eng, why = "vieneu", why_no
        else:
            sc, wl = 0.0, []
            if kind == "clone": sc += 1.0; wl.append("giọng thật: VoiceStudio giống hơn (đo 0,85 so với 0,71)")
            else: sc -= 1.5; wl.append("giọng có sẵn của VieNeu")
            g, t = sum(f["gasp"] for f in F), sum(f["throat"] for f in F)
            if g: sc += .6 * g; wl.append(f"{g} thẻ hít hơi (chỉ VoiceStudio có)")
            if t: sc -= .6 * t; wl.append(f"{t} thẻ hắng giọng (chỉ VieNeu có)")
            d = learned(st, v, [e for f in F for e in f["emos"]])
            if d: sc += d; wl.append(f"kết quả đã đo trên giọng này {d:+.2f}")
            if sum(f["words"] for f in F) > 150 and sum(f["expr"] for f in F) / len(F) < .2: sc -= 2; wl.append("đọc dài, ít thẻ → VieNeu nhanh hơn")
            eng, why = ("voicestudio" if sc > 0 else "vieneu"), "; ".join(wl)
        for i in idx: plan[i] = {"eng": eng, "why": why, "khoi": f"{who}·cảnh {canh + 1}"}
        info.append({"who": who, "canh": canh, "idx": idx, "eng": eng, "why": why, "sc": sc, "pin": sc is None})
    for b in info:  # đổi riêng từng câu trong khối: chỉ khi trộn hai bộ đọc trên giọng này đã đo và đạt
        if b["pin"]: continue
        mx = (st.get("tron") or {}).get(voice_base_key(cfg["voices"][b["who"]])) or {}
        for i in b["idx"]:
            f = line_feats(lines[i]); want = "voicestudio" if f["gasp"] > f["throat"] else "vieneu" if f["throat"] > f["gasp"] else None
            if want and want != b["eng"]:
                b["canTron"] = not mx
                if mx.get("dat"): plan[i] = {**plan[i], "eng": want, "why": f"đổi riêng câu này ({'hít hơi' if want == 'voicestudio' else 'hắng giọng'}); trộn được (giống {mx['giong']:.2f})"}
                else: plan[i] = {**plan[i], "why": plan[i]["why"] + ("; chưa đo trộn → giữ một bộ đọc" if not mx else f"; trộn nghe ra (giống {mx['giong']:.2f}) → giữ một bộ đọc")}
    est = lambda: estimate(lines, plan, st)
    budget = cfg.get("thoiGianToiDa")
    if budget:
        for b in sorted([b for b in info if not b["pin"] and b["eng"] == "voicestudio"], key=lambda b: b["sc"]):
            if est()["tong"] <= float(budget): break
            for i in b["idx"]: plan[i] = {**plan[i], "eng": "vieneu", "why": f"vượt ngân sách {budget} s → VieNeu (nhanh gấp ~{RATE0['voicestudio'] / RATE0['vieneu']:.1f})"}
            b["eng"] = "vieneu"
    return plan, info, {"allow": allow, "use": use, "installed": inst, "uoc": est()}


def estimate(lines, plan, st):
    e = {}
    for l, p in zip(lines, plan): e[p["eng"]] = e.get(p["eng"], 0.0) + line_feats(l)["sec"] * rate(st, p["eng"])
    e = {k: round(v + LOAD0.get(k, 30), 0) for k, v in e.items()}
    return {**e, "tong": sum(e.values())}


def print_plan(lines, plan, ctx, info):
    print(f"Kế hoạch bộ đọc ({'VoiceStudio được dùng' if ctx['allow'] else 'chỉ VieNeu'}; mục đích: {'cá nhân' if ctx['use'] == 'personal' else 'thương mại'}):")
    rows = {}
    for i, p in enumerate(plan): rows.setdefault((p["khoi"], p["eng"], p["why"]), {**p, "cau": []})["cau"].append(i + 1)
    rows = sorted(rows.values(), key=lambda r: r["cau"][0])
    for r in rows:
        c = r["cau"]; cs = f"{c[0]}" if len(c) == 1 else f"{c[0]}–{c[-1]}" if c == list(range(c[0], c[-1] + 1)) else ",".join(map(str, c))
        print(f"  {r['khoi']:14} câu {cs:18} → {r['eng']:11} {r['why']}")
    u = ctx["uoc"]; print("Ước tính máy:", " + ".join(f"{k} {int(v)} s" for k, v in u.items() if k != "tong"), f"= ~{int(u['tong'] // 60)} phút {int(u['tong'] % 60)} s")


class Runner:
    def __init__(self, cfg, base, work, force=False):
        self.cfg, self.base, self.work, self.force = cfg, base, work, force
        self._engs = {}; self._spec = {}; self.st = load_stats(); self.duPhong = []
        self.asr2 = VietASR(); self.stats = {"doc": 0, "docLai": 0, "dem": 0, "giayDoc": 0.0, "giayCham": 0.0, "trongTai": 0, "giayTrongTai": 0.0}
        k = cfg.get("kiem") or {}; self.thr, self.retake = float(k.get("dungLoi", .9)), int(k.get("docLai", 2)); self.referee = bool(k.get("trongTai", True))
        self.ten = {cv.norm(t) for t in cfg.get("tenRieng", [])}
        os.makedirs(os.path.join(work, "cache"), exist_ok=True); os.makedirs(os.path.join(work, "refs"), exist_ok=True)
        rf = os.path.join(work, "refs", "refs.json"); self.refs_f = rf; self.R = json.load(open(rf, encoding="utf-8")) if os.path.exists(rf) else {}
        self.ov = self.ph = None; self.info = {}

    ENGINES = {"vieneu": VieNeuEngine, "voicestudio": VoiceStudioEngine, "omnicpp": OmniCppEngine}

    def E(self, name):
        """Bộ đọc theo tên; mỗi bộ nạp MỘT lần cho cả lượt. VoiceStudio đo giống giọng bằng chính bộ mã hoá của VieNeu đã nạp (không nạp hai lần)."""
        if name not in self.ENGINES: raise TagError(f"Bộ đọc không có: {name} (có: auto, {', '.join(self.ENGINES)})")
        if name not in self._engs:
            self._engs[name] = self.ENGINES[name]()
            if name != "vieneu": self._engs[name]._vn = self.E("vieneu")
        return self._engs[name]

    def ref_text(self, v, f):
        for row in self.R.values():
            for h in (row.values() if isinstance(row, dict) else ()):
                if isinstance(h, dict) and h.get("file") == f: return h.get("text")
        if f == v.get("_thietKeRef"): return v.get("_thietKeText")
        return v.get("refText")

    def spec(self, who, eng):
        if (who, eng) in self._spec: return dict(self._spec[(who, eng)])
        v = dict(self.cfg["voices"][who]); v["engine"] = eng
        if v.get("giong"):
            g = cv.load_voice(v["giong"]); v["ref"], v["refText"] = g["ref"], g["refText"]
        elif v.get("ref") and not os.path.isabs(v["ref"]): v["ref"] = os.path.join(self.base, v["ref"])
        if v.get("thietKe") and not v.get("ref"):  # giọng thiết kế từ mô tả: đọc MỘT mẫu cố định (seed) rồi dùng làm giọng gốc → giọng ổn định
            ident = hashlib.sha1(json.dumps([eng, v.get("vsEngine"), v["thietKe"], v.get("seed", 42)]).encode()).hexdigest()[:10]
            f = os.path.join(self.work, "refs", f"thietke-{ident}.wav"); txt = v.get("cauMau") or duo.lines_for(self.cfg)[1]
            if not os.path.exists(f):
                self.E(eng).synth(txt, v, f, int(v.get("seed", 42))); self.stats["doc"] += 1
            v["ref"] = v["_thietKeRef"] = f; v["_thietKeText"] = txt
        if eng != "vieneu" and (v.get("preset") or v.get("blend")):  # bộ đọc khác không có giọng VieNeu: nhái theo một mẫu VieNeu của chính giọng đó
            f, txt = self.preset_sample(who); v["giongGoc"] = v.pop("preset", None) or "blend"; v.pop("blend", None); v["ref"], v["refText"] = f, txt
        self._spec[(who, eng)] = v
        return dict(v)

    def preset_sample(self, who):
        vk = self.vkey(who, "vieneu"); f = os.path.join(self.work, "refs", f"{vk}-chung.wav"); txt = duo.lines_for(self.cfg)[1]
        if not os.path.exists(f): self.E("vieneu").synth(txt, self.spec(who, "vieneu"), f, 11, ov=self.ov, ph=self.ph); self.stats["doc"] += 1
        return f, txt

    def vkey(self, who, eng):
        v = self.spec(who, eng); f = v.get("ref")
        ident = {x: v.get(x) for x in ("preset", "blend", "giong", "engine", "vsEngine", "thietKe", "giongGoc")}
        if f and os.path.exists(f): ident["ref"] = [os.path.basename(f), os.path.getsize(f), int(os.path.getmtime(f))]
        return hashlib.sha1(json.dumps(ident, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]

    def own_ref(self, v):
        return v.get("ref") if not (v.get("preset") or v.get("blend")) else None

    def check(self, f, text):
        """Bộ chấm chính VietASR (nhanh, có mốc từng chữ). Chỉ khi VietASR thấy lệch mới nghe thêm bằng whisper để phân biệt
        lỗi đọc thật với lỗi nghe nhầm: đạt khi một bộ nghe đúng >= dungLoi và bộ kia không lệch quá 0,2; tên riêng / thanh chỉ tính
        sai khi CẢ HAI bộ cùng nghe sai."""
        t = time.time(); abbr = self.info.get("abbr", ())
        miss = lambda heard: {k for k in self.ten if k in cv.norm(text).split() and k not in cv.norm(heard or "").split()}
        r2 = self.asr2(f); v = (r2 or {}).get("text"); a2 = cv.compare_masked(text, v, abbr)[0] if v is not None else None
        h, a1, ww = None, None, [W(x["w"], x["start"], x["end"]) for x in (r2 or {}).get("words", []) if x.get("start") is not None]
        if a2 is None or a2 < self.thr or miss(v):
            h, wh = whisper_words(f); a1 = cv.compare_masked(text, h, abbr)[0]
            if not ww: ww = wh
        big = None
        if a1 is None: acc, tv, tw, name_bad = a2, set(), set(), []
        else:
            sc = [x for x in (a1, a2) if x is not None]; acc = max(sc) if min(sc) >= max(sc) - .2 else sum(sc) / len(sc)
            tw = {x["chu"] for x in duo.tone_errors(text, h)}; tv = {x["chu"] for x in duo.tone_errors(text, v)} if v is not None else tw
            name_bad = sorted(((tw & tv) | (miss(h) & (miss(v) if v is not None else miss(h)))) & self.ten)
            split = a2 is not None and min(a1, a2) < self.thr <= max(a1, a2) and not (miss(h) and miss(v))  # chỉ khi một bộ cho đạt, bộ kia đánh trượt
            if split and self.referee:  # hai bộ chấm lệch nhau → trọng tài large-v3 (nạp khi cần, nhả cuối lượt)
                t3 = time.time(); big = " ".join(z.text.strip() for z in cv.transcribe_accurate(f)); a3 = cv.compare_masked(text, big, abbr)[0]
                self.stats["trongTai"] += 1; self.stats["giayTrongTai"] += time.time() - t3
                acc = a3; tb = {x["chu"] for x in duo.tone_errors(text, big)}
                tw, tv = (tw | tv) & tb, (tw | tv) & tb  # lỗi thanh / tên chỉ tính khi trọng tài cũng nghe thấy
                name_bad = sorted(((tw & tv) | ((miss(h) | miss(v)) & miss(big))) & self.ten)
        x = cv.decode(f); clip = float(np.mean(np.abs(x) > .985) * 100)
        self.stats["giayCham"] += time.time() - t
        return {"dungLoi": round(acc, 3), "vietasr": v, "whisper": h, "trongTai": big, "tenSai": name_bad, "clip": round(clip, 3),
                "saiThanh": sorted(tw & tv), "_words": ww, "dur": len(x) / 16000}

    def close(self):
        """Nhả mọi thứ mình đã mở (cả khi lỗi giữa chừng): VietASR, large-v3, backend VoiceStudio."""
        try: self.asr2.close()
        except Exception: pass
        cv.release_big()
        for x in self._engs.values():
            if hasattr(x, "close"): x.close()

    def sim(self, a, b):
        e1, e2 = self.E("vieneu").embed(a), self.E("vieneu").embed(b)
        return float(e1 @ e2 / (np.linalg.norm(e1) * np.linalg.norm(e2))) if e1 is not None and e2 is not None else None

    def emo_ref(self, who, e, eng):
        """Mẫu cảm xúc của chính giọng đó trên bộ đọc đó (tạo một lần, lưu lại). Ngưỡng giống giọng hiệu chỉnh theo chính giọng:
        hai bản trung tính của cùng giọng giống nhau tới đâu thì mẫu cảm xúc được kém hơn tối đa 0,1. Mẫu thường không đạt → thử câu mẫu mạnh hơn."""
        if not e: return None
        vk = self.vkey(who, eng); v = self.spec(who, eng); E = self.E(eng); lines = {**duo.lines_for(self.cfg)[0], **(v.get("mauCamXuc") or {})}
        kt = float(v.get("tamNhan", 1) or 1); tgt = {**duo.EMO[e], "tam": tuple(t * kt for t in duo.EMO[e]["tam"])}
        rf = self.own_ref(v); base_line = duo.lines_for(self.cfg)[1]
        bf = rf if rf and os.path.exists(rf) else None
        if not bf:
            bf = os.path.join(self.work, "refs", f"{vk}-chung.wav")
            if not os.path.exists(bf): E.synth(base_line, v, bf, 11, ov=self.ov, ph=self.ph); self.stats["doc"] += 1
        cal = self.R.setdefault("_hieuChinh", {}).get(vk)
        if cal is None:  # hai bản trung tính của cùng giọng, cùng bộ đọc: mức giống "tự nhiên" của bộ đo với giọng này
            f2 = os.path.join(self.work, "refs", f"{vk}-chung2.wav")
            E.synth(base_line, v, f2, 12, ref=rf, ov=self.ov, ph=self.ph, ref_text=self.ref_text(v, rf)); self.stats["doc"] += 1
            cal = self.sim(f2, bf) or .8; self.R["_hieuChinh"][vk] = round(cal, 3)
        # mẫu cảm xúc tự nhiên xa bản trung tính hơn (đo 2026-12-27 trên Hải Đăng: 0,50–0,73). Nới tới hiệu chỉnh − 0,25 thì có thêm mẫu ngạc nhiên
        # nhưng câu đó lệch giọng (giống tâm giọng 0,69) → giữ hiệu chỉnh − 0,15, không dưới 0,6. Muốn nới: "mauGiongToiThieu" trong giọng.
        thr_s = float(v["mauGiongToiThieu"]) if "mauGiongToiThieu" in v else max(.6, cal - .15)
        hit = self.R.get(vk, {}).get(e)
        if hit is not None and hit.get("nguong") == round(thr_s, 3): return hit.get("file") if hit.get("file") and os.path.exists(hit["file"]) else None
        best, tries = None, []
        rounds = [(lines[e], [300 + 17 * k for k in (1, 2, 3)])]
        if e in STRONG: rounds.append((STRONG[e], [400 + 17 * k for k in (1, 2, 3)]))
        for txt, seeds in rounds:
            plain = cv.strip_tags(txt)
            for k, sd in enumerate(seeds, 1):
                f = os.path.join(self.work, "refs", f"{vk}-{list(duo.EMO).index(e):02d}-{sd}.wav")
                if not os.path.exists(f): E.synth(txt, v, f, sd, ref=rf, ov=self.ov, ph=self.ph, ref_text=self.ref_text(v, rf)); self.stats["doc"] += 1
                c = self.check(f, plain); sim = self.sim(f, bf); sim = 1.0 if sim is None else sim
                fit = duo.fit(duo.profile(f), tgt) or 0; tries.append({"cau": plain, "dungLoi": c["dungLoi"], "giong": round(sim, 3), "hop": fit})
                if c["dungLoi"] >= .8 and sim >= thr_s and (best is None or c["dungLoi"] + .6 * fit > best[0]):
                    best = (c["dungLoi"] + .6 * fit, f, plain, fit)
            if best and best[3] >= .5: break  # đủ mạnh → không thử câu mẫu mạnh
        self.R.setdefault(vk, {})[e] = {"file": best[1], "text": best[2], "hop": best[3], "nguong": round(thr_s, 3), "thu": tries} if best else {"file": None, "nguong": round(thr_s, 3), "thu": tries}
        json.dump(self.R, open(self.refs_f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        return best[1] if best else None

    SUPPORT = {"vieneu": set(NATIVE_VIENEU), "voicestudio": set(VoiceStudioEngine.REACT), "omnicpp": set()}

    def segment(self, who, s, n, j, eng):
        """Đọc một đoạn bằng bộ đọc `eng`: bản 1; hỏng thì đọc lại (tối đa docLai bản), giữ bản tốt nhất. Có bộ nhớ đệm theo nội dung."""
        v = self.spec(who, eng); E = self.E(eng); text = seg_text(s); etext = engine_text(s); mod = s.get("mod") or {}
        if eng == "voicestudio" and mod.get("toc"): v["vsTuyChon"] = {**(v.get("vsTuyChon") or {}), "speed": mod["toc"]}  # tốc độ của chính mô hình, không kéo giãn
        t0 = time.time(); eref = self.emo_ref(who, s["emo"], eng) if s["emo"] else None
        key = hashlib.sha1(json.dumps([VERSION, eng, self.vkey(who, eng), os.path.basename(eref or ""), etext, s["emo"], mod, v.get("tamNhan"), v.get("mauCamXuc", {}).get(s["emo"] or ""),
                                       self.ov, self.ph, self.thr, self.retake, sorted(self.ten)], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
        cf = os.path.join(self.work, "cache", key)
        if not self.force and os.path.exists(cf + ".wav") and os.path.exists(cf + ".json"):
            self.stats["dem"] += 1; return cf + ".wav", json.load(open(cf + ".json", encoding="utf-8"))
        own = self.own_ref(v)
        best, takes = None, []
        for k in range(1 + self.retake):
            f = cf + f"-t{k + 1}.wav"; ref = (eref if k % 2 == 0 else own) if eref else own
            t = time.time(); E.synth(etext if k % 2 == 0 else engine_text(s, with_tag=False) if k else etext, v, f, 1000 * (k + 1) + 37 * n + j, ref=ref, ov=self.ov, ph=self.ph,
                                     ref_text=self.ref_text(v, ref))
            self.stats["giayDoc"] += time.time() - t; self.stats["doc" if k == 0 else "docLai"] += 1
            c = self.check(f, text); c["ban"] = k + 1; c["_f"] = f; takes.append(c)
            if c["dungLoi"] >= self.thr and not c["tenSai"] and c["clip"] <= .05: break  # đạt → không đọc thêm
        base_e = mod.get("tamTu") or s["emo"]
        tgt = duo.emo_for(self.cfg, {"who": who, "camXuc": base_e}) if base_e else None
        if tgt and (mod.get("tam") or mod.get("tamTu")):
            kx = float(mod.get("tam", 1)) * (.6 if mod.get("tamTu") else 1); tgt = {**tgt, "tam": tuple(x * kx for x in tgt["tam"])}
        for c in takes:  # đo hợp cảm xúc (pYIN, chậm) chỉ khi phải chọn giữa nhiều bản, hoặc để báo cáo
            c["hopCamXuc"] = duo.fit(duo.profile(c["_f"]), tgt) if tgt else None
            c["_sc"] = c["dungLoi"] - .1 * len(c["tenSai"]) - .03 * len(c["saiThanh"]) - (.2 if c["clip"] > .05 else 0) + .15 * (c["hopCamXuc"] or 0)
        c = max(takes, key=lambda x: x["_sc"]); f = c.pop("_f"); c.pop("_sc")
        takes = [{x: t[x] for x in ("ban", "dungLoi", "tenSai", "saiThanh", "hopCamXuc")} for t in takes]
        os.replace(f, cf + ".wav")
        for tf in (cf + f"-t{k + 1}.wav" for k in range(1 + self.retake)):
            if os.path.exists(tf): os.remove(tf)
        times = map_words([w for w, _ in s["words"]], c.pop("_words"), c["dur"])
        drop = sorted({t for vv in s["native"].values() for t in vv} - self.SUPPORT.get(eng, set()))
        meta = {**c, "times": times, "cacBan": takes, "dat": c["dungLoi"] >= self.thr and not c["tenSai"], "engine": eng, "theBoQua": drop}
        json.dump(meta, open(cf + ".json", "w", encoding="utf-8"), ensure_ascii=False)
        self.learn(who, eng, s["emo"], c["dungLoi"], c["hopCamXuc"], time.time() - t0, c["dur"])
        return cf + ".wav", meta

    def learn(self, who, eng, emo, acc, fit, sec, dur):
        g = self.st.setdefault("giong", {}).setdefault(voice_base_key(self.cfg["voices"][who]), {}).setdefault(eng, {}).setdefault(emo or "-", [0, 0.0, 0.0])
        g[0] += 1; g[1] += acc; g[2] += fit or 0
        r = self.st.setdefault("toc", {}).setdefault(eng, [0.0, 0.0]); r[0] += sec; r[1] += dur

    def mix_check(self, who):
        """Đo xem trộn hai bộ đọc trên CÙNG giọng có nghe ra không (cùng câu trung tính): giống giọng giữa hai bộ đọc so với giữa hai bản
        của cùng VieNeu, độ sáng tiếng (trọng tâm phổ), tiếng phòng (nền ồn). Độ to không cần đo: mỗi đoạn đã được chuẩn độ to khi ghép."""
        bk = voice_base_key(self.cfg["voices"][who]); txt = duo.lines_for(self.cfg)[1]; out = {}
        vn, vs = self.spec(who, "vieneu"), self.spec(who, "voicestudio")
        for tag, eng, v, sd in (("vn1", "vieneu", vn, 21), ("vn2", "vieneu", vn, 22), ("vs1", "voicestudio", vs, 21), ("vs2", "voicestudio", vs, 22)):
            f = os.path.join(self.work, "refs", f"tron-{bk}-{tag}.wav"); r = self.own_ref(v)
            if not os.path.exists(f): self.E(eng).synth(txt, v, f, sd, ref=r, ov=self.ov, ph=self.ph, ref_text=self.ref_text(v, r)); self.stats["doc"] += 1
            out[tag] = f
        def feats(f):
            x = cv.decode(f); fr = np.array([np.sqrt((x[i:i + 400] ** 2).mean() + 1e-12) for i in range(0, len(x) - 400, 160)]); d = 20 * np.log10(fr)
            m = np.repeat(d > d.max() - 25, 160); m = np.pad(m, (0, max(0, len(x) - len(m))))[:len(x)]; act = x[m] if m.any() else x
            S = np.abs(np.fft.rfft(act[: len(act) // 1024 * 1024].reshape(-1, 1024) * np.hanning(1024), axis=1)).mean(0); fq = np.fft.rfftfreq(1024, 1 / 16000)
            return {"nen": float(np.percentile(d, 5) - np.percentile(d, 95)), "sang": float((S * fq).sum() / S.sum())}
        F = {k: feats(f) for k, f in out.items()}
        cross = np.mean([self.sim(out["vn1"], out["vs1"]), self.sim(out["vn2"], out["vs2"])]); same = self.sim(out["vn1"], out["vn2"]); same2 = self.sim(out["vs1"], out["vs2"])
        nen = abs(np.mean([F["vn1"]["nen"], F["vn2"]["nen"]]) - np.mean([F["vs1"]["nen"], F["vs2"]["nen"]]))
        sang = np.mean([F["vs1"]["sang"], F["vs2"]["sang"]]) / np.mean([F["vn1"]["sang"], F["vn2"]["sang"]])
        ok = cross >= max(.75, min(same, same2) - .05) and nen <= 6 and abs(1 - sang) <= .15
        r = {"giong": round(float(cross), 3), "giongCungVieNeu": round(same, 3), "giongCungVoiceStudio": round(same2, 3), "lechNenDb": round(float(nen), 1),
             "tiSangVsVn": round(float(sang), 3), "dat": bool(ok), "ngay": time.strftime("%Y-%m-%d"), "who": who}
        self.st.setdefault("tron", {})[bk] = r; save_stats(self.st)
        return r


# ---------------------------------------------------------------- chạy cả kịch bản
def load_cfg(path):
    cfg = json.load(open(path, encoding="utf-8")) if path else {}
    bad = duo.check_region(cfg) if cfg.get("voices") else []
    if bad: raise TagError("Sai vùng giọng:\n  " + "\n  ".join(bad))
    return cfg


def voice_use(cfg):
    """Mục đích dùng: "thuongMai" trong voice.json thắng; không thì studio-library/voice-use.json; không có gì = coi như thương mại (giống pipeline)."""
    if "thuongMai" in cfg: return "commercial" if cfg["thuongMai"] else "personal"
    try: return json.load(open(os.path.join(cv.SUITE, "studio-library", "voice-use.json"), encoding="utf-8")).get("use", "commercial")
    except Exception: return "commercial"


def noncommercial_voices(cfg):
    return [w for w, v in (cfg.get("voices") or {}).items()
            if (v.get("engine") or cfg.get("engine")) == "voicestudio" and v.get("vsEngine", "omnivoice-gguf") in VoiceStudioEngine.NONCOMMERCIAL]


def run(a):
    t_all = time.time(); cfg = load_cfg(a.config); base = os.path.dirname(os.path.abspath(a.config))
    nv = noncommercial_voices(cfg)
    if nv and voice_use(cfg) != "personal":
        sys.exit(f"Dừng: giọng {', '.join(nv)} đọc bằng OmniVoice (CC-BY-NC, cấm thương mại) mà dự án đang tính là THƯƠNG MẠI. "
                 "Đổi giọng đó sang \"engine\": \"vieneu\" (hoặc \"auto\"), hoặc chỉ khi video thật sự không kiếm tiền: ghi \"thuongMai\": false trong voice.json.")
    lines = parse_script(a.script, cfg); work = a.work or os.path.join(os.path.dirname(os.path.abspath(a.out)), ".voice")
    R = Runner(cfg, base, work, a.force)
    alltext = " ".join(seg_text(s) for l in lines for s in l["segs"])
    ov, ph, info = cv.load_lexicon(cfg.get("lexicon", "auto"), alltext)
    R.ov = {**ov, **(cfg.get("text_overrides") or {})} or None; R.ph = {**ph, **(cfg.get("phoneme_dict") or {})} or None; R.info = info
    try:
        return _run(a, cfg, lines, R, t_all)
    except BaseException:
        R.close(); save_stats(R.st); raise


def _run(a, cfg, lines, R, t_all):
    plan, binfo, ctx = make_plan(cfg, lines, R.st)
    for b in binfo:  # khối muốn đổi riêng câu mà chưa đo trộn → đo một lần (lưu lại cho các lần sau), rồi lập lại kế hoạch
        if b.get("canTron"): print(f"Đo trộn hai bộ đọc trên giọng {b['who']}…"); print("  ", R.mix_check(b["who"]))
    if any(b.get("canTron") for b in binfo): plan, binfo, ctx = make_plan(cfg, lines, R.st)
    print_plan(lines, plan, ctx, binfo)
    if ctx["allow"] and "thuongMai" not in cfg and any(p["eng"] == "voicestudio" for p in plan):
        print("Lưu ý: voice.json chưa ghi \"thuongMai\" — đang theo cài đặt chung (studio-library/voice-use.json: cá nhân) nên VoiceStudio được dùng; "
              "file ra ghi KHÔNG thương mại. Video kiếm tiền: ghi \"thuongMai\": true.")
    res, pending = {}, [e for e in ENG_ORDER if any(p["eng"] == e for p in plan)]
    while pending:  # chạy theo nhóm bộ đọc: mỗi mô hình nạp một lần, không đổi qua đổi lại
        eng = pending.pop(0); lis = [i for i, p in enumerate(plan) if p["eng"] == eng]
        try:
            for i in lis:
                for j, s in enumerate(lines[i]["segs"]): res[(i, j)] = R.segment(lines[i]["who"], s, lines[i]["n"], j, eng)
        except (Exception, EngineError) as ex:
            if isinstance(ex, TagError) or any(plan[i]["why"] == "ghim tay" for i in lis): raise
            fb = "vieneu" if eng != "vieneu" else "voicestudio"
            if fb == "voicestudio" and not ctx["allow"]: raise
            print(f"{eng} hỏng ({str(ex)[:160]}) → đọc lại cả khối bằng {fb}")
            for i in lis:
                plan[i] = {**plan[i], "eng": fb, "why": f"dự phòng: {eng} hỏng"}
                for j in range(len(lines[i]["segs"])): res.pop((i, j), None)
            R.duPhong.append({"tu": eng, "sang": fb, "loi": str(ex)[:300], "cau": [i + 1 for i in lis]})
            if fb not in pending: pending.append(fb)
    rows, clips = [], []
    for li, l in enumerate(lines):
        parts, segrep = [], []
        for j, s in enumerate(l["segs"]):
            f, m = res[(li, j)]
            x = cv.decode(f, SR).copy(); times = m["times"]
            if s["slow"]: x, times = apply_slow(x, SR, times)
            if any(e for _, e in s["words"]): x = apply_emph(x, SR, times, [e for _, e in s["words"]])
            mod = s.get("mod") or {}
            parts.append({"x": x, "words": [w for w, _ in s["words"]], "times": times, "pause": s["pause"], "dB": mod.get("dB", 0), "nhip": mod.get("nhip", 1), "sfx": s.get("sfx") or {}})
            segrep.append({"loi": seg_text(s), "camXuc": s["emo"], "the": s.get("the"), "chinh": mod, "cham": s["slow"], "nhan": [w for w, e in s["words"] if e], "nghiSau": s["pause"],
                           **{k: m.get(k) for k in ("engine", "theBoQua", "dungLoi", "tenSai", "saiThanh", "hopCamXuc", "cacBan", "dat", "whisper", "vietasr", "trongTai")}})
        cut = [w for k, p in enumerate(parts) for w in edge_cut(p["x"], SR) if (k == 0 and "đầu" in w) or (k == len(parts) - 1 and "cuối" in w)]
        x, words = assemble_line(parts, SR)
        sfx, wi = [], 0
        for p in parts:  # mốc SFX theo chữ đứng ngay sau thẻ
            for pos, qs in p["sfx"].items():
                w = words[min(wi + pos, len(words) - 1)] if words else {"start": 0, "end": 0}; t = w["start"] if wi + pos < len(words) else w["end"]
                sfx += [{"t": t, "q": q} for q in qs]
            wi += len(p["words"])
        clips.append(x); rows.append({"cau": li + 1, "dong": l["n"], "who": l["who"], "text": re.sub(r"\s+([,.!?…;:])", r"\1", " ".join(seg_text(s) for s in l["segs"])), "camXuc": l["segs"][0]["emo"],
                                      "engine": plan[li]["eng"], "lyDo": plan[li]["why"], "doan": segrep, "_words": words, "_cut": cut, "_sfx": sfx, "_nhip": (l["segs"][0].get("mod") or {}).get("nhip", 1)})
    # dòng thời gian: khoảng nghỉ theo cảm xúc + tính cách + thẻ nhịp, gối lời chỉ khi câu sau mở bằng thán từ, độ to cảm xúc đổi từ từ
    starts, cur, last_db, pend = [], 0, {}, None
    for k, (r, x) in enumerate(zip(rows, clips)):
        e = duo.EMO.get(r["camXuc"] or ""); g_db = (e or {}).get("dB", 0)
        if e and r["camXuc"] != "thì thầm" and r["who"] in last_db: g_db = float(np.clip(g_db, last_db[r["who"]] - 4, last_db[r["who"]] + 4))
        if e and r["camXuc"] != "thì thầm": last_db[r["who"]] = g_db  # thì thầm không làm mốc độ to cho câu sau
        clips[k] = np.clip(x * 10 ** (g_db / 20), -.95, .95).astype(np.float32); r["dB"] = g_db
        if k:
            p = rows[k - 1]; nn = float(cfg["voices"][r["who"]].get("nhipNghi", 1) or 1) * float(r["_nhip"])
            lead = lines[k]["segs"][0].get("lead")
            if lead: g = lead - PAD
            elif p["who"] != r["who"]:
                g = -(e or {}).get("chen", 0) if (e or {}).get("chen") and duo.starts_with_interjection(r["text"]) else (e or {}).get("gap", .25) * nn
            else: g = float(cfg.get("nghiCau", .35)) * (1.6 if re.search(r"[.!?…]$", p["text"]) else 1) * nn
            cur = max(0, pend + int(g * SR))
        starts.append(cur); r["start"], r["end"] = round(cur / SR, 3), round((cur + len(clips[k])) / SR, 3); pend = cur + len(clips[k])
    out = np.zeros(pend + int(.4 * SR), np.float32)
    for s0, x in zip(starts, clips): out[s0:s0 + len(x)] += x
    nz = np.convolve(np.random.default_rng(7).standard_normal(len(out)).astype(np.float32), np.ones(24) / 24, "same")
    out = np.clip(out + nz * (10 ** (-66 / 20) / (np.sqrt((nz ** 2).mean()) + 1e-12)), -.98, .98)
    kn = [{"cau": r["cau"], "loi": w} for r in rows for w in r.pop("_cut")] + duo.join_check(rows, list(zip(starts, clips)), out, SR)
    import soundfile as sf
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True); sf.write(a.out, out, SR); d = os.path.dirname(os.path.abspath(a.out))
    words = [{"w": w["w"], "start": round(max(r["start"], r["start"] + w["start"]), 3), "end": round(max(r["start"] + .02, r["start"] + w["end"]), 3), "p": 1.0} for r in rows for w in r["_words"]]
    json.dump({"audio": a.out, "durationSec": round(len(out) / SR, 3), "language": "vi", "model": "voice.py (lời kịch bản + mốc whisper)", "words": words},
              open(os.path.join(d, "words.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump([{"scene": r["cau"], "who": r["who"], "start": r["start"], "end": r["end"]} for r in rows], open(os.path.join(d, "speakers.json"), "w"), indent=1)
    cues = [{"cau": r["cau"], "giay": round(r["start"] + c["t"], 3), "moTa": c["q"], "lenh": f"npm run sfx:find -- \"{c['q']}\" --out <dự án>/04-sfx/{re.sub(r'[^a-z0-9]+', '-', c['q'].lower()).strip('-') or 'sfx'}.wav"}
            for r in rows for c in r["_sfx"]]
    if cues: json.dump(cues, open(os.path.join(d, "sfx-cues.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for r in rows: r.pop("_words"); r.pop("_sfx"); r.pop("_nhip")
    nc = sorted({e for x in R._engs.values() if x.name == "voicestudio" for e in x.engines_used} & VoiceStudioEngine.NONCOMMERCIAL)
    R.close(); save_stats(R.st)
    st = {**R.stats, "giayDoc": round(R.stats["giayDoc"], 1), "giayCham": round(R.stats["giayCham"], 1), "giayTrongTai": round(R.stats["giayTrongTai"], 1), "giayTong": round(time.time() - t_all, 1),
          "napMoHinh": round(sum(getattr(x, "load_s", 0) or 0 for x in R._engs.values()), 1), "uocTinh": ctx["uoc"]}
    rep = {"version": VERSION, "engine": "; ".join(x.version() for x in R._engs.values() if x.tts) or "-", "giay": round(len(out) / SR, 2), "thongKe": st, "kiemNoi": kn,
           "keHoach": [{"who": b["who"], "canh": b["canh"] + 1, "cau": [i + 1 for i in b["idx"]], "engine": b["eng"], "lyDo": b["why"]} for b in binfo], "duPhong": R.duPhong,
           "sfx": cues, "rows": rows}
    if nc:
        rep["giayPhep"] = {"commercial": False, "engine": "voicestudio " + ", ".join(nc), "license": "CC-BY-NC-4.0; Higgs Audio 2; Meta Llama 3",
                           "lyDo": "trọng số OmniVoice cấm thương mại — KHÔNG dùng cho video kiếm tiền / quảng bá"}
        json.dump({**rep["giayPhep"], "file": os.path.basename(a.out)}, open(a.out + ".license.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(rep, open(os.path.join(d, "voice-report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    bad = [r for r in rows if not all(s["dat"] for s in r["doan"])]
    print(f"{len(rows)} câu, {rep['giay']} s tiếng · {st['giayTong']} s máy (ước tính {int(ctx['uoc']['tong'])} s) · đọc {st['doc']} + đọc lại {st['docLai']} · lấy từ bộ nhớ đệm {st['dem']} · trọng tài large-v3 {st['trongTai']} lần ({st['giayTrongTai']} s)")
    print("Mối nối:", "ổn" if not kn else "; ".join(f"câu {p['cau']}: {p['loi']}" for p in kn))
    for r in rows:
        s = r["doan"]; drop = sorted({t for x in s for t in (x.get("theBoQua") or [])})
        print(f"  {r['cau']:2} {r['who']:5} {r['engine'][:6]:6} {(r['camXuc'] or '-'):10} đúng {min(x['dungLoi'] for x in s):.2f}" + (f" tên sai {sum((x['tenSai'] for x in s), [])}" if any(x['tenSai'] for x in s) else "")
              + (f" bỏ thẻ {drop}" if drop else "") + f"  {r['text'][:56]}")
    if bad: print("Cần nghe lại:", ", ".join(str(r["cau"]) for r in bad))
    if cues: print(f"SFX: {len(cues)} mốc → sfx-cues.json (chạy npm run sfx:find cho từng mốc)")
    if R.duPhong: print("Dự phòng:", "; ".join(f"{x['tu']} → {x['sang']} câu {x['cau']}" for x in R.duPhong))
    if nc: print("Giấy phép: KHÔNG dùng thương mại (OmniVoice CC-BY-NC) — đã ghi", os.path.basename(a.out) + ".license.json")
    return rep


def mix_cmd(a):
    """Đo trộn hai bộ đọc cho mọi giọng trong voice.json (lưu vào .tools/voice-stats.json để engine auto dùng)."""
    cfg = load_cfg(a.config); base = os.path.dirname(os.path.abspath(a.config)); work = a.work or os.path.join(base, ".voice")
    if not VoiceStudioEngine.installed(): sys.exit("Chưa cài VoiceStudio — không có gì để trộn.")
    R = Runner(cfg, base, work); ov, ph, info = cv.load_lexicon(cfg.get("lexicon", "auto"), ""); R.ov, R.ph, R.info = ov or None, ph or None, info
    out = {}
    try:
        for who in cfg["voices"]:
            if voice_kind(cfg["voices"][who]) == "design": continue
            out[who] = R.mix_check(who); print(who, json.dumps(out[who], ensure_ascii=False))
    finally:
        R.close()
    return out


def from_cast(a):
    c = json.load(open(a.cast, encoding="utf-8")); os.makedirs(a.dir, exist_ok=True); base = os.path.dirname(os.path.abspath(a.cast))
    cfg = {k: c[k] for k in ("vung", "tenRieng", "text_overrides", "phoneme_dict") if k in c}; cfg["nghiCau"] = 0.1
    cfg["voices"] = {w: {k: (os.path.join(base, x) if k == "ref" and not os.path.isabs(x) else x) for k, x in v.items() if k not in ("refText",) or v.get("ref")} for w, v in c["voices"].items()}
    for v in cfg["voices"].values():
        if (v.get("preset") or v.get("blend")) and "ref" in v: v.pop("ref"); v.pop("refText", None)
    lines = []
    for l in c["lines"]:
        tag = f"[{l['camXuc']}] " if l.get("camXuc") else ""; extra = f"{l['tag']} " if l.get("tag") else ""
        gap = f"[nghỉ {l['gap']}s] " if l.get("gap") else ""
        lines.append(f"{l['who']}: {gap}{tag}{extra}{l['text']}")
    json.dump(cfg, open(os.path.join(a.dir, "voice.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(a.dir, "script.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print("→", os.path.join(a.dir, "voice.json"), "+ script.txt", f"({len(lines)} câu)")


def describe(c):
    """Cài đặt đo được của một thẻ, viết thành chữ."""
    x = []
    if c.get("emo"): x.append(f"mẫu [{c['emo']}]")
    if c.get("dB"): x.append(f"{c['dB']:+g} dB")
    if c.get("tam") and c["tam"] != 1: x.append(f"dải cao độ ×{c['tam']:g}")
    if c.get("nhip") and c["nhip"] != 1: x.append(f"khoảng nghỉ ×{c['nhip']:g}")
    if c.get("toc") and c["toc"] != 1: x.append(f"tốc độ VoiceStudio ×{c['toc']:g}")
    if c.get("dau"): x.append(f"dấu {c['dau']}")
    if c.get("slow"): x.append("chèn 70 ms giữa chữ")
    if c.get("native"): x.append(f"âm {c['native']}")
    if "pause" in c: x.append(f"lặng {c['pause']:g} s")
    if c.get("sfx"): x.append("mốc SFX, không đọc")
    if c.get("reset"): x.append("về trung tính")
    if c.get("span"): x.append("có mở có đóng")
    return ", ".join(x) or "—"


def tags_md():
    M = {"dung": "đúng", "gan-dung": "gần đúng", "chua-ho-tro": "**chưa hỗ trợ**"}
    o = ["# Bảng thẻ giọng đọc (sinh từ tags.json — đừng sửa tay)", "",
         "Viết trong ngoặc vuông, tiếng Việt hoặc tiếng Anh, trộn trong cùng kịch bản: `cau: [excited] Lãi rồi! [laughs] [pause] [whispers, playful] Đừng nói ai nhé.`",
         "Thẻ không bao giờ bị đọc ra, không bao giờ lên phụ đề. Thẻ lạ → gợi ý thẻ gần nhất và **dừng trước khi đọc**. Không atempo / kéo giãn.", "",
         "**Phạm vi:** " + " ".join(f"*{g['ten']}*: {g['phamVi']}" for k, g in TAGDB["nhom"].items() if k in ("camXuc", "nhip", "phanUng")), "",
         "**Mức:** " + " · ".join(f"{M[k]} = {v}" for k, v in TAGDB["muc"].items()), "",
         "| Nhóm | Thẻ | Viết được | Tác dụng đo được | Mức | Ví dụ |", "|---|---|---|---|---|---|"]
    for t in TAGDB["tags"]:
        al = ", ".join(dict.fromkeys(t["en"] + t["vi"]))
        if t["nhom"] == "sfx": al = ", ".join(t["en"][:10]) + ", … (Việt: " + ", ".join(t["vi"][:6]) + ", …)"
        o.append(f"| {TAGDB['nhom'][t['nhom']]['ten']} | [{t['ten']}] | {al} | {describe(t['caiDat'])} — {t['ghiChu']} | {M[t['muc']]} | {t['viDu']} |")
    o += ["", "Thêm: `[nghỉ 0.8s]` / `[pause 300ms]` (0–5 s), `[nhấn]…[/nhấn]` = `[emph]…[/emph]`, `[chậm]…[/chậm]` = `[slow]…[/slow]`, `[sfx: mô tả]`.",
          "Viết chung một ngoặc: `[whispering, playful]` — nhiều thẻ cảm xúc thì thẻ sau thắng, riêng thì thầm luôn giữ chất giọng thì thầm.",
          "Bộ đọc: VieNeu có [cười] [thở dài] [hắng giọng]; VoiceStudio (OmniVoice) có [laughter] [sigh] [surprise-ah]. Thẻ bộ đọc không có thì bỏ và ghi vào voice-report.json (`theBoQua`)."]
    return "\n".join(o) + "\n"


def tags_table(md=False):
    s = tags_md()
    if md:
        f = os.path.join(os.path.dirname(TAGS_FILE), "TAGS_VI.md"); open(f, "w", encoding="utf-8", newline="\n").write(s); print("→", f)
    else: print(s)


if __name__ == "__main__":
    for s_ in (sys.stdout, sys.stderr): s_.reconfigure(encoding="utf-8")
    if len(sys.argv) > 1 and sys.argv[1] in ("duo", "clone"):  # lối tắt sang lệnh cũ
        sys.exit(subprocess.call([sys.executable, os.path.join(HERE, "duo-voice.py" if sys.argv[1] == "duo" else "clone-voice.py")] + sys.argv[2:]))
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("cmd", choices=["run", "check", "tags", "from-cast", "mix"]); p.add_argument("--config"); p.add_argument("--script"); p.add_argument("--out")
    p.add_argument("--work"); p.add_argument("--force", action="store_true"); p.add_argument("--cast"); p.add_argument("--dir"); p.add_argument("--md", action="store_true")
    a = p.parse_args()
    try:
        if a.cmd == "tags": tags_table(a.md)
        elif a.cmd == "from-cast": from_cast(a)
        elif a.cmd == "mix": mix_cmd(a)
        elif a.cmd == "check":
            cfg = load_cfg(a.config) if a.config else {"voices": {"_": {}}, "macDinh": "_"}
            ls = parse_script(a.script, cfg); print(f"Thẻ hợp lệ: {len(ls)} câu, {sum(len(l['segs']) for l in ls)} đoạn.")
            if a.config: plan, binfo, ctx = make_plan(cfg, ls); print_plan(ls, plan, ctx, binfo)
        else:
            if not (a.config and a.script and a.out): p.error("run cần --config --script --out")
            # Project narration needs the same plan check as pipe:align. Standalone voice work stays independent.
            out_dir = os.path.dirname(os.path.abspath(a.out))
            project = os.path.dirname(out_dir)
            if os.path.basename(out_dir) == "03-audio-voice" and os.path.isfile(os.path.join(project, "pipeline.state.json")):
                pipeline = os.path.abspath(os.path.join(HERE, "..", "..", "..", "scripts", "pipeline.mjs"))
                result = subprocess.run(["node", pipeline, "check-plan", "--dir", project])
                if result.returncode:
                    sys.exit(result.returncode)
            run(a)
    except TagError as e:
        sys.exit(f"Lỗi kịch bản: {e}")
