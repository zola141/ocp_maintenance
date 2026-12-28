# OCP Smart Maintenance

Plateforme complète de gestion industrielle de maintenance.

## Démarrage rapide

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- API / Swagger: http://localhost:8000/docs
- PostgreSQL: localhost:5432

## Déploiement Vercel

Le projet déploie le frontend Vite et l'API FastAPI comme services, avec `/api/*` routé vers l'API. Configurez les variables d'environnement suivantes dans Vercel avant le déploiement:

- `DATABASE_URL`: URL d'une base PostgreSQL persistante. Les URL `postgres://` et `postgresql://` sont automatiquement adaptées au pilote psycopg installé.
- `SECRET_KEY`: clé aléatoire d'au moins 32 caractères. Générez-en une avec `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- `BLOB_READ_WRITE_TOKEN`: jeton d'un store Vercel Blob **privé**. Les documents importés sont stockés et téléchargés depuis ce store; en local, ils restent dans `backend/uploads`.

L'API refuse de démarrer sur Vercel si l'une de ces valeurs manque ou si la base de données est SQLite. Les fichiers déjà enregistrés dans le stockage local doivent être transférés séparément vers Blob.

### Compte administrateur de démonstration

À chaque démarrage, l'application définit le mot de passe de `admin@ocp.demo` sur `Admin123!`. Les autres comptes et les données existantes ne sont pas supprimés. Ce comportement est uniquement destiné aux déploiements de test: toute personne connaissant ces identifiants peut accéder au compte administrateur. Ne l'utilisez pas pour un site en production.

Pour lancer les tests frontend, exécutez `npm test` depuis `frontend`.

## Mode local sans Docker

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Dans un autre terminal:

```bash
cd frontend
npm install
npm run dev
npm run build
```

## Comptes de démonstration

- Administrateur: `admin@ocp.demo` / `Admin123!`
- Technicien: `tech@ocp.demo` / `Tech1234!`

Les deux comptes et les équipements démarrés sont des données **DEMO**.

## Principaux endpoints

- `POST /api/auth/login`
- `GET|POST /api/machines`
- `GET|POST /api/reports`
- `GET|POST /api/warehouse/parts`
- `POST /api/warehouse/movements`
- `GET|POST /api/interventions`
- `GET|POST /api/plans`
- `GET /api/dashboard`
- `POST /api/ai/import-sensors`
- `POST /api/ai/train-demo`
- `GET /api/ai/demo-history`
- `POST /api/ai/predict?machine_id=<id>`
- `GET|POST /api/documents`

Les sorties de stock sont atomiquement refusées si elles rendraient le stock négatif.

Les rapports journaliers comprennent les informations de site et de machine, les heures de fonctionnement, la production, les arrêts, la maintenance, les paramètres techniques, la sécurité, les consommations, les recommandations et les signatures. Les taux de disponibilité et de réalisation de l’objectif sont calculés par l’API; les rapports historiques sans détails restent consultables.

La maintenance prédictive utilise par défaut le fichier [historique_capteurs_demo.csv](backend/data/historique_capteurs_demo.csv), un historique synthétique de 500 lignes. Il est téléchargeable via `GET /api/ai/demo-history` et sert à entraîner le modèle avec `POST /api/ai/train-demo`. Les valeurs de capteurs peuvent ensuite être saisies manuellement (`POST /api/ai/predict`). Les modèles et prédictions issus de ces données sont marqués **DEMO** et ne doivent pas guider une décision industrielle ou de sécurité.
