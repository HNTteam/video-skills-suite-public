#!/usr/bin/env python3
"""Một chỗ lấy hiệu ứng âm thanh (SFX), theo thứ tự: bộ sẵn có → earshot (tạo bằng code, MIT, CPU, không tải gì) → Openverse (chỉ khi gọi --online).

  npm run sfx:find -- "tiếng đồng xu rơi | coin drop" --out studio-library/sfx/coin.wav
  npm run sfx:find -- "coin drop" --online                       # chỉ liệt kê kết quả Openverse (cc0 / by), không tải
  npm run sfx:find -- "coin drop" --online --take 2 --out x.ogg   # tải kết quả số 2, kèm file giấy phép x.ogg.license.json

- Bộ sẵn có: studio-library/sfx/*.wav (npm run sfx:synth). Trùng tên → dùng luôn, không tạo mới.
- earshot: .tools/earshot-env (đã ghim commit, chạy offline HF_HUB_OFFLINE=1). Mô tả nên viết tiếng Anh; tiếng Việt thường gặp được dịch sẵn.
- Openverse: API công khai không khoá (giới hạn ~5 lượt/giờ, 100/ngày). Mặc định chỉ giấy phép cc0, by (dùng thương mại được).
  Mỗi file tải về có .license.json (tiêu đề, tác giả, giấy phép, link gốc, dòng ghi công). Không gửi gì ngoài từ khoá tìm.
"""
import argparse, json, os, subprocess, sys, urllib.parse, urllib.request

SUITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.abspath(os.path.join(SUITE, "..", ".tools"))
LIB = os.path.join(SUITE, "studio-library", "sfx")
UA = "video-skills-suite"
VI = {"đồng xu": "coin", "rơi": "drop", "tiền": "cash register", "bấm": "click", "nút": "button", "vỗ tay": "applause", "cười": "laugh",
      "chuông": "bell", "gõ phím": "typing keyboard", "gõ cửa": "knock door", "mưa": "rain", "gió": "wind", "bước chân": "footstep",
      "vút": "whoosh", "nổ": "explosion", "ting": "ding", "thông báo": "notification", "đúng": "success", "sai": "error buzzer"}


def earshot_python():
    for f in (os.environ.get("VSS_EARSHOT_PYTHON"), os.path.join(TOOLS, "earshot-env", "Scripts", "python.exe"), os.path.join(TOOLS, "earshot-env", "bin", "python")):
        if f and os.path.exists(f): return f
    return None


def english(q):
    q = q.split("|")[-1].strip() if "|" in q else q
    for k, v in sorted(VI.items(), key=lambda x: -len(x[0])): q = q.replace(k, v)
    return q


def local(q):
    if not os.path.isdir(LIB): return None
    names = {os.path.splitext(f)[0].lower(): os.path.join(LIB, f) for f in os.listdir(LIB) if f.endswith((".wav", ".ogg", ".mp3"))}
    return names.get(q.strip().lower().replace(" ", "-"))


def make(q, out):
    py = earshot_python()
    if not py: return None
    r = subprocess.run([py, "-I", "-m", "earshot", "make", english(q), "-o", out], capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env=dict(os.environ, HF_HUB_OFFLINE="1", PYTHONIOENCODING="utf-8"))
    if r.returncode or not os.path.exists(out): return None
    json.dump({"nguon": "earshot (tạo bằng code, MIT)", "moTa": english(q), "ketQua": r.stdout.strip().splitlines()[:2], "giayPhep": "của bạn, dùng thương mại được"},
              open(out + ".license.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return r.stdout.strip().splitlines()[0]


def openverse(q, licenses="cc0,by", n=5):
    u = "https://api.openverse.org/v1/audio/?" + urllib.parse.urlencode({"q": english(q), "license": licenses, "page_size": n})
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r:
        return json.load(r).get("results", [])


def main():
    for s in (sys.stdout, sys.stderr): s.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("query"); p.add_argument("--out"); p.add_argument("--online", action="store_true"); p.add_argument("--take", type=int)
    p.add_argument("--license", default="cc0,by", help="cc0,by (mặc định, thương mại) · thêm by-sa, by-nc… nếu chỉ dùng cá nhân")
    a = p.parse_args()
    if a.online:
        res = openverse(a.query, a.license)
        if not res: sys.exit("Openverse: không có kết quả.")
        for i, r in enumerate(res, 1):
            print(f"{i}. {r.get('title')} — {r.get('creator')} — {r.get('license')} {r.get('license_version') or ''} — {r.get('duration') and round(r['duration'] / 1000, 1)} s — {r.get('foreign_landing_url')}")
        if a.take:
            if not a.out: sys.exit("--take cần --out")
            r = res[a.take - 1]; req = urllib.request.Request(r["url"], headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as src, open(a.out, "wb") as dst: dst.write(src.read())
            json.dump({"nguon": "Openverse", **{k: r.get(k) for k in ("title", "creator", "license", "license_version", "license_url", "foreign_landing_url", "url", "attribution")}},
                      open(a.out + ".license.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print("→", a.out, "(+ .license.json — ghi công nếu giấy phép là by)")
        return
    hit = local(a.query)
    if hit: print("Có sẵn:", hit); return
    if not a.out: sys.exit("Cần --out để tạo âm thanh mới.")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    m = make(a.query, a.out)
    if m: print("earshot:", m); return
    sys.exit("Chưa có earshot ở .tools/earshot-env và bộ sẵn có không có tên này — thử `npm run sfx:synth` hoặc --online.")


if __name__ == "__main__":
    main()
