# API CRI-ERE

API REST du projet, construite avec FastAPI et SQLModel. Elle fournit les
services utilisés par le site public et le tableau de bord, stocke les données
dans MySQL et gère notamment les réservations, les visiteurs et les rappels.

## Prérequis

- Python 3.12 ou supérieur
- [uv](https://docs.astral.sh/uv/)
- Une instance MySQL, par exemple celle lancée avec le Docker Compose à la
  racine du dépôt
- Les identifiants de service Firebase Admin, Resend et du stockage S3-
  compatible utilisés par l'application

## Configuration

Depuis la racine du dépôt, créez la configuration locale du backend :

```bash
cp Backend_cri_ere/.env.example Backend_cri_ere/.env
```

Le fichier `.env` est chargé depuis ce dossier. Configurez-y :

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` et `DB_NAME` pour MySQL.
  Quand MySQL est lancé par Compose et que l'API tourne sur l'hôte, `DB_HOST`
  est généralement `localhost` et `DB_PORT` doit correspondre au port publié
  par Compose.
- `BACKEND_CORS_ORIGINS`, une liste JSON exacte des origines autorisées pour
  les interfaces Web. Ajoutez-y les domaines de production; aucune plage
  d'adresses locales n'est autorisée implicitement.
- `GOOGLE_APPLICATION_CREDENTIALS`, le chemin vers le fichier JSON de
  credentials Firebase Admin.
- `RESEND_API_KEY`, pour l'envoi des courriels.
- `FRONTEND_BASE_URL`, l'adresse publique du site utilisée dans les liens de
  gestion envoyés par courriel. Cette variable est obligatoire : définissez-la
  sur le domaine accessible par les visiteurs, par exemple
  `https://visites.example.org`.
- `STORAGE_BUCKET_NAME`, `STORAGE_BUCKET_URL`, `STORAGE_ACCESS_KEY_ID`,
  `STORAGE_ACCESS_KEY` et `STORAGE_REGION`, pour le stockage des photos.

Les paramètres présents dans `Backend_cri_ere/.env` doivent correspondre à
ceux du `.env` racine, utilisé par Docker Compose pour créer la base. Ne
versionnez ni ces fichiers ni les credentials Firebase ou les clés de stockage.

## Installation et lancement

Depuis ce dossier :

```bash
uv sync
uv run alembic upgrade head
uv run dev
```

L'API écoute sur le port `8000`, y compris sur le réseau local. La documentation
interactive est disponible à http://localhost:8000/docs et le contrôle de santé
à http://localhost:8000/health.

Pour lancer la base depuis la racine du dépôt :

```bash
docker compose up -d db-cri-ere
```

Après chaque mise à jour des migrations, appliquez-les avec :

```bash
uv run alembic upgrade head
```

Pour générer une migration après un changement de modèle :

```bash
uv run alembic revision --autogenerate -m "description du changement"
```

Examinez la migration générée avant de l'appliquer.

## Fonctionnalités opérationnelles

- Les réservations peuvent être gérées par un lien sécurisé envoyé par
  courriel. Le jeton est utilisé comme Bearer et seule son empreinte est
  conservée en base.
- Les photos de visiteurs sont déposées dans le stockage S3-compatible
  configuré. Le bucket doit permettre la lecture des photos par le site.
- Le planificateur s'exécute au démarrage puis envoie chaque jour à 9 h 40,
  heure de Douala, les rappels prévus pour trois jours avant la visite et le
  jour même. Les envois sont suivis en base pour éviter les doublons.
- Une autre tâche s'exécute au démarrage puis toutes les cinq minutes pour
  marquer comme non effectuées les visites en attente dont la date ou le
  créneau est passé.

## Tests

Depuis ce dossier :

```bash
uv run pytest
```
