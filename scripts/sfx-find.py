#!/usr/bin/env python3
"""Tìm & tải SFX đa nguồn theo thứ tự:
  1. Kho sẵn có: studio-library/sfx/ (gồm cả sfx/cartoon/)
  2. earshot (tạo bằng code, MIT, CPU, offline)
  3. --online --provider freesound (dùng FREESOUND_API_KEY, lọc CC0/BY, kho foley thật lớn nhất)
  4. --online --provider openverse (mặc định không cần key, lọc CC0/BY)

Cách dùng:
  npm run sfx:find -- "tiếng đồng xu rơi | coin drop" --out studio-library/sfx/cartoon/coin.wav
  npm run sfx:find -- "cartoon boing" --online [--provider freesound|openverse]
  npm run sfx:find -- "cartoon boing" --online --take 1 --out studio-library/sfx/cartoon/boing.mp3
  npm run -s sfx:find -- "tiếng đồng xu | coin drop" --pick --out studio-library/sfx/cartoon/coin.mp3
      --pick: có sẵn thì dùng, chưa có thì tự chọn tiếng hợp nhất trên mạng, tải, đo rồi in một dòng.
"""
import argparse, json, os, re, shutil, subprocess, sys, urllib.error, urllib.parse, urllib.request

SUITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.abspath(os.path.join(SUITE, "..", ".tools"))
LIB = os.path.join(SUITE, "studio-library", "sfx")
UA = "video-skills-suite"

# Tự nạp API key từ video-skills-suite/.env.local nếu chưa đặt trong shell
_env_local = os.path.join(SUITE, ".env.local")
if os.path.isfile(_env_local):
    for _line in open(_env_local, encoding="utf-8"):
        _s = _line.strip()
        if not _s or _s.startswith("#") or "=" not in _s:
            continue
        _k, _v = _s.split("=", 1)
        _k, _v = _k.strip(), _v.strip().strip('"').strip("'")
        if _k and _v and not os.environ.get(_k):
            os.environ[_k] = _v
VI = {
    "đồng xu": "coin", "rơi": "drop", "tiền": "cash register", "bấm": "click", "nút": "button",
    "vỗ tay": "applause", "cười": "laugh", "chuông": "bell", "gõ phím": "typing keyboard",
    "gõ cửa": "knock door", "mưa": "rain", "gió": "wind", "bước chân": "footstep",
    "vút": "whoosh", "nổ": "explosion", "ting": "ding", "thông báo": "notification",
    "đúng": "success", "sai": "error buzzer", "lò xo": "cartoon boing", "sốc": "record scratch gasp",
    "giấy": "paper rustle", "viết bảng": "chalk write", "bong bóng": "bubble pop",
}


# ffmpeg của máy này do bộ cài ghi lại, có thể chưa nằm trong PATH
try:
    for _d in json.load(open(os.path.join(SUITE, "workspace.local.json"), encoding="utf-8")).get("binPaths") or []:
        if os.path.isdir(_d):
            os.environ["PATH"] = _d + os.pathsep + os.environ.get("PATH", "")
except (OSError, ValueError):
    pass


def earshot_python():
    for f in (os.environ.get("VSS_EARSHOT_PYTHON"), os.path.join(TOOLS, "earshot-env", "Scripts", "python.exe"), os.path.join(TOOLS, "earshot-env", "bin", "python")):
        if f and os.path.exists(f):
            return f
    return None


def english(q):
    q = q.split("|")[-1].strip() if "|" in q else q
    for k, v in sorted(VI.items(), key=lambda x: -len(x[0])):
        q = q.replace(k, v)
    return q


def local(q):
    if not os.path.isdir(LIB):
        return None
    words = lambda s: set(re.findall(r"[a-z0-9]+", s.lower())) - {"sound", "effect", "cartoon", "the", "a"}
    want = words(english(q))
    best = None
    for root, _, files in os.walk(LIB):
        for f in sorted(files):
            if not f.endswith((".wav", ".ogg", ".mp3")):
                continue
            have = words(os.path.splitext(f)[0])
            # Tên file phải nằm trọn trong mô tả, tránh lấy nhầm tiếng na ná.
            if have and have <= want and (not best or len(have) > best[0]):
                best = (len(have), os.path.join(root, f))
    return best[1] if best else None


def make(q, out):
    py = earshot_python()
    if not py:
        return None
    r = subprocess.run([py, "-I", "-m", "earshot", "make", english(q), "-o", out], capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env=dict(os.environ, HF_HUB_OFFLINE="1", PYTHONIOENCODING="utf-8"))
    if r.returncode or not os.path.exists(out):
        return None
    json.dump({"nguon": "earshot (tạo bằng code, MIT)", "moTa": english(q), "ketQua": r.stdout.strip().splitlines()[:2], "giayPhep": "của bạn, dùng thương mại được"},
              open(out + ".license.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return r.stdout.strip().splitlines()[0]


def fetch_json(url, name):
    """Lỗi mạng hoặc khóa thì báo gọn, không in URL vì URL có khóa."""
    why = ""
    for _ in range(2):   # rớt mạng thì thử lại một lần
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            why = {401: "khóa sai hoặc hết hạn", 403: "khóa bị từ chối", 429: "hết lượt gọi, thử lại sau"}.get(e.code, "HTTP %d" % e.code)
            break
        except (OSError, ValueError) as e:
            why = "không kết nối được (%s)" % type(e).__name__
    print(f"[{name}] {why}", file=sys.stderr)
    return {}


def freesound(q, n=6):
    key = os.environ.get("FREESOUND_API_KEY", "").strip()
    if not key:
        return None
    params = urllib.parse.urlencode({
        "query": english(q),
        "filter": 'license:("Creative Commons 0" OR "Attribution") duration:[0.1 TO 12]',
        "fields": "id,name,username,license,duration,url,previews,avg_rating,num_downloads",
        "sort": "score",
        "page_size": n,
        "token": key,
    })
    u = "https://freesound.org/apiv2/search/text/?" + params
    data = fetch_json(u, "Freesound").get("results", [])
    out = []
    for item in data:
        prev = item.get("previews") or {}
        dl = prev.get("preview-hq-mp3") or prev.get("preview-lq-mp3")
        if not dl:
            continue
        out.append({
            "provider": "Freesound",
            "title": item.get("name"),
            "creator": item.get("username"),
            "license": item.get("license"),
            "duration_s": round(float(item.get("duration") or 0), 2),
            "foreign_landing_url": item.get("url"),
            "url": dl,
            "rating": item.get("avg_rating") or 0,
            "downloads": item.get("num_downloads") or 0,
        })
    return out


def openverse(q, licenses="cc0,by", n=6):
    u = "https://api.openverse.org/v1/audio/?" + urllib.parse.urlencode({"q": english(q), "license": licenses, "page_size": n})
    raw = fetch_json(u, "Openverse").get("results", [])
    return [{
        "provider": "Openverse",
        "title": r.get("title"),
        "creator": r.get("creator"),
        "license": f"{r.get('license', '')} {r.get('license_version') or ''}".strip(),
        "duration_s": round((r.get("duration") or 0) / 1000, 2),
        "foreign_landing_url": r.get("foreign_landing_url"),
        "url": r.get("url"),
        "attribution": r.get("attribution"),
    } for r in raw if r.get("url")]


def rank(res, q, max_sec):
    """Hợp tên trước, rồi điểm người nghe, ngắn gọn, CC0 (khỏi ghi công)."""
    want = set(re.findall(r"[a-z0-9]+", english(q).lower()))
    def score(pair):
        i, r = pair
        have = set(re.findall(r"[a-z0-9]+", (r["title"] or "").lower()))
        cc0 = "zero" in (r["license"] or "").lower() or "cc0" in (r["license"] or "").lower() or "publicdomain" in (r["license"] or "").lower()
        return 3 * len(want & have) / max(1, len(want)) + r.get("rating", 0) / 5 + min(1, r.get("downloads", 0) / 2000) + 0.5 * cc0 - 0.15 * i
    ok = [p for p in enumerate(res) if 0 < p[1]["duration_s"] <= max_sec]
    return [r for _, r in sorted(ok, key=score, reverse=True)]


def download(r, out):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    tmp = out + ".part"
    try:
        with urllib.request.urlopen(urllib.request.Request(r["url"], headers={"User-Agent": UA}), timeout=60) as src, open(tmp, "wb") as dst:
            shutil.copyfileobj(src, dst)
        os.replace(tmp, out)
    except OSError as e:
        if os.path.exists(tmp):
            os.remove(tmp)
        print(f"Không tải được ({type(e).__name__})", file=sys.stderr)
        return False
    json.dump({"nguon": r["provider"], **r}, open(out + ".license.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return True


def peak_db(f):
    if not shutil.which("ffmpeg"):
        return None
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr)
    return float(m.group(1)) if m else -99.0


def pick(a):
    if not a.out:
        sys.exit("--pick cần --out")
    hit = local(a.query)
    if hit and not a.online:
        print("Có sẵn:", os.path.relpath(hit, SUITE).replace("\\", "/"))
        return
    for search in (freesound, lambda q: openverse(q, a.license)):
        for r in rank(search(a.query) or [], a.query, a.max_sec)[:3]:
            if not download(r, a.out):
                continue
            db = peak_db(a.out)
            if db is not None and db < -20:   # quá nhỏ, tăng lên sẽ lộ tiếng ồn
                continue
            credit = "" if re.search(r"zero|cc0|publicdomain", r["license"] or "", re.I) else " · PHẢI GHI CÔNG"
            print(f"Đã tải: {a.out} · {r['title']} — {r['creator']} · {r['provider']} · {r['duration_s']}s · đỉnh {db} dB · {r['license']}{credit}")
            return
    for f in (a.out, a.out + ".license.json"):
        if os.path.exists(f):
            os.remove(f)
    sys.exit("Không có tiếng nào hợp. Đổi mô tả tiếng Anh ngắn hơn, hoặc dùng tiếng có sẵn.")


def main():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("query")
    p.add_argument("--out")
    p.add_argument("--online", action="store_true")
    p.add_argument("--provider", choices=["auto", "freesound", "openverse"], default="auto")
    p.add_argument("--take", type=int)
    p.add_argument("--license", default="cc0,by", help="Openverse license filter (mặc định cc0,by)")
    p.add_argument("--pick", action="store_true", help="tự chọn và tải một tiếng hợp nhất")
    p.add_argument("--max-sec", type=float, default=6, help="độ dài tối đa khi --pick")
    a = p.parse_args()
    if a.pick:
        return pick(a)

    if a.online:
        res = None
        if a.provider in ("auto", "freesound"):
            res = freesound(a.query)
            if a.provider == "freesound" and res is None:
                sys.exit("Thiếu biến môi trường FREESOUND_API_KEY (đăng ký miễn phí tại freesound.org/apiv2/apply).")
        if not res:
            res = openverse(a.query, a.license)
        if not res:
            sys.exit("Không tìm thấy kết quả online phù hợp.")
        for i, r in enumerate(res, 1):
            print(f"{i}. [{r['provider']}] {r['title']} — {r['creator']} — {r['license']} — {r['duration_s']}s — {r['foreign_landing_url']}")
        if a.take:
            if not a.out:
                sys.exit("--take cần --out")
            r = res[a.take - 1]
            if not download(r, a.out):
                sys.exit(1)
            print("→", a.out, "(+ .license.json)")
        return

    hit = local(a.query)
    if hit:
        print("Có sẵn:", hit)
        return
    if not a.out:
        sys.exit("Cần --out để tạo âm thanh mới.")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    m = make(a.query, a.out)
    if m:
        print("earshot:", m)
        return
    sys.exit("Chưa có earshot ở .tools/earshot-env và bộ sẵn có không có tên này — thử `npm run sfx:synth` hoặc --online.")


if __name__ == "__main__":
    main()
