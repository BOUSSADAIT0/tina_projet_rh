# RH – Suivi des dossiers

Application web client-serveur pour le suivi des dossiers RH (autorisation de travail, visas, titres de séjour).

Stack identique au projet A3S Web Facture : **React + Vite + Tailwind** (frontend) et **Express + MongoDB** (backend).

## Prérequis

- Node.js 20+
- MongoDB (local ou distant)

## Installation

```bash
npm install
npm run install:all
```

## Développement

```bash
npm run dev
```

- Frontend : http://localhost:5174
- API : http://localhost:3002
- Health check : http://localhost:3002/api/health

## Production locale

```bash
npm run build
cd backend
set SERVE_CLIENT=1
set NODE_ENV=production
npm start
```

## Variables d'environnement (backend)

| Variable | Défaut |
|----------|--------|
| `MONGODB_URI` | `mongodb://localhost:27017` |
| `MONGODB_DB` | `rh_suivi` |
| `PORT` | `3002` |
| `SERVE_CLIENT` | `1` pour servir le build React |

## Import des données Java (legacy)

Si vous avez des données de l'ancienne app JavaFX (`data/employees.csv`, `data/dossiers/`) :

```bash
npm run import:legacy
```

## Fonctionnalités

- Gestion des profils employés (CRUD, recherche)
- Workflow en 11 étapes avec validation séquentielle
- Documents par étape (upload, consultation)
- Commentaires par étape
- Génération de mails de relance (.eml)
- Liens automatiques France Travail / ANEF

## Structure

```
frontend/     React SPA
backend/      API Express + MongoDB + fichiers data/dossiers/
rh-ui/        Ancienne app JavaFX (archivée)
rh-java/      Template Java (non utilisé)
```
