# RH – Suivi des dossiers

Application web client-serveur pour le suivi des dossiers RH (autorisation de travail, visas, titres de séjour).

Stack : **React + Vite + Tailwind** (frontend), **Express + PostgreSQL** (backend), **MinIO** (stockage documents, optionnel).

## Prérequis

- Node.js 20+
- PostgreSQL OLTP (`rh_oltp`) — via Docker (`npm run data:up`) ou instance locale port 5433

## Installation

```bash
npm install
npm run install:all
```

Copier `backend/.env.example` → `backend/.env` et définir au minimum `JWT_SECRET`.

Créer l'utilisateur admin initial :

```bash
npm --prefix backend run seed:admin
```

Compte par défaut : `admin@a3s.local` / `admin123` (modifiable via `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

## Développement (sans Docker pour l'app)

```bash
# Terminal 1 — PostgreSQL + MinIO (si pas déjà lancé)
npm run data:up

# Terminal 2 — app en mode dev (hot reload)
npm run dev
```

- Frontend dev : http://localhost:5174
- API : http://localhost:3002

## Docker — tout en une commande (recommandé prod / démo)

Lance **PostgreSQL, MinIO, l'application (UI + API), Airflow** :

```bash
cp docker.env.example docker.env   # une fois — y mettre OPENAI_API_KEY, etc.
npm run docker:up                  # utilise docker.env automatiquement
```

| Service | URL | Identifiants |
|---------|-----|--------------|
| **Application RH** | http://localhost:3002 | admin@a3s.local / admin123 |
| MinIO console | http://localhost:9101 | rh_minio_dev / rh_minio_dev_secret |
| Airflow | http://localhost:8080 | admin / admin |
| PostgreSQL | localhost:5433 | rh_dwh / rh_dwh_dev |

Commandes utiles :

```bash
npm run docker:logs    # logs de l'app
npm run docker:down    # tout arrêter
docker compose --env-file docker.env --profile bi up -d   # + Metabase sur :3000
```

Import UNC depuis Docker : monter le partage dans `docker-compose.yml` (section `app.volumes`) et définir `UNC_DOSSIERS_ROOT=/unc/dossiers` dans `docker.env`.

## Développement (classique)
- Health check : http://localhost:3002/api/health
- Connexion obligatoire (JWT) — rôles `RH_ADMIN`, `MANAGER`, `READONLY`

## Production locale

```bash
npm run build
cd backend
set SERVE_CLIENT=1
set NODE_ENV=production
npm start
```

## Variables d'environnement (backend)

| Variable | Défaut | Description |
|----------|--------|-------------|
| `OLTP_HOST` | `localhost` | Hôte PostgreSQL |
| `OLTP_PORT` | `5433` | Port PostgreSQL |
| `OLTP_USER` / `OLTP_PASSWORD` / `OLTP_DB` | `rh_dwh` / `rh_dwh_dev` / `rh_oltp` | Connexion OLTP |
| `PORT` | `3002` | Port API |
| `JWT_SECRET` | — | Secret JWT (obligatoire en prod) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@a3s.local` / `admin123` | Seed admin |
| `STORAGE_BACKEND` | `local` | `local` ou `minio` |
| `MINIO_*` | voir `.env.example` | Config MinIO |
| `UNC_DOSSIERS_ROOT` | — | Racine partage UNC pour import |
| `EXPORT_API_KEY` | — | Clé `GET /api/export/employees` |
| `DWH_DATABASE_URL` | — | KPI dashboard DWH |
| `DWH_INCLUDE_DEMO` | — | `true` pour afficher paie/turnover démo |
| `SERVE_CLIENT` | — | `1` pour servir le build React |

## Authentification et rôles

| Action | RH_ADMIN | MANAGER | READONLY |
|--------|----------|---------|----------|
| Lecture | oui | oui | oui |
| CRUD / upload | oui | oui | non |
| Suppression employé / fichier | oui | non | non |
| Import UNC / pipeline intelligent | oui | non | non |

Routes publiques : `/api/health`, `/api/auth/login`.

## Tests

```bash
npm --prefix backend run test:integration
npm --prefix backend run test:import
```

## Import intelligent (upload dossier + OCR + ChatGPT)

Pipeline : **upload manuel d'un dossier employé** → stockage MinIO → OCR → enrichissement OpenAI → **relecture RH obligatoire** avant écriture.

Depuis l'UI admin **Import intelligent** (`/admin/import`) :

1. Choisir un employé existant (optionnel) ou laisser « Détecter depuis le dossier »
2. Cliquer **Choisir un dossier** (Chrome/Edge — `webkitdirectory`)
3. Structure attendue : sous-dossiers `CONTRAT`, `CV`, `VISITE MEDICALE`, etc.
4. **Dry-run** ou **Import réel**

Fonctionne en dev local et en Docker.

**RGPD** : les textes OCR sont transmis à l'API OpenAI si `OPENAI_API_KEY` est configuré. Désactiver avec `IMPORT_LLM_ENABLED=false` (OCR seul, relecture manuelle).

### Import UNC (CLI uniquement, legacy)

Pour un scan automatique du partage réseau A3S, utiliser la ligne de commande (pas l'UI) :

```bash
# backend/.env : UNC_DOSSIERS_ROOT, OPENAI_API_KEY, IMPORT_LLM_ENABLED=true
npm --prefix backend run import:pipeline -- --dry-run --limit=5
npm --prefix backend run import:pipeline -- --limit=50
IMPORT_DRY_RUN=true npm --prefix backend run import:unc
```
## Plateforme Data (Data Lake + Data Warehouse)

```bash
npm run data:up          # PostgreSQL + MinIO + Airflow
npm run data:export      # Snapshot → data/lake/bronze/ (optionnel)
```

- DWH PostgreSQL : `localhost:5433`
- MinIO console : http://localhost:9101
- Airflow : http://localhost:8080 (admin / admin)
- Documentation : [`data/README.md`](data/README.md)

```bash
# dbt — marts OLTP réels uniquement (recommandé)
cd data/dbt && dbt run --select tag:oltp --profiles-dir .
```

## Fonctionnalités

- Authentification JWT avec rôles
- Gestion des profils employés (CRUD, département, dates, statut dossier)
- Workflow en 11 étapes avec validation séquentielle
- Documents par étape et titulaire (multi-fichiers, MinIO)
- Dossier RH A3S par catégorie (sync conformité titulaire)
- Import intelligent par upload dossier + OCR + OpenAI avec relecture admin
- Commentaires, relances (.eml), liens France Travail / ANEF
- Dashboard KPI (OLTP + DWH honnête)

## Structure

```
frontend/     React SPA + auth
backend/      API Express + PostgreSQL + stockage MinIO/local
data/         Data Lake + DWH + dbt + Airflow + MinIO (Docker)
```
