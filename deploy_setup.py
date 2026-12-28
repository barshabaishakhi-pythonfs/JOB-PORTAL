"""Run once from the job-portal folder: python deploy_setup.py (safe to run again)."""
from pathlib import Path


def edit(path, marker, changes=(), append=""):
    file = Path(path)
    text = file.read_text(encoding="utf-8")
    if marker in text:
        print("Already updated:", path)
        return
    for old, new in changes:
        if old not in text:
            raise SystemExit(f"Could not update {path}. Missing line: {old}")
        text = text.replace(old, new, 1)
    file.write_text(text + append, encoding="utf-8")
    print("Updated:", path)


edit(
    "backend/config/settings.py",
    "whitenoise",
    [('"django.middleware.security.SecurityMiddleware",',
      '"django.middleware.security.SecurityMiddleware",\n    "whitenoise.middleware.WhiteNoiseMiddleware",')],
    '''
# Live hosting: Django also serves the built React app.
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    WHITENOISE_ROOT = FRONTEND_DIST
    WHITENOISE_INDEX_FILE = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
RENDER_HOST = os.getenv("RENDER_EXTERNAL_HOSTNAME")
if RENDER_HOST:
    ALLOWED_HOSTS.append(RENDER_HOST)
    CSRF_TRUSTED_ORIGINS = [f"https://{RENDER_HOST}"]
''',
)
edit(
    "backend/requirements.txt",
    "gunicorn",
    append="\nwhitenoise>=6,<7\ngunicorn>=23\npsycopg[binary]>=3.2,<4\n",
)
# A public site must not use the demo password that is written in the README.
edit(
    "backend/accounts/management/commands/seed_data.py",
    "SEED_PASSWORD",
    [('from django.conf import settings', 'import os\n\nfrom django.conf import settings'),
     ('PASSWORD = "Demo@12345"', 'PASSWORD = os.getenv("SEED_PASSWORD", "Demo@12345")'),
     ('if not settings.DEBUG and not options["force"]:',
      'if not settings.DEBUG and not os.getenv("SEED_PASSWORD"):'),
     ('"Refusing to create demo passwords with DEBUG off. Use --force."',
      '"Set SEED_PASSWORD before loading demo data on a live site."'),
     ('        self.stdout.write(f"Password for all demo accounts: {PASSWORD}")\n', '')],
)
edit(".gitignore", "myenv/", append="\nmyenv/\n")
