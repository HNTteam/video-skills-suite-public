"""Run with python scripts/tests/test_mascot_packer.py. All outputs live in a temporary directory."""
import contextlib
import io
import os
from pathlib import Path
import runpy
import tempfile
import unittest

import numpy as np
from PIL import Image

api = runpy.run_path(str(Path(__file__).resolve().parents[1] / "mascot-packer.py"))


class MascotPackerTest(unittest.TestCase):
    def test_reuse_collision_and_retirement(self):
        with tempfile.TemporaryDirectory() as root:
            src, out, pub = (Path(root) / name for name in ("src", "out", "public"))

            def pack():
                with contextlib.redirect_stdout(io.StringIO()):
                    return api["pack_mascots"](src, out, pub)

            def fixture(folder, value):
                p = src / folder / "CUNG_master.png"
                p.parent.mkdir(parents=True, exist_ok=True)
                arr = np.full((96, 96, 3), 255, dtype=np.uint8)
                arr[10:86, 10:86] = [2, 20, value]
                Image.fromarray(arr).save(p, compress_level=0)
                return p

            first = fixture("z", 40)
            before = first.read_bytes()
            original = pack()["sheets"][0]["sprites"][0]["file"]
            other = fixture("a", 60)
            result = pack()
            self.assertEqual(result["totalSprites"], 2)
            self.assertEqual(len(list(pub.rglob("*.png"))), 2)
            self.assertEqual(first.read_bytes(), before)
            self.assertEqual(result["sheets"][1]["sprites"][0]["file"], original)
            sig = api["file_signature"](other)
            st = other.stat()
            fixture("a", 80)
            os.utime(other, ns=(st.st_atime_ns, st.st_mtime_ns))
            self.assertEqual(other.stat().st_size, st.st_size)
            self.assertNotEqual(api["file_signature"](other), sig)
            self.assertNotEqual(pack()["sheets"][0]["signature"], sig)
            (pub / "unmanaged.png").write_bytes(before)
            other.unlink()
            self.assertEqual(pack()["totalSprites"], 1)
            self.assertEqual(list((pub / "sprites").rglob("*.png")), [pub / original])
            self.assertEqual((pub / "unmanaged.png").read_bytes(), before)
            self.assertTrue(any((Path(root) / "out-retired").rglob("*.png")))
            with self.assertRaises(ValueError):
                api["pack_mascots"](src, src / "nested", pub)

    def test_cleanup_preserves_connected_ink_and_upper_details(self):
        image = np.zeros((150, 80, 4), dtype=np.uint8)
        image[30:140, 10:25, 3] = 255
        image[50, 60, 3] = 255
        image[134, 60, 3] = 255
        fixed = np.array(api["clean_feet"](Image.fromarray(image)))
        self.assertEqual(fixed[134, 60, 3], 0)
        self.assertEqual(fixed[50, 60, 3], 255)
        self.assertTrue((fixed[30:140, 10:25, 3] == 255).all())


if __name__ == "__main__":
    unittest.main()
