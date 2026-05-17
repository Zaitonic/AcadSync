import sys
import os
from pathlib import Path

# Add backend directory to sys.path so we can import app
backend_path = Path(__file__).resolve().parent.parent / "backend"
sys.path.append(str(backend_path))

# Also add the app folder itself
sys.path.append(str(backend_path / "app"))

from app.main import app
