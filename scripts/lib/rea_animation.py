"""Offline evidence for outlined 2D animation, independent of filenames and asset libraries."""
import cv2
import numpy as np

from .i18n import T

_UNIT = np.ones((3, 3), np.uint8)
_BRUSH = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))


def _picture(frame):
    # Normalize the long side and avoid the usual caption, watermark and border regions.
    h, w = frame.shape[:2]
    scale = 480 / max(w, h)
    w, h = max(1, round(w * scale)), max(1, round(h * scale))
    image = cv2.resize(frame, (w, h), interpolation=cv2.INTER_AREA if scale <= 1 else cv2.INTER_LINEAR)
    image = image[round(.10*h):round(.80*h), round(.05*w):round(.95*w)]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    flat = cv2.subtract(cv2.dilate(gray, _UNIT), cv2.erode(gray, _UNIT)) < 7
    # Narrow dark contours separating painted areas. A single shadow edge is insufficient.
    valley = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, _BRUSH)
    ink = ((valley >= 32) & (gray < 138)).astype(np.uint8)
    linked = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, _UNIT)
    _, ids, stats, _ = cv2.connectedComponentsWithStats(linked)
    valid = (stats[:, 2] >= 23) & (stats[:, 3] >= 25) & (stats[:, 4] >= 96)
    valid[0] = False
    outline = cv2.dilate(valid[ids].astype(np.uint8), _UNIT) > 0
    dx = np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0))
    dy = np.abs(cv2.Sobel(gray, cv2.CV_32F, 0, 1))
    edge = dx*dx + dy*dy > 112**2
    # Long diagonal/curved ink strokes, unlike rows of small glyphs or rectangular UI.
    curved = edge & (np.minimum(dx, dy) > .225 * np.maximum(dx, dy))
    contour = outline & curved
    chroma = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)[:, :, 1]
    support = (flat.mean() >= .36 and (chroma > 65).mean() >= .085
               and .06 <= edge.mean() <= .34 and curved.sum() >= edge.sum() * .28
               and contour.mean() >= .018 and contour.sum() >= curved.sum() * .17)
    return gray, contour, bool(support)


def _moves(prev, gray, contour):
    # A held pose may last more than half the shot. Test sampled pairs instead
    # of requiring the median adjacent-frame flow to exceed a fixed threshold.
    count = np.count_nonzero(contour)
    if np.count_nonzero(contour & (cv2.absdiff(gray, prev) > 22)) <= .14 * count:
        return False
    pts = cv2.goodFeaturesToTrack(prev, 140, .015, 6)
    if pts is None or len(pts) < 10:
        return False
    nxt, ok, _ = cv2.calcOpticalFlowPyrLK(prev, gray, pts, None, winSize=(19, 19), maxLevel=2)
    if nxt is None or ok.sum() < 10:
        return False
    keep = ok.ravel() == 1
    matrix, _ = cv2.estimateAffinePartial2D(pts[keep], nxt[keep], ransacReprojThreshold=1.5)
    if matrix is None:
        return False
    aligned = cv2.warpAffine(prev, matrix, gray.shape[::-1], borderMode=cv2.BORDER_REFLECT)
    return np.count_nonzero(contour & (cv2.absdiff(gray, aligned) > 32)) > .10 * count


def measure(frames):
    """Require repeated, spatially extensive linework and motion on the outlines themselves."""
    if len(frames) < 4 or any(min(f.shape[:2]) < 80 for f in frames):
        return {}
    prev = None
    coverage, moving = [], 0
    indices = np.linspace(0, len(frames) - 1, min(16, len(frames))).round().astype(int)
    for idx in indices:
        gray, contour, supported = _picture(frames[idx])
        coverage.append(float(contour.mean()) if supported else 0.0)
        if supported and prev is not None and gray.shape == prev.shape:
            moving += int(_moves(prev, gray, contour))
        prev = gray
    return {"frames": len(indices), "supported": sum(c > 0 for c in coverage),
            "moving": moving, "coverage": round(float(np.median(coverage)), 5)}


def score(scores, facts, ev, f, provenance, blocked):
    obs = f.get("line_animation") or {}
    n = obs.get("frames", 0)
    # Respect stronger contrary evidence and distinguish rigid still pans from articulated motion.
    if (blocked or not 4 <= n <= 16 or facts.get("temporal_family") not in ("dynamic", "mostly_static")
            or (provenance or {}).get("aigc") or facts.get("ui_text", 0) > .5
            or f.get("face_area", 0) >= .06 or f.get("palette95", 999) > 430
            or f.get("noise_sigma", 99) > 2.8
            or obs.get("supported", 0) < .60 * n or obs.get("moving", 0) < max(2, .25 * (n - 1))
            or obs.get("coverage", 0) < .018):
        return
    # Give the class a bounded probability, leaving room for independent visual review.
    p = .51 + .09 * obs["supported"] / n + .10 * min(1, obs["moving"] / (n - 1))
    scores["anim_2d"] = sum(v for k, v in scores.items() if k != "anim_2d") * p / (1 - p)
    facts["line_animation"] = True
    ev.append(T("{a}/{n} 个采样画面有大面积色块和曲线描边，{m} 对画面的描边在移动，支持二维动画。不能据此认定素材来源。",
                "Flat fills and connected curved outlines in {a}/{n} samples, with moving outlines in {m} pairs, suggest 2D animation. This does not establish asset origin.",
                a=obs["supported"], n=n, m=obs["moving"]))
