// Evaluate by frame, not by render order. One exposure per drawing; no crossfade.
exports.bridgeAt = function bridgeAt(ordered, frame, fps) {
  const index = ordered.findIndex(beat => Math.round(beat.atSec * fps) > frame);
  const next = ordered[index];
  if (!next?.via?.length) return undefined;
  const count = next.via.length;
  const end = Math.round(next.atSec * fps);
  const floor = index ? Math.round(ordered[index-1].atSec * fps)+1 : 0;
  const frames = next.leadSec == null ? Math.round(2*count*fps/24) : Math.round(next.leadSec*fps);
  const start = Math.max(floor, end - Math.max(count, frames));
  if (end-start < count) throw Error('Thiếu khung cho dáng trung gian ở '+next.atSec+'s');
  if (frame < start) return undefined;
  return next.via[Math.floor((frame-start)*count/(end-start))];
}
