"""P145 (BUG-BASED): b70 called launch_dashboard_terminal_window(base_d, ...) with base_d never defined."""

import pathlib
import ast
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class DashboardTerminalArgTest(unittest.TestCase):
    def test_b70_has_no_base_d_reference(self):
        path = os.path.join(ROOT, "bridge_parts", "b70_flask_shim_and_dashboard_hook.py")
        tree = ast.parse(pathlib.Path(path).read_text(encoding="utf-8"))
        names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
        self.assertNotIn("base_d", names)


if __name__ == "__main__":
    unittest.main()
