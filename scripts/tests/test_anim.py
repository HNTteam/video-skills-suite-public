import sys
import tempfile
import unittest
from pathlib import Path
from subprocess import CompletedProcess
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "kit"))
import anim


class SnapshotTest(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.work = Path(root.name)
        self.out = self.work / "demo.snaps"
        self.out.mkdir()
        self.old = self.out / "frame-03-at-6.597s.png"
        self.old.write_bytes(b"old")
        self.new = self.work / "snapshots" / "frame-03-at-3.88s.png"
        self.new.parent.mkdir()
        self.new.write_bytes(b"new")

    @patch.object(anim, "hyperframes", return_value=CompletedProcess([], 0, "", ""))
    def test_new_duration_archives_stale_frame(self, _run):
        note = self.out / "personal.png"
        note.write_bytes(b"note")
        anim.snapshots(self.work, [3.5], self.out)
        self.assertEqual(list(self.out.glob("frame-*.png")), [self.out / self.new.name])
        self.assertEqual(next(self.out.glob(".previous-*/" + self.old.name)).read_bytes(), b"old")
        self.assertEqual(note.read_bytes(), b"note")

    @patch.object(anim, "hyperframes", return_value=CompletedProcess([], 1, "", "error"))
    def test_failure_keeps_previous_frames(self, _run):
        with self.assertRaises(SystemExit):
            anim.snapshots(self.work, [3.5], self.out)
        self.assertEqual(self.old.read_bytes(), b"old")
        self.assertFalse((self.out / self.new.name).exists())


class SceneFrameTest(unittest.TestCase):
    @patch.object(anim, "run")
    def test_visible_scene(self, run):
        run.return_value.stdout = bytes(range(256)) * 4 * 132
        anim.verify_scene_frames("vox.mp4", 4.4)

    @patch.object(anim, "run")
    def test_solid_tail_rejected(self, run):
        run.return_value.stdout = bytes(range(256)) * 4 * 123 + bytes([169]) * 1024 * 9
        with self.assertRaisesRegex(ValueError, "Blank frame 124"):
            anim.verify_scene_frames("vox.mp4", 4.4)

    @patch.object(anim, "run")
    def test_truncated_scene_rejected(self, run):
        run.return_value.stdout = bytes(range(256)) * 4 * 90
        with self.assertRaisesRegex(ValueError, "frame count"):
            anim.verify_scene_frames("vox.mp4", 4.4)


if __name__ == "__main__":
    unittest.main()

