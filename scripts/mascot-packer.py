#!/usr/bin/env python3
"""
Module A: Auto Mascot Sprite Packer & Anchor Aligner (100% tu dong, read-only tu thu muc Ref).
- Quet TOAN BO anh mascot trong Phòng Edit\\Reference Mascot\\Mascot (V3.0, V3.1 va moi anh moi them vao sau nay).
- Tu dong tach nen kem/trang bang border flood-fill (giu nguyen hong trang, ao kem, mat trang ben trong vien den).
- Tu dong cat luoi (1x1, 2x1, 2x2, 3x2, 3+2 Model Sheet...) theo ranh trong (gutter projection).
- Can cung toa do dau/mat (sub-pixel/1px template matching) cho cac bang Lip_Sync de nhep mieng khong rung dau.
- Xuat alpha PNG + rig-manifest.json vao workspace/assets/mascots/hai-nhan-vat/ va dong bo vao public/mascots/hai-nhan-vat/ cho Remotion.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
SKIP_DIR_PREFIXES = ("99_backup", ".git", "__pycache__", "node_modules")

VISEME_6 = ["rest", "mbp", "small", "a", "ei", "ou"]
VISEME_4_HIGH_LOW = ["high_closed", "high_open", "low_closed", "low_open"]

KNOWN_POSES = {
    "cung_acting_dialogue": ["neutral", "listening", "explain_one_hand", "spread_hands", "stop", "thinking"],
    "cau_acting_dialogue": ["neutral", "curious", "question", "aha", "doubtful", "shy"],
    "cung_motion_keyposes": ["crouch", "push_off", "apex", "descending", "landing", "recovery"],
    "cau_motion_keyposes": ["crouch", "push_off", "apex", "descending", "landing", "recovery"],
    "cung_walk_keyposes": ["contact_r", "down_r", "passing_l", "up_l"],
    "cau_walk_keyposes": ["contact_r", "down_r", "passing_l", "up_l"],
    "cung_comedy_expressions": ["shock", "smug", "facepalm", "deadpan", "blush", "fired_up"],
    "cau_comedy_expressions": ["shock", "starry", "smug", "dizzy", "panic", "proud"],
    "cung_dynamic_actions": ["point_dramatic", "prop_sip", "check_board", "slump_melt", "cheer_jump", "whisper_lean"],
    "cau_dynamic_actions": ["dash_run", "scribble", "cheer_jump", "magnifying", "point_dramatic", "panic_head"],
    "cung_fullbody_reactions": ["shock_full", "smug_full", "facepalm_full", "deadpan_full", "blush_full", "fired_up_full"],
    "cau_fullbody_reactions": ["shock_full", "starry_full", "smug_full", "dizzy_full", "panic_full", "proud_full"],
}


def slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "_", text).strip("_").lower()
    return s or "item"


def file_signature(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clean_feet(tile: Image.Image, limit: int = 30) -> Image.Image:
    """Remove isolated flecks below the ankles, never trim connected ink or props."""
    rgba = np.array(tile)
    alpha = rgba[:, :, 3]
    top = int(tile.height * .8)
    mask = alpha[top:] > 128
    for y, x in zip(*np.nonzero(mask)):
        if not mask[y, x]:
            continue
        stack = [(int(y), int(x))]
        mask[y, x] = False
        pixels = []
        keep = False
        while stack:
            i, j = stack.pop()
            if i == 0 or len(pixels) >= limit:
                keep = True
            if not keep:
                pixels.append((i, j))
            for ny in range(max(0, i-1), min(mask.shape[0], i+2)):
                for nx in range(max(0, j-1), min(mask.shape[1], j+2)):
                    if mask[ny, nx]:
                        stack.append((ny, nx))
                        mask[ny, nx] = False
        if not keep:
            for i, j in pixels:
                alpha[top+i, j] = 0
    # Retain the soft anti-aliased rim only around surviving ink.
    solid = alpha > 128
    padded = np.pad(solid, 1)
    rim = np.logical_or.reduce([padded[y:y+tile.height, x:x+tile.width] for y in range(3) for x in range(3)])
    alpha[top:][~rim[top:]] = 0
    return Image.fromarray(rgba)


def publish_manifest(root: Path, manifest: dict, archive: Path) -> None:
    # Retire only files owned by the previous manifest. Never scan/delete arbitrary PNGs.
    dest = root / "rig-manifest.json"
    current = {sp["file"] for sh in manifest["sheets"] for sp in sh["sprites"]}
    if len(current) != manifest["totalSprites"]:
        raise ValueError("Trùng đường dẫn sprite")
    if dest.exists():
        try:
            old = json.loads(dest.read_text(encoding="utf-8"))
            previous = {sp["file"] for sh in old["sheets"] for sp in sh["sprites"]}
        except (ValueError, KeyError, TypeError):
            previous = set()
        for rel in previous - current:
            src = root / rel
            if (not rel.startswith("sprites/") or ".." in Path(rel).parts or src.suffix != ".png"
                    or not src.is_file() or not src.resolve().is_relative_to(root.resolve() / "sprites")):
                continue
            target = archive / file_signature(src) / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            src.replace(target)
    tmp = dest.with_suffix(f".{os.getpid()}.tmp")
    tmp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(dest)


def detect_bg_stats(rgb: np.ndarray) -> tuple[np.ndarray, float]:
    h, w, _ = rgb.shape
    pad = max(6, min(20, h // 36, w // 36))
    corners = np.concatenate(
        [
            rgb[:pad, :pad].reshape(-1, 3),
            rgb[:pad, w - pad :].reshape(-1, 3),
            rgb[h - pad :, :pad].reshape(-1, 3),
            rgb[h - pad :, w - pad :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg = np.median(corners, axis=0).astype(np.float32)
    dists = np.linalg.norm(corners.astype(np.float32) - bg[None, :], axis=1)
    # Tight adaptive tolerance: uniform studio ivory (std ~0.6) -> tol ~12-14, safely below cream sleeve dist (~23+)
    bg_p99 = float(np.percentile(dists, 99))
    tol = float(np.clip(bg_p99 * 2.4 + 6.5, 11.0, 16.5))
    return bg, tol


def border_flood_fill_alpha(
    img: Image.Image,
    tolerance: float | None = None,
    strip_ground_shadow: bool = False,
) -> Image.Image:
    """
    Studio-grade matte extraction v1.3.0:
    1. Exterior border flood-fill with adaptive tight RGB tolerance (11-16.5) + edge-gradient barrier.
    2. Optional un-outlined ground-shadow removal (for full-body sheets): removes flat beige ground ovals
       outside black ink outlines so full-body sprites float cleanly on any dark/colored scene AND frees
       trapped ivory triangles between the two legs!
    3. Interior enclosed-pocket removal: removes trapped ivory pockets inside closed ink loops
       (armpits, mug handles, between legs) with dark-ink enclosure verification.
    4. Aggressive outer-rim de-fringing (choke + ink-color decontamination): eliminates the 1px bright
       cream rim along thick black outlines so sprites look razor-sharp even at 400% zoom on dark backgrounds.
    """
    rgba = np.array(img.convert("RGBA"))
    h, w, _ = rgba.shape

    if np.mean(rgba[:, :, 3] < 16) > 0.05:
        return img.convert("RGBA")

    rgb = rgba[:, :, :3].astype(np.float32)
    bg, auto_tol = detect_bg_stats(rgb)
    tol = auto_tol if tolerance is None else tolerance

    diff_rgb = np.abs(rgb - bg[None, None, :])
    dist = np.linalg.norm(diff_rgb, axis=2)
    max_ch = np.max(diff_rgb, axis=2)
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)

    gx = np.zeros((h, w), dtype=np.float32)
    gy = np.zeros((h, w), dtype=np.float32)
    gx[:, 1:] = np.linalg.norm(rgb[:, 1:] - rgb[:, :-1], axis=2)
    gy[1:, :] = np.linalg.norm(rgb[1:, :] - rgb[:-1, :], axis=2)
    grad = np.maximum(gx, gy)

    def dilate1(m: np.ndarray) -> np.ndarray:
        out = m.copy()
        out[1:, :] |= m[:-1, :]
        out[:-1, :] |= m[1:, :]
        out[:, 1:] |= m[:, :-1]
        out[:, :-1] |= m[:, 1:]
        return out

    # --- Stage 1: Precision Exterior Flood-Fill ---
    bg_candidate = (dist <= tol) & (max_ch <= tol * 0.85) & (grad <= tol * 1.35)
    bg_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if bg_candidate[0, x] and not bg_mask[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x] and not bg_mask[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and bg_candidate[cy - 1, cx] and not bg_mask[cy - 1, cx]:
            bg_mask[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and bg_candidate[cy + 1, cx] and not bg_mask[cy + 1, cx]:
            bg_mask[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and bg_candidate[cy, cx - 1] and not bg_mask[cy, cx - 1]:
            bg_mask[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and bg_candidate[cy, cx + 1] and not bg_mask[cy, cx + 1]:
            bg_mask[cy, cx + 1] = True
            q.append((cy, cx + 1))

    # --- Stage 2: Un-outlined Ground-Shadow & Trapped Leg-Gap Removal (Full-Body Sheets Only) ---
    # Ground shadows are flat warm-beige ovals (lum 175-250, sat < 44, dist <= 58) outside closed black ink outlines.
    # Flood-filling them from bg_mask without ever crossing dark ink (lum < 115) removes BOTH the oval AND
    # opens the path to the ivory triangle trapped between the character's legs!
    if strip_ground_shadow:
        shadow_cand = (~bg_mask) & (lum >= 165.0) & (sat <= 48.0) & (dist <= 85.0)
        seeds = dilate1(bg_mask) & shadow_cand
        if np.any(seeds):
            sq: deque[tuple[int, int]] = deque()
            sy, sx = np.where(seeds)
            for y, x in zip(sy.tolist(), sx.tolist()):
                bg_mask[y, x] = True
                sq.append((y, x))
            while sq:
                cy, cx = sq.popleft()
                if cy > 0 and shadow_cand[cy - 1, cx] and not bg_mask[cy - 1, cx]:
                    bg_mask[cy - 1, cx] = True
                    sq.append((cy - 1, cx))
                if cy + 1 < h and shadow_cand[cy + 1, cx] and not bg_mask[cy + 1, cx]:
                    bg_mask[cy + 1, cx] = True
                    sq.append((cy + 1, cx))
                if cx > 0 and shadow_cand[cy, cx - 1] and not bg_mask[cy, cx - 1]:
                    bg_mask[cy, cx - 1] = True
                    sq.append((cy, cx - 1))
                if cx + 1 < w and shadow_cand[cy, cx + 1] and not bg_mask[cy, cx + 1]:
                    bg_mask[cy, cx + 1] = True
                    sq.append((cy, cx + 1))

    # --- Stage 3: Interior Enclosed Background Pocket Removal ---
    inner_cand = (~bg_mask) & (dist <= min(9.5, tol * 0.88)) & (max_ch <= 8.0)
    if np.any(inner_cand):
        inner_vis = np.zeros((h, w), dtype=bool)
        ys_c, xs_c = np.where(inner_cand)
        for sy, sx in zip(ys_c.tolist(), xs_c.tolist()):
            if inner_vis[sy, sx]:
                continue
            comp: list[tuple[int, int]] = []
            iq: deque[tuple[int, int]] = deque([(sy, sx)])
            inner_vis[sy, sx] = True
            while iq:
                cy, cx = iq.popleft()
                comp.append((cy, cx))
                if cy > 0 and inner_cand[cy - 1, cx] and not inner_vis[cy - 1, cx]:
                    inner_vis[cy - 1, cx] = True
                    iq.append((cy - 1, cx))
                if cy + 1 < h and inner_cand[cy + 1, cx] and not inner_vis[cy + 1, cx]:
                    inner_vis[cy + 1, cx] = True
                    iq.append((cy + 1, cx))
                if cx > 0 and inner_cand[cy, cx - 1] and not inner_vis[cy, cx - 1]:
                    inner_vis[cy, cx - 1] = True
                    iq.append((cy, cx - 1))
                if cx + 1 < w and inner_cand[cy, cx + 1] and not inner_vis[cy, cx + 1]:
                    inner_vis[cy, cx + 1] = True
                    iq.append((cy, cx + 1))

            if len(comp) < 35:
                continue
            c_ys = np.array([p[0] for p in comp])
            c_xs = np.array([p[1] for p in comp])
            if float(np.median(dist[c_ys, c_xs])) > 6.5:
                continue
            y0, y1 = max(0, int(c_ys.min()) - 2), min(h, int(c_ys.max()) + 3)
            x0, x1 = max(0, int(c_xs.min()) - 2), min(w, int(c_xs.max()) + 3)
            sub_m = np.zeros((y1 - y0, x1 - x0), dtype=bool)
            sub_m[c_ys - y0, c_xs - x0] = True
            sub_d = dilate1(sub_m)
            perim = sub_d & (~sub_m)
            if np.any(perim):
                p_rgb = rgb[y0:y1, x0:x1][perim]
                p_lum = 0.299 * p_rgb[:, 0] + 0.587 * p_rgb[:, 1] + 0.114 * p_rgb[:, 2]
                p_bg = bg_mask[y0:y1, x0:x1][perim]
                dark_or_bg = float(np.mean((p_lum < 145.0) | p_bg))
                if dark_or_bg >= 0.38:
                    bg_mask[c_ys, c_xs] = True

    # --- Stage 4: Outer-Rim Choke & Ink Color Decontamination (Zero Bright Halo on Dark BG!) ---
    # Run 2 tight choke passes on bright anti-alias bleed sitting directly OUTSIDE dark ink outlines
    dark_ink = (~bg_mask) & (lum < 95.0)
    near_dark_ink = dilate1(dark_ink)
    near_dark_ink2 = dilate1(near_dark_ink)

    for _ in range(2):
        ring1 = dilate1(bg_mask) & (~bg_mask)
        bright_rim = ring1 & near_dark_ink2 & (lum > 105.0)
        near_bg_edge = ring1 & (dist <= tol * 1.45) & (max_ch <= tol * 1.25)
        bg_mask |= bright_rim | near_bg_edge

    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[bg_mask] = 0

    # Remaining 1px outer edge touching dark ink: smooth alpha + push RGB toward clean deep ink (#141414)
    fringe1 = dilate1(bg_mask) & (~bg_mask)
    ink_fringe = fringe1 & near_dark_ink2 & (lum > 45.0)
    if np.any(ink_fringe):
        a_ink = np.clip((195.0 - lum[ink_fringe]) / 150.0, 0.12, 1.0)
        alpha[ink_fringe] = (a_ink * 255.0).astype(np.uint8)
        rgba[ink_fringe, 0] = 18
        rgba[ink_fringe, 1] = 18
        rgba[ink_fringe, 2] = 18

    # Non-ink fringe (e.g. open-bottom cream sleeves): gentle un-premultiply only if very close to bg
    other_fringe = fringe1 & (~ink_fringe) & (dist <= tol + 8.0)
    if np.any(other_fringe):
        a_f = np.clip((dist[other_fringe] - tol * 0.7) / (8.0 + tol * 0.3), 0.0, 1.0)
        alpha[other_fringe] = (a_f * 255.0).astype(np.uint8)

    rgba[:, :, 3] = alpha
    return Image.fromarray(rgba, mode="RGBA")


def find_segments(mask_1d: np.ndarray, min_size: int, min_gap: int) -> list[tuple[int, int]]:
    """Find contiguous foreground spans, merging gaps smaller than min_gap."""
    n = len(mask_1d)
    spans: list[tuple[int, int]] = []
    i = 0
    while i < n:
        if mask_1d[i]:
            start = i
            while i < n and mask_1d[i]:
                i += 1
            spans.append((start, i))
        else:
            i += 1

    if not spans:
        return []

    merged: list[tuple[int, int]] = [spans[0]]
    for s, e in spans[1:]:
        ps, pe = merged[-1]
        if s - pe < min_gap:
            merged[-1] = (ps, e)
        else:
            merged.append((s, e))

    return [(s, e) for (s, e) in merged if (e - s) >= min_size]


def slice_sheet(rgba_img: Image.Image, force_single: bool = False) -> list[Image.Image]:
    """Slice a multi-pose sheet into individual cropped RGBA sprites using row-then-column gutters."""
    arr = np.array(rgba_img)
    h, w, _ = arr.shape
    fg = arr[:, :, 3] > 24

    if not np.any(fg):
        return []

    if force_single:
        ys, xs = np.where(fg)
        pad = 6
        y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
        x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
        return [rgba_img.crop((x0, y0, x1, y1))]

    row_has_fg = fg.sum(axis=1) > max(3, int(w * 0.004))
    rows = find_segments(row_has_fg, min_size=max(40, int(h * 0.12)), min_gap=max(10, int(h * 0.015)))
    if not rows:
        rows = [(0, h)]

    tiles: list[Image.Image] = []
    for ry0, ry1 in rows:
        sub_fg = fg[ry0:ry1, :]
        col_has_fg = sub_fg.sum(axis=0) > max(3, int((ry1 - ry0) * 0.006))
        cols = find_segments(col_has_fg, min_size=max(40, int(w * 0.08)), min_gap=max(10, int(w * 0.012)))
        if not cols:
            cols = [(0, w)]
        for cx0, cx1 in cols:
            cell_fg = fg[ry0:ry1, cx0:cx1]
            ys, xs = np.where(cell_fg)
            if len(ys) == 0:
                continue
            pad = 6
            y0 = max(0, ry0 + int(ys.min()) - pad)
            y1 = min(h, ry0 + int(ys.max()) + pad + 1)
            x0 = max(0, cx0 + int(xs.min()) - pad)
            x1 = min(w, cx0 + int(xs.max()) + pad + 1)
            tiles.append(rgba_img.crop((x0, y0, x1, y1)))

    return tiles


def align_lipsync_tiles(tiles: list[Image.Image]) -> tuple[list[Image.Image], list[dict]]:
    """
    Align mouth tiles (rest, mbp, small, a, ei, ou) onto a uniform canvas
    by matching the upper-head region (eyes/forehead) via grayscale correlation.
    """
    if len(tiles) <= 1:
        return tiles, [{"dx": 0, "dy": 0}] * len(tiles)

    # First place all tiles centered horizontally, bottom-aligned on a shared working canvas
    max_w = max(t.width for t in tiles)
    max_h = max(t.height for t in tiles)
    margin = 24
    cw, ch = max_w + margin * 2, max_h + margin * 2

    def place(tile: Image.Image, dx: int = 0, dy: int = 0) -> Image.Image:
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        ox = (cw - tile.width) // 2 + dx
        oy = (ch - margin - tile.height) + dy
        canvas.paste(tile, (ox, oy), tile)
        return canvas

    def upper_gray(img: Image.Image) -> np.ndarray:
        # Downsample 2x for fast robust alignment on upper 48% (forehead + eyes)
        small = img.resize((cw // 2, ch // 2), Image.Resampling.BILINEAR)
        arr = np.array(small).astype(np.float32)
        gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        # Weight by alpha so transparent pixels don't skew matching
        a = arr[:, :, 3] / 255.0
        g = (255.0 - gray) * a  # ink/head silhouette strength
        return g[: int(g.shape[0] * 0.50), :]

    ref_img = place(tiles[0], 0, 0)
    ref_u = upper_gray(ref_img)

    aligned = [ref_img]
    shifts = [{"dx": 0, "dy": 0}]

    for tile in tiles[1:]:
        cand_base = place(tile, 0, 0)
        cand_u = upper_gray(cand_base)
        uh, uw = ref_u.shape
        best_score = -1e18
        best_dx, best_dy = 0, 0

        # Search +-14px at half-res (+-28px full-res)
        r = 12
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                y0_r = max(0, dy)
                y1_r = min(uh, uh + dy)
                x0_r = max(0, dx)
                x1_r = min(uw, uw + dx)

                y0_c = max(0, -dy)
                y1_c = y0_c + (y1_r - y0_r)
                x0_c = max(0, -dx)
                x1_c = x0_c + (x1_r - x0_r)

                diff = ref_u[y0_r:y1_r, x0_r:x1_r] - cand_u[y0_c:y1_c, x0_c:x1_c]
                score = -float(np.mean(diff * diff))
                if score > best_score:
                    best_score = score
                    best_dx, best_dy = dx * 2, dy * 2

        aligned.append(place(tile, best_dx, best_dy))
        shifts.append({"dx": best_dx, "dy": best_dy})

    # Tight uniform crop across all aligned tiles so canvas stays compact
    union_fg = np.zeros((ch, cw), dtype=bool)
    for im in aligned:
        union_fg |= np.array(im)[:, :, 3] > 20
    ys, xs = np.where(union_fg)
    if len(ys) > 0:
        pad = 6
        y0, y1 = max(0, int(ys.min()) - pad), min(ch, int(ys.max()) + pad + 1)
        x0, x1 = max(0, int(xs.min()) - pad), min(cw, int(xs.max()) + pad + 1)
        aligned = [im.crop((x0, y0, x1, y1)) for im in aligned]

    return aligned, shifts


def infer_metadata(rel_path: Path) -> dict:
    parts_low = [p.lower() for p in rel_path.parts]
    stem_low = rel_path.stem.lower()
    joined = "/".join(parts_low)

    if "01_cung" in parts_low or stem_low.startswith("cung_"):
        character = "cung"
    elif "02_cau" in parts_low or stem_low.startswith("cau_"):
        character = "cau"
    elif "props" in joined:
        character = "props"
    elif "duo" in joined:
        character = "duo"
    else:
        character = "custom"

    if "lip_sync" in joined or "mouth" in stem_low:
        category = "lip_sync"
    elif "fullbody_reactions" in joined or "fullbody_reactions" in stem_low:
        category = "fullbody_reactions"
    elif "comedy_expressions" in joined or "comedy_expressions" in stem_low:
        category = "comedy_expressions"
    elif "dynamic_actions" in joined or "dynamic_actions" in stem_low:
        category = "dynamic_actions"
    elif "acting" in stem_low:
        category = "acting"
    elif "walk" in stem_low:
        category = "walk"
    elif "motion" in stem_low:
        category = "motion"
    elif "expression" in joined:
        category = "expressions"
    elif "wardrobe" in joined:
        category = "wardrobe"
    elif "turnaround" in joined or "model_sheet" in stem_low:
        category = "turnaround"
    elif "master" in joined or "duo_scale" in stem_low:
        category = "master"
    elif "interaction" in joined:
        category = "interaction"
    elif "props" in joined:
        category = "props"
    else:
        category = "custom"

    if "three_quarter" in stem_low:
        angle = "three_quarter"
    elif "front" in stem_low:
        angle = "front"
    elif "profile" in stem_low:
        angle = "profile"
    elif "high_low" in stem_low:
        angle = "high_low"
    else:
        angle = "default"

    version = (
        "v3.2"
        if "v3.2" in joined
        else ("v3.1" if "v3.1" in joined else ("v3.0" if "v3.0" in joined else "custom"))
    )
    force_single = category == "master" and "scale" not in stem_low

    return {
        "character": character,
        "category": category,
        "angle": angle,
        "version": version,
        "force_single": force_single,
    }


def tile_label(stem_low: str, category: str, angle: str, idx: int, total: int) -> str:
    if category == "lip_sync":
        if angle == "high_low" and total == 4:
            return VISEME_4_HIGH_LOW[idx]
        if total == 6:
            return VISEME_6[idx]
    for prefix, names in KNOWN_POSES.items():
        if stem_low.startswith(prefix) and total == len(names):
            return names[idx]
    return f"tile_{idx + 1:02d}"


def discover_images(src_root: Path) -> list[Path]:
    found: list[Path] = []
    for root, dirs, files in os.walk(src_root):
        dirs[:] = [d for d in sorted(dirs) if not d.lower().startswith(SKIP_DIR_PREFIXES)]
        for fn in sorted(files):
            p = Path(root) / fn
            if p.suffix.lower() in IMAGE_EXTS:
                found.append(p)
    return found


def pack_mascots(src_root: Path, out_root: Path, public_root: Path | None, force: bool = False) -> dict:
    roots = [src_root.resolve(), out_root.resolve()]
    if public_root is not None:
        roots.append(public_root.resolve())
    if any(a.is_relative_to(b) for i, a in enumerate(roots) for j, b in enumerate(roots) if i != j):
        raise ValueError("Thư mục gốc, thư mục xuất và public phải tách riêng")
    out_root.mkdir(parents=True, exist_ok=True)
    sprites_dir = out_root / "sprites"
    sprites_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = out_root / "rig-manifest.json"

    prev_sheets: dict[str, dict] = {}
    if manifest_path.exists():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8"))
            if old.get("schemaVersion") == "1.4.0":
                for s in old.get("sheets", []):
                    prev_sheets[s["sourceRelPath"]] = s
        except Exception:
            prev_sheets = {}

    images = discover_images(src_root)
    sheets_out: list[dict] = []
    processed = 0
    reused = 0

    if not images:
        raise ValueError("Kho Mascot trống, giữ nguyên bản hiện có")
    # Keep published IDs stable even when a new namesake sorts before the original.
    used = {(sh["character"], sh["category"], sh["sheetId"]): rel
            for rel, sh in prev_sheets.items()}
    for img_path in images:
        rel = img_path.relative_to(src_root)
        rel_str = rel.as_posix()
        sig = file_signature(img_path)

        prev = prev_sheets.get(rel_str)
        meta = infer_metadata(rel)
        clean_ground = meta["category"] in ("dynamic_actions", "acting", "walk", "motion", "fullbody_reactions")
        if clean_ground:
            sig = ("acting3-" if meta["category"] == "acting" else "ground2-") + sig
        base = slugify(rel.stem)
        sheet_slug = prev["sheetId"] if prev else base
        if not re.fullmatch(r"[a-z0-9_]+", sheet_slug):
            raise ValueError("Tên bảng không hợp lệ")
        key = meta["character"], meta["category"], sheet_slug
        if key in used and used[key] != rel_str:
            sheet_slug = base + "_" + hashlib.sha256(rel_str.encode()).hexdigest()[:12]
            key = meta["character"], meta["category"], sheet_slug
            if key in used:
                raise ValueError(f"Trùng mã bảng {rel_str}")
        used[key] = rel_str
        if (
            not force and prev and prev["sheetId"] == sheet_slug
            and prev.get("signature") == sig
            and all((out_root / sp["file"]).exists() for sp in prev.get("sprites", []))
        ):
            sheets_out.append(prev)
            reused += 1
            continue

        sub_dir = sprites_dir / meta["character"] / meta["category"] / sheet_slug
        if not sub_dir.resolve().is_relative_to(out_root.resolve() / "sprites"):
            raise ValueError("Đường dẫn sprite ngoài vùng xuất")
        sub_dir.mkdir(parents=True, exist_ok=True)

        is_full_body = meta["category"] not in ("lip_sync", "comedy_expressions", "expressions")
        with Image.open(img_path) as im:
            rgba = border_flood_fill_alpha(im, strip_ground_shadow=is_full_body)

        tiles = slice_sheet(rgba, force_single=meta["force_single"])
        shifts = [{"dx": 0, "dy": 0}] * len(tiles)
        if meta["category"] == "lip_sync" and len(tiles) > 1:
            tiles, shifts = align_lipsync_tiles(tiles)

        sprite_entries: list[dict] = []
        for i, tile in enumerate(tiles):
            lbl = tile_label(rel.stem.lower(), meta["category"], meta["angle"], i, len(tiles))
            fname = f"{sheet_slug}__{lbl}.png"
            fpath = sub_dir / fname
            if clean_ground:
                tile = clean_feet(tile, limit=256 if meta["category"] == "acting" else 30)
            tmp = fpath.with_suffix(f".{os.getpid()}.tmp")
            tile.save(tmp, format="PNG", optimize=True)
            tmp.replace(fpath)
            rel_out = fpath.relative_to(out_root).as_posix()
            sprite_entries.append(
                {
                    "id": f"{meta['character']}.{meta['category']}.{sheet_slug}.{lbl}",
                    "label": lbl,
                    "index": i,
                    "file": rel_out,
                    "width": tile.width,
                    "height": tile.height,
                    "alignShift": shifts[i],
                }
            )

        sheets_out.append(
            {
                "sheetId": sheet_slug,
                "sourceRelPath": rel_str,
                "signature": sig,
                "character": meta["character"],
                "category": meta["category"],
                "angle": meta["angle"],
                "version": meta["version"],
                "tileCount": len(sprite_entries),
                "sprites": sprite_entries,
            }
        )
        processed += 1

    # Build quick lookup index for Remotion (lipSync + acting + expressions + wardrobe + master)
    index: dict[str, dict] = {"cung": {}, "cau": {}, "duo": {}, "props": {}, "custom": {}}
    for sh in sheets_out:
        ch = sh["character"]
        cat = sh["category"]
        index.setdefault(ch, {}).setdefault(cat, {})
        if cat == "lip_sync":
            lookup = index[ch][cat]
            key = sh["angle"]
            if key in lookup:
                key = sh["sheetId"]
            lookup[key] = {sp["label"]: sp["file"] for sp in sh["sprites"]}
        else:
            index[ch][cat][sh["sheetId"]] = {sp["label"]: sp["file"] for sp in sh["sprites"]}

    manifest = {
        "schemaVersion": "1.4.0",
        "sourceRoot": str(src_root),
        "totalSheets": len(sheets_out),
        "totalSprites": sum(s["tileCount"] for s in sheets_out),
        "index": index,
        "sheets": sheets_out,
    }
    archive = out_root.parent / (out_root.name + "-retired")
    publish_manifest(out_root, manifest, archive)

    # Sync to Remotion public/mascots/hai-nhan-vat so staticFile() works out of the box
    if public_root is not None:
        public_root.mkdir(parents=True, exist_ok=True)
        for sh in sheets_out:
            for sp in sh["sprites"]:
                src_f = out_root / sp["file"]
                dst_f = public_root / sp["file"]
                dst_f.parent.mkdir(parents=True, exist_ok=True)
                if not dst_f.resolve().is_relative_to(public_root.resolve() / "sprites"):
                    raise ValueError("Đường dẫn public ngoài vùng xuất")
                if not dst_f.exists() or file_signature(src_f) != file_signature(dst_f):
                    tmp = dst_f.with_suffix(f".{os.getpid()}.tmp")
                    shutil.copy2(src_f, tmp)
                    tmp.replace(dst_f)
        publish_manifest(public_root, manifest, archive)

    print(
        f"[mascot-packer] Hoan tat: {len(sheets_out)} bang ({processed} moi/cap nhat, {reused} giu nguyen), "
        f"tong {manifest['totalSprites']} sprite alpha -> {out_root}"
    )
    return manifest


def main() -> int:
    suite_root = Path(__file__).resolve().parent.parent
    editor_root = suite_root.parent
    default_src = editor_root / "Phòng Edit" / "Reference Mascot" / "Mascot"
    default_out = suite_root / "workspace" / "assets" / "mascots" / "hai-nhan-vat"
    default_pub = suite_root / "tracks" / "01-remotion-social" / "public" / "mascots" / "hai-nhan-vat"

    ap = argparse.ArgumentParser(description="Auto Mascot Sprite Packer & Lip-Sync Aligner (Module A)")
    ap.add_argument("--src", type=Path, default=default_src, help="Thu muc goc chua anh Reference Mascot")
    ap.add_argument("--out", type=Path, default=default_out, help="Thu muc xuat sprite + rig-manifest.json")
    ap.add_argument("--public", type=Path, default=default_pub, help="Thu muc public Remotion de dong bo")
    ap.add_argument("--no-public", action="store_true", help="Khong dong bo sang Remotion public/")
    ap.add_argument("--force", action="store_true", help="Cat lai toan bo bo qua cache")
    args = ap.parse_args()

    if not args.src.exists():
        print(f"[mascot-packer] Loi: Khong tim thay thu muc nguon {args.src}", file=sys.stderr)
        return 1

    pack_mascots(args.src, args.out, None if args.no_public else args.public, force=args.force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
