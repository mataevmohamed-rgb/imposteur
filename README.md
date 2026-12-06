# Qui est l'imposteur ? (site en ligne, 5 joueurs)

Le serveur tire l'imposteur au hasard et envoie à chaque joueur **uniquement son propre rôle**.
Personne ne peut voir le rôle des autres, même en trichant dans le navigateur.

## Jouer en local (pour tester)

```
node server.js
```

Puis ouvre http://localhost:3000

## Mettre le site en ligne gratuitement (Render)

1. Crée un compte sur https://github.com et un nouveau dépôt (ex. `imposteur`).
2. Dans le dépôt : **Add file > Upload files**, glisse `server.js`, `package.json`, `README.md` et le dossier `public`.
3. Crée un compte sur https://render.com (connexion avec GitHub).
4. **New > Web Service**, choisis le dépôt `imposteur`.
   - Runtime : Node
   - Build command : `npm install`
   - Start command : `node server.js`
   - Instance type : Free
5. Render te donne une adresse du type `https://imposteur-xxxx.onrender.com` : envoie-la à tes amis.

Le jeu n'a aucune limite de temps : une partie reste ouverte tant qu'un joueur est dedans.
L'offre gratuite de Render endort normalement un site après 15 minutes sans visite. Pour l'éviter, le serveur se rend visite lui-même toutes les 10 minutes (Render lui donne son adresse tout seul) : le site reste allumé en permanence et les parties ne sont jamais effacées. Un seul site allumé tout le mois rentre dans les 750 heures gratuites de Render.
Seul un redémarrage du site (nouvelle mise à jour, maintenance de Render) efface les parties en cours.

## Déroulement

1. Un joueur crée la partie et envoie le lien d'invitation (ou le code de 4 lettres).
2. Les 4 autres rejoignent avec leur pseudo.
3. L'hôte lance la partie quand vous êtes 5 : chacun clique sur sa carte pour voir son rôle.
4. Vous discutez puis chacun vote. Quand les 5 ont voté, l'imposteur est révélé.
5. L'hôte lance une nouvelle manche.
