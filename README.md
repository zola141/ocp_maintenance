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
