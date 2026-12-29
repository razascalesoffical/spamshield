import importlib.util
import os
import sys

BACKEND = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
sys.path.insert(0, BACKEND)
os.chdir(BACKEND)

spec = importlib.util.spec_from_file_location("backend_app", os.path.join(BACKEND, "app.py"))
module = importlib.util.module_from_spec(spec)
sys.modules["backend_app"] = module
spec.loader.exec_module(module)

app = module.app