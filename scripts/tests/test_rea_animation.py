"""Offline Rea-Video regression tests. Run with the suite's rea-video-env Python."""
import unittest
from importlib.util import find_spec

if find_spec('rea_video') is None:
    raise unittest.SkipTest('Optional Rea-Video CLI is only available inside rea-video-env')

import cv2
import numpy as np

from rea_video.classify import deterministic, top
from rea_video.features import ShotSamples, shot_features
from rea_video.rea_animation import measure


def drawing(i):
    image = np.full((270, 480, 3), (198, 235, 255), np.uint8)
    ink = (23, 31, 48)

    def circle(x, y, radius, color):
        cv2.circle(image, (x, y), radius, color, -1, cv2.LINE_AA)
        cv2.circle(image, (x, y), radius, ink, 3, cv2.LINE_AA)

    for x, sign in [(130, 1), (342, -1)]:
        y = int(110 + sign * 10 * np.sin(i * .9))
        circle(x, y + 75, 37, (90, 118, 205))
        for side in (-1, 1):
            circle(x + side * 38, y - 38, 17, (61, 149, 240))
            cv2.line(image, (x + side * 26, y + 60),
                     (x + side * 65, y + 40 + int(20 * np.sin(i * .5))), ink, 5)
        circle(x, y, 55, (80, 173, 240))
        for side in (-1, 1):
            circle(x + side * 20, y - 8, 12, (255, 250, 241))
            circle(x + side * 20 + i % 3, y - 9, 4, ink)
        cv2.ellipse(image, (x, y + 15), (19, 5 + i % 8), 0, 0, 360, ink, -1, cv2.LINE_AA)
    return image


class AnimationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.frames = [drawing(i) for i in range(16)]
        samples = ShotSamples(frames=cls.frames, frame_times=[i / 30 for i in range(16)])
        samples.pair_mad = [float(cv2.absdiff(a, b).mean()) for a, b in zip(cls.frames, cls.frames[1:])]
        cls.features = shot_features(samples, 30)

    def test_detects_articulated_drawing_without_a_file_or_a_model(self):
        probs, evidence, facts = deterministic(self.features, fps=30)
        self.assertTrue(facts['line_animation'])
        self.assertEqual(top(probs)[0], 'anim_2d')
        self.assertAlmostEqual(sum(probs.values()), 1.)
        self.assertLessEqual(probs['anim_2d'], .701)
        self.assertTrue(evidence)

    def test_held_drawing_between_short_movements(self):
        frames = [drawing(i // 3) for i in range(16)]
        probs, _, _ = deterministic(dict(self.features, line_animation=measure(frames), dup_ratio=.65), fps=30)
        self.assertEqual(top(probs)[0], 'anim_2d')

    def test_rigid_pan_and_static_are_not_animation(self):
        base = self.frames[0]
        pan = [cv2.warpAffine(base, np.array([[1., 0, i * 3], [0, 1., i]]), (480, 270),
                              borderMode=cv2.BORDER_REFLECT) for i in range(16)]
        for frames in ([base] * 16, pan):
            self.assertEqual(measure(frames)['moving'], 0)

    def test_no_override_for_explicit_origin_or_camera(self):
        for prov in ({'hints': {'generator': ['generator']}}, {'platform_aigc': True},
                     {'aigc': {'label': '1'}}, {'hints': {'camera': ['camera']}}):
            probs, _, facts = deterministic(self.features, provenance=prov, fps=30)
            self.assertNotEqual(top(probs)[0], 'anim_2d')
            self.assertFalse(facts.get('line_animation'))

    def test_legacy_and_short_input(self):
        self.assertFalse(measure([]))
        self.assertFalse(measure(self.frames[:3]))
        old = dict(self.features)
        old.pop('line_animation')
        self.assertNotEqual(top(deterministic(old, fps=30)[0])[0], 'anim_2d')

    def test_scrolling_titles_and_charts(self):
        for text in (True, False):
            frames = []
            for i in range(16):
                image = np.full((270, 480, 3), (198, 235, 255), np.uint8)
                if text:
                    cv2.putText(image, 'SALE 50%', (30+i*3, 129+i), cv2.FONT_HERSHEY_COMPLEX, 2.4, (23, 31, 48), 6, cv2.LINE_AA)
                else:
                    for j in range(10):
                        x = 65 + j * 35
                        cv2.rectangle(image, (x, int(140 + 58*np.sin(i*.5+j))), (x+25, 204), (23, 31, 48), 3)
                frames.append(image)
            self.assertFalse(measure(frames)['supported'])


if __name__ == '__main__':
    unittest.main()
