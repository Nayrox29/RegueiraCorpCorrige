# RegueiraCorp Discord Bot

Bot Discord communautaire et de modération, compatible Node.js 20+ (Node.js 24 recommandé).

## Installation

```bash
npm install
npm run deploy
npm start
```

Configure les variables de `.env.example` dans les variables d'environnement de ton hébergeur. Ne publie jamais ton token Discord.

## Système de tickets

Les commandes de configuration nécessitent la permission **Gérer le serveur**.

1. `/ticketconfig ajouter` — ajoute un motif au menu. Renseigne `nom` et éventuellement `description`.
2. `/ticketconfig retirer` — retire un motif en donnant son nom exact.
3. `/ticketconfig categorie` — choisit la catégorie Discord dans laquelle les tickets seront créés.
4. `/ticketconfig equipe` — choisit le rôle qui pourra voir et gérer les tickets.
5. `/ticketconfig panneau` — personnalise le titre et le texte du panneau.
6. `/ticketconfig liste` — affiche la configuration actuelle.
7. `/ticketconfig reinitialiser` — restaure les motifs par défaut.
8. `/ticket` — publie le panneau interactif dans le salon actuel.

Les utilisateurs choisissent un motif dans le menu. Le bot crée un salon privé `ticket-nom`, visible par son créateur, le bot et le rôle du support. Le ticket peut être fermé avec le bouton rouge ou `/close`. Le salon est supprimé 10 secondes après la fermeture.

Le menu Discord accepte au maximum 25 motifs. Après toute modification des motifs ou du texte du panneau, republie le panneau avec `/ticket`.

## Permissions du bot

Le bot doit avoir au minimum : Voir les salons, Envoyer des messages, Intégrer des liens, Lire l'historique, Gérer les salons, Gérer les messages, Ajouter des réactions, Expulser des membres, Bannir des membres et Modérer les membres selon les commandes utilisées. Son rôle doit être placé suffisamment haut dans la hiérarchie pour modérer les rôles visés.

## Variables importantes

- `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`
- `TICKET_CATEGORY_ID`, `TICKET_SUPPORT_ROLE_ID` (facultatifs, peuvent être configurés avec `/ticketconfig`)
- `LOG_CHANNEL_ID`, `MOD_LOG_CHANNEL_ID`

Les réglages créés avec `/ticketconfig` sont sauvegardés dans `data/config.json`.
