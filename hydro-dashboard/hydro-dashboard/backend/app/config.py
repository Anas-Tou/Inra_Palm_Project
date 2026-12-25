import os
import secrets

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://hydro:hydro@localhost:5432/hydro"
)
# In production SECRET_KEY must be set. Without it a random key is used and
# every restart logs all users out.
SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_urlsafe(48)
TOKEN_MINUTES = int(os.environ.get("TOKEN_MINUTES", "480"))
MAX_UPLOAD_BYTES = int(os.environ.get("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))
