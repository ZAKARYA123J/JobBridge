# JobBridge

JobBridge is a full-stack job and training platform for the Moroccan market. Recruiters publish
job offers and training programs, candidates search and filter them, save favourites, apply with a
CV and track each application from a personal dashboard.

## Stack

| Layer | Tech |
| --- | --- |
| Backend | Laravel 13, Sanctum (Bearer tokens), API Resources, Policies |
| Database | Turso (remote libSQL) by default, SQLite/MySQL supported |
| Frontend | React 19 + Vite, Zustand (client state), TanStack Query (server cache) |
| Styling | Tailwind CSS v4, lucide-react icons, react-hot-toast |

## Features

- Token-based authentication: register, login, logout, `GET /api/me`
- Two sign-up flows: candidate accounts, and recruiter accounts that create an owned organization
- Public job board with keyword search, city/sector/contract/work-mode/experience/skill/salary
  filters, sorting and pagination
- Job and training offers (training offers carry provider, format, level, duration, price,
  certificate, dates and enrollment URL)
- Offer detail pages with apply modal (CV + cover letter) and save-for-later
- Candidate dashboard: stats, application pipeline, recent applications, saved offers
- Candidate applications page: status tracking, CV download, withdraw
- Recruiter dashboard: published/draft offers, applications and pending-review stats
- Recruiter offer management: create, edit, publish, close, delete, view applicants
- Recruiter applications page: filter by offer/status, update status, download CV, email candidate
- Companies directory with search and per-company offers
- Role-aware navigation and route protection (`CANDIDATE`, `RECRUITER`, `ADMIN`)

## Project layout

```
backend/                    Laravel API
  app/Http/Controllers/Api/ API controllers
  app/Http/Resources/       JSON resources
  app/Models/               Domain models and relationships
  app/Policies/             Offer / Application / Organization authorization
  database/seeders/         Moroccan cities, sectors, skills, demo data
  routes/api.php            All API routes
frontEnd/                   React SPA
  src/components/           Layout, UI primitives, offers, auth, dashboard widgets
  src/hooks/                TanStack Query hooks (offers, applications, catalog, dashboard)
  src/stores/               Zustand stores (auth, filters, UI)
  src/pages/                Route pages
  src/lib/                  Axios client, query client, formatting helpers
```

## Getting started

### 1. Backend

```bash
cd backend
composer install
cp .env.example .env        # then configure the database
php artisan key:generate
php artisan migrate --seed
php artisan serve           # http://127.0.0.1:8000
```

The checked-in `.env` uses a local Turso dev server. Start it in its own terminal:

```bash
~/.turso/turso dev --db-file database/local.db
```

Then, in another terminal, run `php artisan migrate --seed`.

To use a hosted Turso database instead, set `DB_URL` and `DB_ACCESS_TOKEN` in `.env`. For a plain
local SQLite database set:

```dotenv
DB_CONNECTION=sqlite
# DB_DATABASE=/absolute/path/to/database.sqlite
```

Optional environment variables:

```dotenv
FRONTEND_URL=http://localhost:5173
TURSO_CONNECT_TIMEOUT=10
TURSO_REQUEST_TIMEOUT=30
```

CV uploads are stored privately on the `local` disk and streamed via `GET /api/applications/{id}/cv`. Public assets (such as organization logos and avatars) use the `public` disk — run `php artisan storage:link` to expose `/storage`.

### 2. Frontend

```bash
cd frontEnd
npm install
npm run dev                 # http://127.0.0.1:5173
```

By default the SPA calls `/api`, which Vite proxies to `http://127.0.0.1:8000`. To point at a
different API host:

```bash
VITE_API_URL=https://api.example.com/api npm run dev
```

### Demo accounts

Seeded accounts all use the password `password`:

| Role | Email |
| --- | --- |
| Admin | `admin@jobbridge.ma` |
| Recruiter | `recruteur1@jobbridge.ma` … `recruteur4@jobbridge.ma` |
| Candidate | `youssef.benali@example.ma` (and other seeded candidates) |

The login page also has one-click demo account buttons.

## API overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/register` | — | Register candidate or recruiter |
| POST | `/api/login` | — | Get a Bearer token |
| POST | `/api/logout` | ✅ | Revoke current token |
| GET | `/api/me` | ✅ | Current user |
| GET | `/api/catalog` | — | Cities, sectors, skills, organizations, enum options |
| GET | `/api/organizations` | — | List/search companies |
| GET | `/api/organizations/{id}` | — | Company detail |
| POST/PUT | `/api/organizations[/{id}]` | ✅ | Create/update organization |
| GET | `/api/offers` | optional | Search/filter offers (drafts visible to owners) |
| GET | `/api/offers/{id}` | optional | Offer detail |
| POST | `/api/offers` | recruiter | Create offer |
| PUT/DELETE | `/api/offers/{id}` | owner | Update/delete offer |
| POST | `/api/offers/{id}/status` | owner | Change offer status |
| GET | `/api/saved-offers` | ✅ | Saved offers |
| POST/DELETE | `/api/saved-offers/{offer}` | ✅ | Save/unsave offer |
| GET | `/api/applications` | ✅ | Applications (own for candidates, org for recruiters) |
| POST | `/api/applications/{offer}` | candidate | Apply with `cv` file + cover letter |
| GET/PUT/DELETE | `/api/applications/{id}` | ✅ | View/update/withdraw application |
| GET | `/api/applications/{id}/cv` | ✅ | Download CV (owner/recruiter) |
| GET | `/api/dashboard` | ✅ | Role-aware dashboard stats |

## Checks

```bash
# Backend
cd backend
php artisan test
vendor/bin/pint --dirty --format agent

# Frontend
cd frontEnd
npm run lint
npm run build
```
