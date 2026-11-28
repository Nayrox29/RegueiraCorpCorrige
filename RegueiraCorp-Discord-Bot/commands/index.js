const {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder,
  TextInputStyle, UserSelectMenuBuilder
} = require("discord.js");
const { readJSON, writeJSON, makeEmbed, log } = require("../utils");
const config = require("../config");

const commands = [
  { data: new SlashCommandBuilder().setName("aide").setDescription("Affiche les commandes du bot"), async execute(i) {
    const e = makeEmbed("RegueiraCorp | Centre d'aide",
      "**Communauté**\n`/ping` `/serveur` `/profil` `/avatar` `/userinfo` `/serverinfo`\n\n" +
      "**Modération**\n`/clear` `/timeout` `/untimeout` `/kick` `/ban` `/unban` `/warn` `/warnings` `/lock` `/unlock` `/slowmode`\n\n" +
      "**Animation**\n`/poll` `/suggestion` `/ticket` `/close` `/announce` `/embed`\n\nLes permissions Discord sont vérifiées pour chaque action.");
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("ping").setDescription("Affiche la latence du bot"), async execute(i) {
    return i.reply({ embeds: [makeEmbed("Pong !", `Passerelle : **${i.client.ws.ping} ms**\nRéponse : **${Date.now() - i.createdTimestamp} ms**`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("serveur").setDescription("Informations sur le serveur"), async execute(i) {
    const g = i.guild;
    return i.reply({ embeds: [makeEmbed(g.name, `Membres : **${g.memberCount}**\nSalons : **${g.channels.cache.size}**\nCréé le : <t:${Math.floor(g.createdTimestamp/1000)}:D>\nPropriétaire : <@${g.ownerId}>`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("serverinfo").setDescription("Fiche détaillée du serveur"), async execute(i) {
    const g = i.guild;
    const e = makeEmbed(`Fiche serveur · ${g.name}`, `**ID :** ${g.id}\n**Membres :** ${g.memberCount}\n**Salons :** ${g.channels.cache.size}\n**Rôles :** ${g.roles.cache.size}\n**Boosts :** ${g.premiumSubscriptionCount || 0}\n**Création :** <t:${Math.floor(g.createdTimestamp/1000)}:F>`);
    if (g.iconURL()) e.setThumbnail(g.iconURL({ size: 256 }));
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("profil").setDescription("Affiche le profil d'un membre").addUserOption(o => o.setName("membre").setDescription("Membre à afficher").setRequired(false)), async execute(i) {
    const user = i.options.getUser("membre") || i.user;
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    const e = makeEmbed(`Profil de ${user.username}`, `ID : \`${user.id}\`\nCompte créé : <t:${Math.floor(user.createdTimestamp/1000)}:R>\nA rejoint : ${m ? `<t:${Math.floor(m.joinedTimestamp/1000)}:R>` : "Inconnu"}\nBot : ${user.bot ? "Oui" : "Non"}`);
    e.setThumbnail(user.displayAvatarURL({ size: 256 }));
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("userinfo").setDescription("Informations détaillées sur un membre").addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(false)), async execute(i) {
    const user = i.options.getUser("membre") || i.user;
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    const roles = m ? m.roles.cache.filter(r => r.id !== i.guild.id).map(r => `<@&${r.id}>`).slice(0, 15).join(", ") || "Aucun" : "Indisponibles";
    return i.reply({ embeds: [makeEmbed(`Membre · ${user.tag}`, `ID : \`${user.id}\`\nCréation : <t:${Math.floor(user.createdTimestamp/1000)}:F>\nArrivée : ${m ? `<t:${Math.floor(m.joinedTimestamp/1000)}:F>` : "Inconnue"}\nRôles : ${roles}`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("avatar").setDescription("Affiche l'avatar d'un membre").addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre") || i.user;
    const url = u.displayAvatarURL({ size: 1024 });
    return i.reply({ embeds: [makeEmbed(`Avatar de ${u.username}`, `[Ouvrir l'image](${url})`).setImage(url)] });
  }},
  { data: new SlashCommandBuilder().setName("clear").setDescription("Supprime des messages récents").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption(o => o.setName("nombre").setDescription("Entre 1 et 100").setMinValue(1).setMaxValue(100).setRequired(true)), async execute(i) {
    const n = i.options.getInteger("nombre");
    const deleted = await i.channel.bulkDelete(n, true);
    await i.reply({ content: `${deleted.size} message(s) supprimé(s).`, ephemeral: true });
    await log(i.client, `${i.user.tag} a supprimé ${deleted.size} message(s) dans ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("timeout").setDescription("Met un membre en timeout").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addIntegerOption(o => o.setName("minutes").setDescription("Durée (1 à 40320)").setMinValue(1).setMaxValue(40320).setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), minutes = i.options.getInteger("minutes"), reason = i.options.getString("raison") || "Aucune raison précisée";
    const m = await i.guild.members.fetch(u.id);
    if (!m.moderatable || u.id === i.user.id) return i.reply({ content: "Je ne peux pas appliquer cette action à ce membre.", ephemeral: true });
    await m.timeout(minutes * 60000, reason);
    await i.reply({ content: `${u.tag} a été mis en timeout pendant ${minutes} minute(s).`, ephemeral: true });
    await log(i.client, `${i.user.tag} → timeout ${u.tag} (${minutes} min). Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("untimeout").setDescription("Retire le timeout d'un membre").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), m = await i.guild.members.fetch(u.id);
    if (!m.moderatable) return i.reply({ content: "Je ne peux pas modifier ce membre.", ephemeral: true });
    await m.timeout(null);
    await i.reply({ content: `Timeout retiré pour ${u.tag}.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a retiré le timeout de ${u.tag}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("kick").setDescription("Expulse un membre").setDefaultMemberPermissions(PermissionFlagsBits.KickMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison") || "Aucune raison précisée", m = await i.guild.members.fetch(u.id);
    if (!m.kickable || u.id === i.user.id) return i.reply({ content: "Je ne peux pas expulser ce membre.", ephemeral: true });
    await m.kick(reason);
    await i.reply({ content: `${u.tag} a été expulsé.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a expulsé ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("ban").setDescription("Bannit un membre").setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison") || "Aucune raison précisée", m = await i.guild.members.fetch(u.id);
    if (!m.bannable || u.id === i.user.id) return i.reply({ content: "Je ne peux pas bannir ce membre.", ephemeral: true });
    await i.guild.members.ban(u.id, { reason });
    await i.reply({ content: `${u.tag} a été banni.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a banni ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("unban").setDescription("Débannit un utilisateur via son ID").setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addStringOption(o => o.setName("id").setDescription("Identifiant Discord").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setRequired(false)), async execute(i) {
    const id = i.options.getString("id"), reason = i.options.getString("raison") || "Aucune raison précisée";
    await i.guild.members.unban(id, reason);
    await i.reply({ content: `Débannissement effectué pour \`${id}\`.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a débanni ${id}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("warn").setDescription("Ajoute un avertissement").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison");
    const db = readJSON("warnings.json", {});
    db[u.id] ||= [];
    db[u.id].push({ reason, moderator: i.user.id, date: new Date().toISOString() });
    writeJSON("warnings.json", db);
    await i.reply({ content: `Avertissement ajouté à ${u.tag}. Total : ${db[u.id].length}.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a averti ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("warnings").setDescription("Consulte les avertissements d'un membre").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), rows = readJSON("warnings.json", {})[u.id] || [];
    const desc = rows.length ? rows.slice(-10).map((w, n) => `**${n+1}.** ${w.reason} · <@${w.moderator}> · <t:${Math.floor(new Date(w.date).getTime()/1000)}:R>`).join("\n") : "Aucun avertissement enregistré.";
    return i.reply({ embeds: [makeEmbed(`Avertissements · ${u.tag}`, desc)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("lock").setDescription("Verrouille le salon actuel").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels), async execute(i) {
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: false });
    await i.reply({ content: "Salon verrouillé.", ephemeral: true });
    await log(i.client, `${i.user.tag} a verrouillé ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("unlock").setDescription("Déverrouille le salon actuel").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels), async execute(i) {
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: null });
    await i.reply({ content: "Salon déverrouillé.", ephemeral: true });
    await log(i.client, `${i.user.tag} a déverrouillé ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("slowmode").setDescription("Configure le mode lent").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels).addIntegerOption(o => o.setName("secondes").setDescription("0 à 21600").setMinValue(0).setMaxValue(21600).setRequired(true)), async execute(i) {
    const seconds = i.options.getInteger("secondes");
    await i.channel.setRateLimitPerUser(seconds);
    return i.reply({ content: `Mode lent réglé sur ${seconds} seconde(s).`, ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("poll").setDescription("Crée un sondage simple").addStringOption(o => o.setName("question").setDescription("Question").setRequired(true)).addStringOption(o => o.setName("choix1").setDescription("Premier choix").setRequired(true)).addStringOption(o => o.setName("choix2").setDescription("Deuxième choix").setRequired(true)), async execute(i) {
    const q = i.options.getString("question"), a = i.options.getString("choix1"), b = i.options.getString("choix2");
    const msg = await i.channel.send({ embeds: [makeEmbed(`Sondage · ${q}`, `1️⃣ ${a}\n2️⃣ ${b}\n\nProposé par ${i.user}.`)] });
    await msg.react("1️⃣"); await msg.react("2️⃣");
    return i.reply({ content: "Sondage publié.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("suggestion").setDescription("Envoie une suggestion au serveur").addStringOption(o => o.setName("idee").setDescription("Ta suggestion").setRequired(true)), async execute(i) {
    const channel = config.channels.suggestions ? await i.client.channels.fetch(config.channels.suggestions).catch(() => null) : i.channel;
    if (!channel?.isTextBased()) return i.reply({ content: "Salon de suggestions non configuré.", ephemeral: true });
    const idea = i.options.getString("idee");
    const msg = await channel.send({ embeds: [makeEmbed("Nouvelle suggestion", `${idea}\n\nProposée par ${i.user}.`)] });
    await msg.react("👍"); await msg.react("👎");
    return i.reply({ content: "Merci ! Ta suggestion a été envoyée.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("ticket").setDescription("Ouvre un ticket privé").addStringOption(o => o.setName("sujet").setDescription("Motif du ticket").setRequired(false)), async execute(i) {
    const existing = Object.values(readJSON("tickets.json", {})).find(t => t.userId === i.user.id && t.guildId === i.guildId && !t.closed);
    if (existing) return i.reply({ content: `Tu as déjà un ticket : <#${existing.channelId}>`, ephemeral: true });
    const channel = await i.guild.channels.create({
      name: `ticket-${i.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 90),
      type: ChannelType.GuildText,
      parent: config.channels.ticketCategory || undefined,
      permissionOverwrites: [
        { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: i.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
        ...(config.channels.ticketRole ? [{ id: config.channels.ticketRole, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }] : [])
      ]
    });
    const db = readJSON("tickets.json", {});
    db[channel.id] = { userId: i.user.id, guildId: i.guildId, closed: false, createdAt: new Date().toISOString() };
    writeJSON("tickets.json", db);
    const subject = i.options.getString("sujet") || "Aucun sujet précisé";
    await channel.send({ content: `${i.user} ${config.channels.ticketRole ? `<@&${config.channels.ticketRole}>` : ""}`, embeds: [makeEmbed("Ticket de support", `**Sujet :** ${subject}\nExplique ta demande ici. Un membre de l'équipe te répondra dès que possible.`)] });
    return i.reply({ content: `Ton ticket est prêt : ${channel}`, ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("close").setDescription("Ferme le ticket actuel").addStringOption(o => o.setName("raison").setDescription("Raison de fermeture").setRequired(false)), async execute(i) {
    const db = readJSON("tickets.json", {});
    const ticket = db[i.channelId];
    if (!ticket || ticket.closed) return i.reply({ content: "Ce salon n'est pas un ticket actif.", ephemeral: true });
    const member = await i.guild.members.fetch(i.user.id);
    if (ticket.userId !== i.user.id && !member.permissions.has(PermissionFlagsBits.ManageChannels) && !(config.channels.ticketRole && member.roles.cache.has(config.channels.ticketRole))) {
      return i.reply({ content: "Tu n'as pas le droit de fermer ce ticket.", ephemeral: true });
    }
    ticket.closed = true; ticket.closedAt = new Date().toISOString(); ticket.closeReason = i.options.getString("raison") || "Non précisée";
    writeJSON("tickets.json", db);
    await i.reply({ content: "Ticket fermé. Ce salon sera supprimé dans 10 secondes.", ephemeral: true });
    await i.channel.send({ embeds: [makeEmbed("Ticket fermé", `Fermé par ${i.user}.\nRaison : ${ticket.closeReason}`)] });
    setTimeout(() => i.channel.delete().catch(() => {}), 10000);
  }},
  { data: new SlashCommandBuilder().setName("announce").setDescription("Publie une annonce").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addStringOption(o => o.setName("titre").setDescription("Titre").setRequired(true)).addStringOption(o => o.setName("message").setDescription("Contenu").setRequired(true)), async execute(i) {
    const title = i.options.getString("titre"), message = i.options.getString("message");
    await i.channel.send({ embeds: [makeEmbed(title, message)] });
    return i.reply({ content: "Annonce publiée.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("embed").setDescription("Envoie un embed personnalisé").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addStringOption(o => o.setName("titre").setDescription("Titre").setRequired(true)).addStringOption(o => o.setName("description").setDescription("Description").setRequired(true)), async execute(i) {
    await i.channel.send({ embeds: [makeEmbed(i.options.getString("titre"), i.options.getString("description"))] });
    return i.reply({ content: "Embed envoyé.", ephemeral: true });
  }}
];

module.exports = commands;
