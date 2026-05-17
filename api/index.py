import sys
from pathlib import Path

# Dynamically add the 'api' folder to sys.path so nested app imports work on Vercel
api_dir = Path(__file__).resolve().parent
sys.path.append(str(api_dir))

from app.main import app
