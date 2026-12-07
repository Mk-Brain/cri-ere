## Variables d'environnement

Le fichier `.env` est lu par deux composants differents :

- FastAPI lit `PROJECT_NAME`, `BACKEND_CORS_ORIGINS` et les variables `DB_*`
  necessaires a sa connexion SQLAlchemy.
- Docker Compose lit aussi `DB_ROOT_PASSWORD` et `PMA_PORT`. Ces variables ne
  sont pas utilisees par le code FastAPI.

Le fichier `.env` reste local et n'est pas versionne. Utiliser `.env.example`
comme modele pour creer un fichier `.env` sur une nouvelle machine.

Quand l'application est lancee depuis la machine hote, `DB_HOST=localhost` et
`DB_PORT` doit correspondre au port expose par Compose. Si le backend est ajoute
dans Compose plus tard, il devra utiliser `DB_HOST=db` et le port interne
`DB_PORT=3306`.

## Base de donnees

La base MySQL est lancee dans Docker. Le fichier `.env` contient les parametres
utilises par l'application et par Compose.

```bash
docker compose up -d db
```

Cette commande cree uniquement la base MySQL vide et conserve ses donnees dans
le volume `mysql_data`. Les tables sont gerees exclusivement par Alembic.

Pour creer la premiere migration apres modification des modeles :

```bash
uv run alembic revision --autogenerate -m "initial schema"
uv run alembic upgrade head
```

Pour appliquer les migrations suivantes :

```bash
uv run alembic upgrade head
```

## Espace visiteur

Chaque réservation crée un lien de gestion aléatoire envoyé par e-mail. Sa
valeur n'est enregistrée en base que sous forme de hachage; les opérations de
consultation, modification et annulation utilisent ce lien comme jeton Bearer.
Configurer `FRONTEND_BASE_URL` avec l'adresse publique du site pour que les
liens de confirmation redirigent vers le bon domaine. Appliquer les migrations
Alembic avant de créer de nouvelles réservations.

Les photos de profil sont limitées à 5 Mo et sont déposées dans le bucket
S3-compatible défini par `STORAGE_BUCKET_NAME`, `STORAGE_BUCKET_URL`,
`STORAGE_ACCESS_KEY_ID`, `STORAGE_ACCESS_KEY` et `STORAGE_REGION`. Le bucket
doit autoriser la lecture publique des objets pour que l'URL de photo soit
affichable sur le site; la clé d'accès du backend doit être limitée aux droits
nécessaires pour déposer ces objets.

## Rappels de visite

APScheduler vérifie les visites au démarrage puis tous les jours à 9 h 40
(heure de Douala). Il envoie un rappel aux visites encore en attente trois
jours avant leur date et le jour même. Les envois sont suivis dans la table
`rappels_visite` afin d'éviter les doublons ; les erreurs d'envoi sont
journalisées. Appliquer les migrations Alembic avant de lancer le backend.

Une autre tâche APScheduler s'exécute au démarrage puis toutes les cinq minutes.
Elle passe les visites toujours en attente à `NON_EFFECTUEE` lorsque la date
est passée ou lorsque l'heure de fin du créneau est atteinte.
