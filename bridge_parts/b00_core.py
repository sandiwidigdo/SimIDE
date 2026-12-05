# SimIDE bridge part (P144 MOD-7): security-core constants shared by every part (project root, bridge file).
# Real module: other parts use these as b00.<name>.
import os

SIMIDE_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # SimIDE folder (parent of bridge_parts/)
SIMIDE_BRIDGE_FILE = os.path.join(SIMIDE_BASE_DIR, "simide_bridge.py")  # what the parts used as __file__ before MOD-7
