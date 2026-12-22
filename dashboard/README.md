# Tableau de bord CRI-ERE

Interface d'administration permettant de gérer les visites, messages, visiteurs,
créneaux, guides et parcours. Le tableau de bord utilise React, TypeScript,
Material UI et Firebase Authentication.

## Prérequis

- Node.js et npm
- L'API CRI-ERE en cours d'exécution
- Un projet Firebase configuré pour l'authentification des administrateurs

## Configuration Firebase

Créez un fichier local `dashboard/.env` à partir de la configuration de
l'application Web Firebase. Il doit définir les variables suivantes :

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Ces paramètres Web sont accessibles au navigateur. Les clés privées Firebase
Admin ne doivent pas être placées ici : elles appartiennent à la configuration
du backend. Vérifiez également que les comptes administrateurs autorisés
existent dans le projet Firebase configuré.

## Installation et lancement

Depuis ce dossier :

```bash
npm install
npm run dev
```

Le tableau de bord est disponible sur http://localhost:5174. Pour y accéder
depuis un téléphone ou un autre appareil du même réseau local, utilisez
l'adresse IP de l'ordinateur avec le port `5174`.

Le client API utilise `/api` par défaut. En développement, Vite transmet les
requêtes à `http://127.0.0.1:8000` selon
[`vite.config.ts`](./vite.config.ts). La connexion Firebase sert à authentifier
l'administrateur; les requêtes à l'API incluent son jeton Firebase.

Pour une API hébergée ailleurs, définissez `VITE_API_URL` dans `dashboard/.env`,
par exemple :

```dotenv
VITE_API_URL=https://api.example.org/api
```

Les variables `VITE_*` sont intégrées au bundle navigateur et ne doivent
contenir aucun secret.

## Commandes

```bash
npm run dev       # serveur de développement
npm run build     # vérification TypeScript et build de production
npm run lint      # vérification ESLint
npm run preview   # prévisualisation du build
```

Les fichiers du build de production se trouvent dans `dist/`.
