# HireTrack: Job Portal & Applicant Tracking System

**Live demo:** [Open HireTrack](https://job-portal-barsha.onrender.com)

The live version runs on Render with a Neon PostgreSQL database. The first load can take about a minute. Click **Sign up** to try it. The demo password below works only for local setup.

A full-stack web application where recruiters post jobs and manage applicants, job seekers
search and apply with a PDF resume, and administrators oversee the platform.

**Stack:** React 19, Vite, plain CSS · Django 5.2, Django REST Framework · JWT · SQLite
(PostgreSQL-ready). No paid services or API keys.

## Features

| Role | Capabilities |
|------|--------------|
| Visitor | Search and filter open jobs, view job details, register |
| Job seeker | Apply with a PDF resume and cover letter, track status history, withdraw |
| Recruiter | Create, edit, close and delete own jobs, review applicants, download resumes, update status |
| Admin | Disable or delete users, manage every job and application |

**Security:** hashed passwords (PBKDF2) with strength validation, short-lived access tokens,
rotating and blacklisted refresh tokens, login/registration rate limiting, role and
object-level permissions, and private resume files (type, signature and size checked,
random file names, downloadable only by authorised users).

## Requirements

- Python 3.11, 3.12 or 3.13
- Node.js 20 or newer
- Internet access for the first install of dependencies

## Setup on Windows (Command Prompt)

Extract the ZIP, then open Command Prompt **inside the `job-portal` folder**.

### 1. Backend (first time)

```bat
cd backend
python -m venv venv
venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
python manage.py makemigrations accounts jobs
python manage.py migrate
python manage.py seed_data
python manage.py runserver
```

The API runs at `http://127.0.0.1:8000/api/`. Keep this window open.

> `makemigrations` generates the database schema files on the first run. Commit them to
> Git afterwards, as in any Django project.

### 2. Frontend (second Command Prompt, inside `job-portal`)

```bat
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173**.

### Running again later

```bat
:: Window 1
cd backend
venv\Scripts\activate.bat
python manage.py runserver

:: Window 2
cd frontend
npm run dev
```

On macOS or Linux, use `python3`, `source venv/bin/activate` and `cp`.

## Demo accounts

Created by `seed_data`. Password for all: `Demo@12345`

| Role | Email |
|------|-------|
| Admin | admin@example.com |
| Recruiter | recruiter@example.com |
| Recruiter | recruiter2@example.com |
| Job seeker | seeker@example.com |
| Job seeker | seeker2@example.com |

The React admin dashboard is at `#/dashboard`. Django's built-in admin is also available at
`http://127.0.0.1:8000/django-admin/`. Create your own admin with
`python manage.py createsuperuser`.

## Tests

Run the backend tests after `makemigrations`:

```bat
cd backend
venv\Scripts\activate.bat
python manage.py test
```

Frontend unit tests (validation, formatting, error parsing) and production build:

```bat
cd frontend
npm test
npm run build
```

## Project structure

```
job-portal/
├── backend/
│   ├── config/          # settings, root URLs, pagination
│   ├── accounts/        # user model, auth, admin user management, seed command, tests
│   ├── jobs/            # jobs, applications, filters, permissions, tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/         # fetch client with token refresh, error parsing
│   │   ├── components/  # reusable UI, tables, search
│   │   ├── context/     # authentication state
│   │   ├── hooks/       # data fetching and hash routing
│   │   ├── pages/
│   │   └── utils/       # validation and formatting
│   └── tests/
└── README.md
```

## REST API

All paths start with `/api`. Send `Authorization: Bearer <access token>` when signed in.

| Method | Path | Access |
|--------|------|--------|
| POST | `/auth/register/`, `/auth/login/`, `/auth/refresh/`, `/auth/logout/` | Public |
| GET, PATCH | `/auth/me/` | Signed in |
| GET | `/jobs/`, `/jobs/{id}/` | Public (open jobs) |
| POST | `/jobs/` | Recruiter |
| PATCH, DELETE | `/jobs/{id}/` | Owner or admin |
| GET | `/jobs/mine/` | Recruiter |
| POST | `/jobs/{id}/apply/` (multipart: `resume`, `cover_letter`) | Seeker |
| GET | `/applications/`, `/applications/{id}/` | Scoped to role |
| PATCH | `/applications/{id}/status/` | Job owner or admin |
| POST | `/applications/{id}/withdraw/` | Applicant |
| GET | `/applications/{id}/resume/` | Applicant, job owner or admin |
| DELETE | `/applications/{id}/` | Admin |
| GET | `/dashboard/stats/` | Signed in |
| GET, PATCH, DELETE | `/admin/users/`, `/admin/users/{id}/` | Admin |

Job filters: `search`, `location`, `job_type`, `work_mode`, `experience_level`,
`min_salary`, `ordering` (`newest`, `oldest`, `salary_high`, `salary_low`), `page`.

## Using PostgreSQL

1. Create an empty database.
2. Uncomment `psycopg[binary]` in `requirements.txt` and run `pip install -r requirements.txt`.
3. In `backend\.env`, set `DB_ENGINE=postgres` and the `POSTGRES_*` values.
4. Run `python manage.py migrate` and `python manage.py seed_data`.

## Design decisions and limits

- Salaries are annual amounts in INR, displayed in lakhs.
- One application per job per seeker; withdrawing is final.
- Tokens are kept in `localStorage` for simplicity. For production, prefer httpOnly cookies.
- A production deployment also needs `DJANGO_DEBUG=False`, a new secret key, HTTPS, a WSGI
  server, static file hosting, a shared cache for rate limiting and durable file storage.
- Not included: email notifications, password reset, resume parsing.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `DJANGO_SECRET_KEY is not set` | Run `copy .env.example .env` inside `backend` |
| `no such table` | Run `python manage.py makemigrations accounts jobs`, then `migrate` |
| "Cannot reach the server" or proxy error | Start the backend on port 8000 |
| `python` not found | Try `py` instead of `python` when creating the venv |
| PowerShell blocks activation | Use Command Prompt (`cmd`) |
