# CRI-ERE

Application de gestion des activités et des visites du CRI-ERE. Le dépôt
regroupe le site public, un tableau de bord d'administration, une API et la
configuration de la base de données.

## Composants

| Dossier | Rôle | Technologies |
| --- | --- | --- |
| [`frontend/`](./frontend/) | Site public et réservation de visites | Preact, TypeScript, Vite |
| [`dashboard/`](./dashboard/) | Gestion des visites, visiteurs, guides, parcours et créneaux | React, TypeScript, Vite, Firebase |
| [`Backend_cri_ere/`](./Backend_cri_ere/) | API, accès aux données, notifications et services | FastAPI, SQLModel, Alembic |
| [`compose.yaml`](./compose.yaml) | Base MySQL et interface Adminer | Docker Compose |

Les README propres à chaque composant décrivent leur configuration :
[`frontend/README.md`](./frontend/README.md),
[`dashboard/README.md`](./dashboard/README.md) et
[`Backend_cri_ere/README.md`](./Backend_cri_ere/README.md).

## Prérequis

- Python 3.12 ou supérieur et [uv](https://docs.astral.sh/uv/)
- Node.js et npm
- Docker avec Docker Compose
- GNOME Terminal pour utiliser le script de lancement `start.sh`

## Configuration initiale

1. Créez le fichier d'environnement utilisé par Docker Compose :

   ```bash
   cp .env.example .env
   ```

   Modifiez au minimum les paramètres MySQL afin qu'ils ne contiennent pas les
   mots de passe d'exemple. Adminer est exposé par défaut au port `8080`; pour
   modifier ce port, définissez `ADMINER_PORT` dans ce fichier.

2. Créez la configuration locale du backend :

   ```bash
   cp Backend_cri_ere/.env.example Backend_cri_ere/.env
   ```

   Renseignez les identifiants de base de données (avec le même utilisateur,
   mot de passe, nom de base et port que dans le `.env` de la racine), ainsi
   que les paramètres Firebase Admin, Resend et du stockage S3-compatible.
   Consultez le [README du backend](./Backend_cri_ere/README.md) pour le détail.

3. Configurez les variables Firebase Web dans `dashboard/.env` pour
   l'authentification du tableau de bord, en vous aidant de
   `dashboard/.env.example`. Le site public peut utiliser
   `frontend/.env.example` pour son URL d'API facultative. Consultez les
   README du [dashboard](./dashboard/README.md) et du
   [frontend](./frontend/README.md).

Les fichiers `.env` et les clés de service sont locaux : ne les versionnez pas
et ne placez pas de clé secrète dans une variable `VITE_*`, car ces variables
sont intégrées au code envoyé au navigateur.

## Installation

À la racine du dépôt :

```bash
cd Backend_cri_ere
uv sync
cd ../frontend
npm install
cd ../dashboard
npm install
cd ..
```

## Démarrage en développement

1. Démarrez MySQL (et Adminer) :

   ```bash
   docker compose up -d
   ```

2. Appliquez les migrations avant le premier démarrage :

   ```bash
   cd Backend_cri_ere
   uv run alembic upgrade head
   cd ..
   ```

3. Lancez les trois applications dans des terminaux séparés :

   ```bash
   # Terminal 1
   cd Backend_cri_ere && uv run dev
   ```

   ```bash
   # Terminal 2
   cd frontend && npm run dev
   ```

   ```bash
   # Terminal 3
   cd dashboard && npm run dev
   ```

   Sur Linux avec GNOME Terminal, `./start.sh` ouvre automatiquement les trois
   terminaux. Il suppose que les dépendances ont déjà été installées.

| Service | Adresse locale |
| --- | --- |
| Site public | http://localhost:5173 |
| Tableau de bord | http://localhost:5174 |
| Documentation interactive de l'API | http://localhost:8000/docs |
| Adminer | http://localhost:8080 |

Les deux applications Vite transmettent les requêtes `/api` au backend local.
Pour accéder au site depuis un téléphone, connectez-le au même réseau Wi-Fi,
utilisez l'adresse IP locale de l'ordinateur avec le port `5173` ou `5174`, et
autorisez ces ports dans le pare-feu si nécessaire. L'API écoute sur le réseau
local au port `8000`.

## Vérifications

```bash
cd Backend_cri_ere && uv run pytest
cd ../frontend && npm run build
cd ../dashboard && npm run build
```

Le tableau de bord dispose aussi d'une vérification ESLint :

```bash
cd dashboard && npm run lint
```
