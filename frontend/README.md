# Site public CRI-ERE

Interface destinée aux visiteurs : consultation des informations du centre,
demande de réservation et gestion d'une visite à partir du lien reçu par
courriel. Le frontend est développé avec Preact, TypeScript et Vite.

## Prérequis

- Node.js et npm
- L'API CRI-ERE en cours d'exécution pour les réservations et les données

## Installation et lancement

Depuis ce dossier :

```bash
npm install
npm run dev
```

Le site de développement est disponible sur http://localhost:5173. Le serveur
Vite écoute également sur le réseau local; un téléphone connecté au même
réseau peut y accéder avec l'adresse IP de l'ordinateur et le port `5173`.

## API

Par défaut, le site utilise le préfixe relatif `/api`. En développement, Vite
transmet ces requêtes à `http://127.0.0.1:8000`, configuré dans
[`vite.config.ts`](./vite.config.ts). Il faut donc que l'API soit démarrée.

Si l'API est hébergée à une autre adresse, définissez `VITE_API_BASE_URL` dans
un fichier local `.env`, par exemple :

```dotenv
VITE_API_BASE_URL=https://api.example.org
```

La valeur peut être une adresse de base ou une adresse se terminant par `/api`.
Les variables préfixées par `VITE_` sont publiques et intégrées au navigateur :
n'y mettez aucun mot de passe ni clé privée.

## Commandes

```bash
npm run dev       # serveur de développement
npm run build     # vérification TypeScript et build de production
npm run preview   # prévisualisation du build
```

Les fichiers produits par le build se trouvent dans `dist/`.
