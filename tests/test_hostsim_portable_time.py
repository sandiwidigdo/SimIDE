"""FND-13: the firmware-twin shims use portable time helpers (simide_host.h), never POSIX-only calls.

localtime_r / gmtime_r / tm_gmtoff do not exist in the Windows CRT, so a twin that used them failed to build
on Windows. The helpers must also give the same answer as POSIX where both exist.
"""

import os
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOSTSIM = os.path.join(ROOT, "assets", "hostsim")
CXX = next((c for c in ("clang++", "g++", "c++") if shutil.which(c)), None)


class HostsimPortableTimeTests(unittest.TestCase):
    def test_shims_call_no_posix_only_time_functions(self):
        bad = re.compile(r"\b(localtime_r|gmtime_r|tm_gmtoff|timegm|fcntl|MSG_DONTWAIT)\b|::close\(|<sys/socket\.h>|<unistd\.h>")
        for name in sorted(os.listdir(HOSTSIM)):
            if name in ("simide_host.h", "simide_net.h") or not name.endswith((".h", ".cpp")):
                continue
            with open(os.path.join(HOSTSIM, name), encoding="utf-8") as f:
                hits = [i + 1 for i, line in enumerate(f) if bad.search(line)]
            self.assertEqual(hits, [], f"{name} lines {hits}: use the portable helpers in simide_host.h / simide_net.h")

    @unittest.skipIf(CXX is None or os.name == "nt", "needs a POSIX C++ compiler to compare with tm_gmtoff")
    def test_utc_offset_matches_posix_tm_gmtoff(self):
        src = (
            '#include "simide_host.h"\n#include <cstdio>\nint main(){ long bad=0;\n'
            "for (time_t t = 0; t < 4000000000LL; t += 7776013) { struct tm l; localtime_r(&t,&l);\n"
            "  if (simide_utc_offset(t) != l.tm_gmtoff) bad++; }\n"
            'std::printf("%ld", bad); return 0; }\n'
        )
        with tempfile.TemporaryDirectory() as d:
            cpp, exe = os.path.join(d, "t.cpp"), os.path.join(d, "t")
            with open(cpp, "w") as f:
                f.write(src)
            subprocess.run([CXX, "-std=gnu++17", "-I", HOSTSIM, cpp, "-o", exe], check=True, capture_output=True)
            for tz in ("UTC", "Asia/Jakarta", "America/New_York", "Australia/Adelaide"):
                out = subprocess.run([exe], capture_output=True, text=True, env=dict(os.environ, TZ=tz), check=True)
                self.assertEqual(out.stdout, "0", f"TZ={tz}: offset differs from tm_gmtoff")


if __name__ == "__main__":
    unittest.main()


class HostCompilerFallbackTests(unittest.TestCase):
    """FND-13: a toolchain that cannot build (clang++ + a mismatched MSVC library on Windows) must not hide g++."""

    def setUp(self):
        import sys

        sys.path.insert(0, ROOT)
        from bridge_parts import b30_host_firmware_twin as b30

        self.b30 = b30

    def test_windows_prefers_gpp(self):
        from unittest import mock

        with mock.patch.object(self.b30.sys, "platform", "win32"), mock.patch("shutil.which", side_effect=lambda n: "/x/" + n):
            self.assertEqual([os.path.basename(p) for p in self.b30.find_host_cxx_all()], ["g++", "clang++", "c++"])

    def test_next_compiler_is_tried_after_a_compile_error(self):
        from unittest import mock

        calls = []

        def fake(cxx, *a):
            calls.append(cxx)
            return {"ok": cxx == "g++", "reason": None if cxx == "g++" else "compile_error"}

        with (
            mock.patch.object(self.b30, "find_host_cxx_all", return_value=["clang++", "g++"]),
            mock.patch.object(self.b30, "_build_host_firmware_with", side_effect=fake),
        ):
            self.assertTrue(self.b30.build_host_firmware("void setup(){} void loop(){}")["ok"])
        self.assertEqual(calls, ["clang++", "g++"])
