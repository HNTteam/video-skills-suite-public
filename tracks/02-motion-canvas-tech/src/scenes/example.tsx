import { makeScene2D, Rect, Txt } from '@motion-canvas/2d';
import { all, createRef, waitFor } from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  const card = createRef<Rect>();

  view.fill('#0b1120');
  view.add(
    <Rect ref={card} width={540} height={180} radius={24} fill="#1e293b" stroke="#f97316" lineWidth={4}>
      <Txt text="Motion Canvas Tech Track" fill="#f8fafc" fontSize={36} fontFamily="sans-serif" />
    </Rect>,
  );

  yield* card().scale(1.12, 0.5);
  yield* all(card().scale(1, 0.4), card().fill('#0f172a', 0.4));
  yield* waitFor(1);
});
