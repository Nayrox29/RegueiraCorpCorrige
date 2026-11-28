# RegueiraCorp Discord Bot

Bot Discord modulaire pour le serveur communautaire RegueiraCorp : modération, sécurité, tickets, suggestions, logs, accueil et outils.

## 1. Prérequis

- Node.js 20 ou plus récent
- Un serveur Discord où tu as le droit de gérer les applications et les rôles
- Une application créée dans le [Discord Developer Portal](https://discord.com/developers/applications)

## 2. Installation

1. Décompresse `RegueiraCorp-Discord-Bot.zip`.
2. Ouvre le dossier décompressé dans VS Code ou PowerShell.
3. Remplis le fichier `.env` (il est déjà présent).
4. Dans un terminal, exécute :

```powershell
npm install
npm run deploy
npm start
```

Pour redémarrer automatiquement pendant le développement : `npm run dev`.

## 3. Créer l'application Discord

1. Va sur https://discord.com/developers/applications
2. Clique sur **New Application** et donne-lui un nom.
3. Dans **Bot**, crée/récupère le bot et copie son token dans `DISCORD_TOKEN`.
4. Dans **OAuth2 > General**, copie l'Application ID dans `CLIENT_ID`.
5. Active les intents privilégiés **Server Members Intent** et **Message Content Intent** dans l'onglet **Bot**.
6. Dans **OAuth2 > URL Generator**, coche `bot` et `applications.commands`.
7. Donne au bot les permissions nécessaires, puis ouvre l'URL générée pour l'ajouter au serveur.
8. Copie l'identifiant du serveur dans `GUILD_ID` pour enregistrer les commandes immédiatement sur ce serveur.

Active le mode développeur Discord pour copier les identifiants : Paramètres utilisateur > Avancés > Mode développeur.

## 4. Salons

Crée les salons que tu souhaites, puis copie leurs identifiants dans `.env` :
- `WELCOME_CHANNEL_ID` : arrivées
- `GOODBYE_CHANNEL_ID` : départs
- `LOG_CHANNEL_ID` : logs généraux
- `MOD_LOG_CHANNEL_ID` : actions de modération
- `SUGGESTION_CHANNEL_ID` : suggestions
- `TICKET_CATEGORY_ID` : catégorie où créer les tickets
- `TICKET_SUPPORT_ROLE_ID` : rôle autorisé à voir les tickets

Laisse un champ vide pour désactiver la fonction correspondante.

## 5. Commandes disponibles

| Commande | Fonction |
|---|---|
| `/aide` | Affiche l'aide |
| `/ping` | Latence du bot |
| `/serveur` | Informations du serveur |
| `/profil` | Informations d'un membre |
| `/avatar` | Affiche un avatar |
| `/clear` | Supprime des messages récents |
| `/timeout` | Met un membre en pause |
| `/untimeout` | Retire le timeout |
| `/kick` | Expulse un membre |
| `/ban` | Bannit un membre |
| `/unban` | Débannit via son identifiant |
| `/warn` | Ajoute un avertissement |
| `/warnings` | Consulte les avertissements |
| `/lock` et `/unlock` | Verrouille/déverrouille le salon |
| `/slowmode` | Définit le mode lent |
| `/poll` | Crée un sondage |
| `/suggestion` | Publie une suggestion |
| `/ticket` | Ouvre un ticket privé |
| `/close` | Ferme le ticket actuel |
| `/announce` | Publie une annonce |
| `/embed` | Envoie un message enrichi |
| `/userinfo` | Informations détaillées sur un membre |
| `/serverinfo` | Informations détaillées sur le serveur |

Les commandes de modération exigent les permissions Discord correspondantes. Le bot doit aussi avoir un rôle suffisamment haut dans la hiérarchie.

## 6. Sécurité

- Ne donne jamais ton token à quelqu'un.
- Ne publie jamais `.env` sur GitHub ou dans un salon Discord.
- Le fichier `.gitignore` exclut déjà `.env`.
- Le bot ne lit pas les messages privés.
- L'antispam peut appliquer un timeout automatique si `ANTI_SPAM=true`.
- Teste les réglages sur un serveur privé avant de les utiliser sur ton serveur principal.

## 7. Dépannage

- `Used disallowed intents` : active les intents indiqués dans le Developer Portal.
- Commandes invisibles : vérifie `CLIENT_ID`, `GUILD_ID`, puis relance `npm run deploy`.
- `Missing Permissions` : vérifie les permissions du bot et la hiérarchie des rôles.
- Le bot ne démarre pas : vérifie `DISCORD_TOKEN` et utilise Node.js 20+.

Ce projet est fourni comme base personnalisable. Les actions importantes doivent rester supervisées par les administrateurs du serveur.
