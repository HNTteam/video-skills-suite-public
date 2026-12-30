import fs from 'node:fs';
import path from 'node:path';

// These anchors apply only to the verified Rea-Video revision in system-deps.mjs.
// Fail closed if a future version changes a scoring/measurement site.
export function addAnimationDetection(pkg) {
  const root = path.join(pkg, 'rea_video');
  function patch(name, edits) {
    const target = name === 'pyproject.toml' ? path.join(pkg, name) : path.join(root, name);
    const raw = fs.readFileSync(target, 'utf8');
    let code = raw.replace(/\r\n/g, '\n');
    for (const [before, after] of edits) {
      if (code.split(before).length !== 2) throw Error('Cần kiểm tra lại bộ nhận diện hoạt hình trong ' + name);
      code = code.replace(before, () => after);
    }
    fs.writeFileSync(target, raw.includes('\r\n') ? code.replace(/\n/g, '\r\n') : code);
  }
  fs.copyFileSync(new URL('./rea_animation.py', import.meta.url), path.join(root, 'rea_animation.py'), fs.constants.COPYFILE_EXCL);
  // A distinct local version prevents pip from reusing the stock build.
  patch('pyproject.toml', [['version = "0.1.0"', 'version = "0.1.0+hct.2d.1"']]);
  patch('__init__.py', [['__version__ = "0.1.0"', '__version__ = "0.1.0+hct.2d.1"']]);
  patch('features.py', [
    ['    agg.update(resampling_signature(samples.sharpness))',
     '    from .rea_animation import measure\n    agg["line_animation"] = measure(samples.frames)\n    agg.update(resampling_signature(samples.sharpness))'],
  ]);
  patch('classify.py', [
    ['anim_2d / stop_motion have no pixel test yet', 'Outlined 2D motion is estimated locally. Stop motion has no pixel test yet'],
    ['Only an image reader (VLM or agent) can call these three, see UNMEASURED.', 'An image reader can still identify other styles of 2D animation.'],
    ['UNMEASURED = ("anim_2d", "stop_motion", "film_footage")', 'UNMEASURED = ("stop_motion", "film_footage")'],
    ['    probs = _norm(s)\n    facts["live_hint"]',
     '    from .rea_animation import score\n    score(s, facts, ev, f, provenance, blocked=gen_tags or plat_aigc or cam_tags or lowlight or big_face)\n    probs = _norm(s)\n    facts["live_hint"]'],
  ]);
  // Preserve review of unmeasured artwork (e.g. animation without outlines), including old breakdowns.
  patch('pipeline.py', [
    ['if v in UNMEASURED and ((prov or {})', 'if (v in UNMEASURED or v == "anim_2d") and ((prov or {})'],
    ['# 2D animation / stop motion: the tools cannot score them, unless an explicit AIGC=1 label rules out film footage', '# keep an independent visual vote on drawn animation'],
    ['and label in UNMEASURED and not (rec.get("vlm") and rec.get("review")):',
     'and (label in UNMEASURED or (label == "anim_2d" and not rec["deterministic"]["facts"].get("line_animation"))) and not (rec.get("vlm") and rec.get("review")):'],
  ]);
}
