const {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, StringSelectMenuBuilder
} = require("discord.js");
const { readJSON, writeJSON, makeEmbed, log } = require("../utils");
const config = require("../config");

const DEFAULT_REASONS = [
  { label: "Support général", description: "Une question ou besoin d'aide" },
  { label: "Commande", description: "Question concernant une commande" },
  { label: "Remboursement", description: "Demande liée à un remboursement" },
  { label: "Autre demande", description: "Un autre sujet" }
];

function ticketSettings() {
  const saved = readJSON("config.json", {});
  const t = saved.ticket || {};
  return {
    reasons: Array.isArray(t.reasons) && t.reasons.length ? t.reasons.slice(0, 25) : DEFAULT_REASONS,
    categoryId: t.categoryId || config.channels.ticketCategory || null,
    supportRoleId: t.supportRoleId || config.channels.ticketRole || null,
    panelTitle: t.panelTitle || "Centre de support RegueiraCorp",
    panelDescription: t.panelDescription || "Sélectionne le motif de ta demande dans la liste ci-dessous. Un salon privé sera créé automatiquement."
  };
}
function saveTicketSettings(next) {
  const data = readJSON("config.json", {});
  data.ticket = { ...ticketSettings(), ...next };
  writeJSON("config.json", data);
  return data.ticket;
}
function safeChannelName(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 75) || "membre";
}
function ticketPanel(settings) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket_reason")
    .setPlaceholder("Choisir le motif du ticket")
    .setMinValues(1).setMaxValues(1)
    .addOptions(settings.reasons.map((r, n) => ({
      label: String(r.label).slice(0, 100),
      description: String(r.description || "Ouvrir un ticket").slice(0, 100),
      value: String(r.label).slice(0, 100)
    })));
  return new ActionRowBuilder().addComponents(menu);
}
function closeRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticket_close").setLabel("Fermer le ticket").setStyle(ButtonStyle.Danger).setEmoji("🔒")
  );
}
async function createTicket(interaction, reason) {
  const db = readJSON("tickets.json", {});
  const existing = Object.entries(db).find(([, t]) => t.userId === interaction.user.id && t.guildId === interaction.guildId && !t.closed);
  if (existing) return { existing: existing[1].channelId || existing[0] };

  const settings = ticketSettings();
  let parent = null;
  if (settings.categoryId) {
    parent = await interaction.guild.channels.fetch(settings.categoryId).catch(() => null);
    if (!parent || parent.type !== ChannelType.GuildCategory) parent = null;
  }
  const botMember = interaction.guild.members.me || await interaction.guild.members.fetchMe();
  const overwrites = [
    { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] },
    { id: botMember.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
  ];
  if (settings.supportRoleId) {
    const role = await interaction.guild.roles.fetch(settings.supportRoleId).catch(() => null);
    if (role) overwrites.push({ id: role.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }

  const channel = await interaction.guild.channels.create({
    name: `ticket-${safeChannelName(interaction.user.username)}`.slice(0, 90),
    type: ChannelType.GuildText,
    parent: parent?.id || undefined,
    topic: `Ticket de ${interaction.user.tag} (${interaction.user.id}) · ${reason}`,
    permissionOverwrites: overwrites,
    reason: `Ouverture d'un ticket par ${interaction.user.tag}`
  });
  db[channel.id] = {
    channelId: channel.id, userId: interaction.user.id, guildId: interaction.guildId,
    reason, closed: false, createdAt: new Date().toISOString()
  };
  writeJSON("tickets.json", db);

  const roleMention = settings.supportRoleId ? `<@&${settings.supportRoleId}>` : "";
  await channel.send({
    content: `${interaction.user} ${roleMention}`.trim(),
    embeds: [makeEmbed("Ticket ouvert", `Bonjour ${interaction.user},\n\n**Motif :** ${reason}\n\nDécris ta demande avec le plus de détails possible. L'équipe du support te répondra ici.\n\n*Ne partage jamais de mot de passe ni d'information bancaire.*`)],
    components: [closeRow()]
  });
  await log(interaction.client, `Ticket créé : ${channel} · ${interaction.user.tag} · Motif : ${reason}`);
  return { channel };
}
async function closeTicket(interaction, reason = "Non précisée") {
  const db = readJSON("tickets.json", {});
  const ticket = db[interaction.channelId];
  if (!ticket || ticket.closed) return { error: "Ce salon n'est pas un ticket actif." };
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const settings = ticketSettings();
  const isStaff = member.permissions.has(PermissionFlagsBits.ManageChannels) ||
    (settings.supportRoleId && member.roles.cache.has(settings.supportRoleId));
  if (ticket.userId !== interaction.user.id && !isStaff) return { error: "Tu n'as pas la permission de fermer ce ticket." };

  ticket.closed = true;
  ticket.closedAt = new Date().toISOString();
  ticket.closedBy = interaction.user.id;
  ticket.closeReason = reason;
  writeJSON("tickets.json", db);
  await interaction.channel.send({
    embeds: [makeEmbed("Ticket fermé", `Fermé par ${interaction.user}.\n**Raison :** ${reason}\n\nCe salon sera supprimé dans 10 secondes.`)],
    components: []
  });
  await log(interaction.client, `Ticket fermé : #${interaction.channel.name} · par ${interaction.user.tag} · ${reason}`);
  setTimeout(() => interaction.channel.delete("Ticket fermé").catch(() => {}), 10000);
  return { success: true };
}

const commands = [
  { data: new SlashCommandBuilder().setName("aide").setDescription("Affiche toutes les commandes du bot"), async execute(i) {
    const e = makeEmbed("RegueiraCorp · Centre d'aide",
      "**Communauté**\n`/ping` `/serveur` `/profil` `/avatar` `/userinfo` `/serverinfo`\n\n" +
      "**Modération**\n`/clear` `/timeout` `/untimeout` `/kick` `/ban` `/unban` `/warn` `/warnings` `/lock` `/unlock` `/slowmode`\n\n" +
      "**Communauté & support**\n`/poll` `/suggestion` `/ticket` `/ticketconfig` `/close` `/announce` `/embed`\n\n" +
      "Les commandes sensibles nécessitent les permissions adaptées.");
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("ping").setDescription("Affiche la latence du bot"), async execute(i) {
    return i.reply({ embeds: [makeEmbed("Pong !", `Passerelle : **${i.client.ws.ping} ms**\nRéponse : **${Date.now() - i.createdTimestamp} ms**`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("serveur").setDescription("Informations sur le serveur"), async execute(i) {
    const g = i.guild;
    return i.reply({ embeds: [makeEmbed(g.name, `Membres : **${g.memberCount}**\nSalons : **${g.channels.cache.size}**\nCréé le : <t:${Math.floor(g.createdTimestamp / 1000)}:D>\nPropriétaire : <@${g.ownerId}>`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("serverinfo").setDescription("Fiche détaillée du serveur"), async execute(i) {
    const g = i.guild;
    const e = makeEmbed(`Fiche serveur · ${g.name}`, `**ID :** \`${g.id}\`\n**Membres :** ${g.memberCount}\n**Salons :** ${g.channels.cache.size}\n**Rôles :** ${g.roles.cache.size}\n**Boosts :** ${g.premiumSubscriptionCount || 0}\n**Création :** <t:${Math.floor(g.createdTimestamp / 1000)}:F>`);
    if (g.iconURL()) e.setThumbnail(g.iconURL({ size: 256 }));
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("profil").setDescription("Affiche le profil d'un membre").addUserOption(o => o.setName("membre").setDescription("Membre à afficher").setRequired(false)), async execute(i) {
    const user = i.options.getUser("membre") || i.user;
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    const e = makeEmbed(`Profil de ${user.username}`, `ID : \`${user.id}\`\nCompte créé : <t:${Math.floor(user.createdTimestamp / 1000)}:R>\nA rejoint : ${m ? `<t:${Math.floor(m.joinedTimestamp / 1000)}:R>` : "Inconnu"}\nBot : ${user.bot ? "Oui" : "Non"}`);
    e.setThumbnail(user.displayAvatarURL({ size: 256 }));
    return i.reply({ embeds: [e], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("userinfo").setDescription("Informations détaillées sur un membre").addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(false)), async execute(i) {
    const user = i.options.getUser("membre") || i.user;
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    const roles = m ? m.roles.cache.filter(r => r.id !== i.guild.id).map(r => `<@&${r.id}>`).slice(0, 15).join(", ") || "Aucun" : "Indisponibles";
    return i.reply({ embeds: [makeEmbed(`Membre · ${user.tag}`, `ID : \`${user.id}\`\nCréation : <t:${Math.floor(user.createdTimestamp / 1000)}:F>\nArrivée : ${m ? `<t:${Math.floor(m.joinedTimestamp / 1000)}:F>` : "Inconnue"}\nRôles : ${roles}`)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("avatar").setDescription("Affiche l'avatar d'un membre").addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre") || i.user;
    const url = u.displayAvatarURL({ size: 1024 });
    return i.reply({ embeds: [makeEmbed(`Avatar de ${u.username}`, `[Ouvrir l'image](${url})`).setImage(url)] });
  }},
  { data: new SlashCommandBuilder().setName("clear").setDescription("Supprime des messages récents").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption(o => o.setName("nombre").setDescription("Nombre de messages (1 à 100)").setMinValue(1).setMaxValue(100).setRequired(true)), async execute(i) {
    if (!i.channel?.bulkDelete) return i.reply({ content: "Cette commande ne fonctionne pas dans ce salon.", ephemeral: true });
    const n = i.options.getInteger("nombre");
    const deleted = await i.channel.bulkDelete(n, true);
    await i.reply({ content: `${deleted.size} message(s) supprimé(s). Les messages de plus de 14 jours sont ignorés par Discord.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a supprimé ${deleted.size} message(s) dans ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("timeout").setDescription("Met un membre en timeout").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addIntegerOption(o => o.setName("minutes").setDescription("Durée (1 à 40320)").setMinValue(1).setMaxValue(40320).setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setMaxLength(400).setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), minutes = i.options.getInteger("minutes"), reason = i.options.getString("raison") || "Aucune raison précisée";
    const m = await i.guild.members.fetch(u.id);
    if (!m.moderatable || u.id === i.user.id || u.id === i.guild.ownerId) return i.reply({ content: "Je ne peux pas appliquer cette action à ce membre.", ephemeral: true });
    await m.timeout(minutes * 60000, reason);
    await i.reply({ content: `${u.tag} a été mis en timeout pendant ${minutes} minute(s).`, ephemeral: true });
    await log(i.client, `${i.user.tag} → timeout ${u.tag} (${minutes} min). Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("untimeout").setDescription("Retire le timeout d'un membre").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), m = await i.guild.members.fetch(u.id);
    if (!m.moderatable) return i.reply({ content: "Je ne peux pas modifier ce membre.", ephemeral: true });
    await m.timeout(null, `Timeout retiré par ${i.user.tag}`);
    await i.reply({ content: `Timeout retiré pour ${u.tag}.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a retiré le timeout de ${u.tag}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("kick").setDescription("Expulse un membre").setDefaultMemberPermissions(PermissionFlagsBits.KickMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setMaxLength(400).setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison") || "Aucune raison précisée", m = await i.guild.members.fetch(u.id);
    if (!m.kickable || u.id === i.user.id || u.id === i.guild.ownerId) return i.reply({ content: "Je ne peux pas expulser ce membre.", ephemeral: true });
    await m.kick(reason);
    await i.reply({ content: `${u.tag} a été expulsé.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a expulsé ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("ban").setDescription("Bannit un membre").setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setMaxLength(400).setRequired(false)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison") || "Aucune raison précisée", m = await i.guild.members.fetch(u.id);
    if (!m.bannable || u.id === i.user.id || u.id === i.guild.ownerId) return i.reply({ content: "Je ne peux pas bannir ce membre.", ephemeral: true });
    await i.guild.members.ban(u.id, { reason });
    await i.reply({ content: `${u.tag} a été banni.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a banni ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("unban").setDescription("Débannit un utilisateur via son ID").setDefaultMemberPermissions(PermissionFlagsBits.BanMembers).addStringOption(o => o.setName("id").setDescription("Identifiant Discord").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setMaxLength(400).setRequired(false)), async execute(i) {
    const id = i.options.getString("id"), reason = i.options.getString("raison") || "Aucune raison précisée";
    if (!/^\d{17,20}$/.test(id)) return i.reply({ content: "L'identifiant Discord est invalide.", ephemeral: true });
    await i.guild.members.unban(id, reason);
    await i.reply({ content: `Débannissement effectué pour \`${id}\`.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a débanni ${id}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("warn").setDescription("Ajoute un avertissement").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)).addStringOption(o => o.setName("raison").setDescription("Raison").setMaxLength(400).setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), reason = i.options.getString("raison");
    if (u.bot || u.id === i.user.id) return i.reply({ content: "Tu ne peux pas avertir ce compte.", ephemeral: true });
    const db = readJSON("warnings.json", {}); db[u.id] ||= [];
    db[u.id].push({ reason, moderator: i.user.id, date: new Date().toISOString() }); writeJSON("warnings.json", db);
    await i.reply({ content: `Avertissement ajouté à ${u.tag}. Total : ${db[u.id].length}.`, ephemeral: true });
    await log(i.client, `${i.user.tag} a averti ${u.tag}. Raison : ${reason}`, true);
  }},
  { data: new SlashCommandBuilder().setName("warnings").setDescription("Consulte les avertissements d'un membre").setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o => o.setName("membre").setDescription("Membre").setRequired(true)), async execute(i) {
    const u = i.options.getUser("membre"), rows = readJSON("warnings.json", {})[u.id] || [];
    const desc = rows.length ? rows.slice(-10).map((w, n) => `**${n + 1}.** ${w.reason} · <@${w.moderator}> · <t:${Math.floor(new Date(w.date).getTime() / 1000)}:R>`).join("\n") : "Aucun avertissement enregistré.";
    return i.reply({ embeds: [makeEmbed(`Avertissements · ${u.tag}`, desc)], ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("lock").setDescription("Verrouille le salon actuel").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels), async execute(i) {
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: false }, { reason: `Verrouillé par ${i.user.tag}` });
    await i.reply({ content: "Salon verrouillé.", ephemeral: true }); await log(i.client, `${i.user.tag} a verrouillé ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("unlock").setDescription("Déverrouille le salon actuel").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels), async execute(i) {
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: null }, { reason: `Déverrouillé par ${i.user.tag}` });
    await i.reply({ content: "Salon déverrouillé.", ephemeral: true }); await log(i.client, `${i.user.tag} a déverrouillé ${i.channel}.`, true);
  }},
  { data: new SlashCommandBuilder().setName("slowmode").setDescription("Configure le mode lent").setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels).addIntegerOption(o => o.setName("secondes").setDescription("0 à 21600 (0 désactive)").setMinValue(0).setMaxValue(21600).setRequired(true)), async execute(i) {
    const seconds = i.options.getInteger("secondes"); await i.channel.setRateLimitPerUser(seconds, `Modifié par ${i.user.tag}`);
    return i.reply({ content: seconds ? `Mode lent réglé sur ${seconds} seconde(s).` : "Mode lent désactivé.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("poll").setDescription("Crée un sondage simple").addStringOption(o => o.setName("question").setDescription("Question").setMaxLength(200).setRequired(true)).addStringOption(o => o.setName("choix1").setDescription("Premier choix").setMaxLength(80).setRequired(true)).addStringOption(o => o.setName("choix2").setDescription("Deuxième choix").setMaxLength(80).setRequired(true)), async execute(i) {
    const q = i.options.getString("question"), a = i.options.getString("choix1"), b = i.options.getString("choix2");
    const msg = await i.channel.send({ embeds: [makeEmbed(`Sondage · ${q}`, `🇦 ${a}\n🇧 ${b}\n\nSondage lancé par ${i.user}.`)] });
    await msg.react("🇦"); await msg.react("🇧"); return i.reply({ content: "Sondage publié.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("suggestion").setDescription("Envoie une suggestion au serveur").addStringOption(o => o.setName("idee").setDescription("Ta suggestion").setMaxLength(1500).setRequired(true)), async execute(i) {
    const channel = config.channels.suggestions ? await i.client.channels.fetch(config.channels.suggestions).catch(() => null) : i.channel;
    if (!channel?.isTextBased()) return i.reply({ content: "Salon de suggestions non configuré ou inaccessible.", ephemeral: true });
    const idea = i.options.getString("idee"); const msg = await channel.send({ embeds: [makeEmbed("Nouvelle suggestion", `${idea}\n\nProposée par ${i.user}.`)] });
    await msg.react("👍"); await msg.react("👎"); return i.reply({ content: "Merci ! Ta suggestion a été envoyée.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("ticket").setDescription("Publie le panneau interactif de création de tickets").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild), async execute(i) {
    const settings = ticketSettings();
    await i.channel.send({ embeds: [makeEmbed(settings.panelTitle, settings.panelDescription)], components: [ticketPanel(settings)] });
    return i.reply({ content: "Panneau de tickets publié dans ce salon.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("ticketconfig").setDescription("Configure le système de tickets").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(s => s.setName("ajouter").setDescription("Ajoute un motif au menu").addStringOption(o => o.setName("nom").setDescription("Nom affiché").setMaxLength(100).setRequired(true)).addStringOption(o => o.setName("description").setDescription("Courte description").setMaxLength(100).setRequired(false)))
    .addSubcommand(s => s.setName("retirer").setDescription("Retire un motif du menu").addStringOption(o => o.setName("nom").setDescription("Nom exact du motif").setRequired(true)))
    .addSubcommand(s => s.setName("liste").setDescription("Affiche la configuration actuelle"))
    .addSubcommand(s => s.setName("categorie").setDescription("Choisit la catégorie des tickets").addChannelOption(o => o.setName("salon").setDescription("Catégorie Discord").addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
    .addSubcommand(s => s.setName("equipe").setDescription("Choisit le rôle du support").addRoleOption(o => o.setName("role").setDescription("Rôle autorisé à voir les tickets").setRequired(true)))
    .addSubcommand(s => s.setName("panneau").setDescription("Personnalise le texte du panneau").addStringOption(o => o.setName("titre").setDescription("Titre").setMaxLength(256).setRequired(true)).addStringOption(o => o.setName("description").setDescription("Description").setMaxLength(4000).setRequired(true)))
    .addSubcommand(s => s.setName("reinitialiser").setDescription("Restaure les motifs par défaut")), async execute(i) {
      const sub = i.options.getSubcommand(); let settings = ticketSettings();
      if (sub === "ajouter") {
        if (settings.reasons.length >= 25) return i.reply({ content: "Le menu Discord est limité à 25 motifs. Supprime-en un avant d'en ajouter.", ephemeral: true });
        const name = i.options.getString("nom").trim();
        if (settings.reasons.some(r => r.label.toLowerCase() === name.toLowerCase())) return i.reply({ content: "Ce motif existe déjà.", ephemeral: true });
        settings.reasons.push({ label: name, description: i.options.getString("description") || "Ouvrir un ticket" }); saveTicketSettings(settings);
        return i.reply({ content: `Motif **${name}** ajouté. Republie le panneau avec \/ticket pour mettre à jour le menu.`, ephemeral: true });
      }
      if (sub === "retirer") {
        const name = i.options.getString("nom").trim(); const next = settings.reasons.filter(r => r.label.toLowerCase() !== name.toLowerCase());
        if (next.length === settings.reasons.length) return i.reply({ content: "Motif introuvable. Utilise `/ticketconfig liste` pour voir les noms exacts.", ephemeral: true });
        if (!next.length) return i.reply({ content: "Il faut conserver au moins un motif.", ephemeral: true });
        settings.reasons = next; saveTicketSettings(settings);
        return i.reply({ content: `Motif **${name}** retiré. Republie le panneau avec \/ticket.`, ephemeral: true });
      }
      if (sub === "categorie") {
        const channel = i.options.getChannel("salon"); settings.categoryId = channel.id; saveTicketSettings(settings);
        return i.reply({ content: `Catégorie des tickets définie sur ${channel}.`, ephemeral: true });
      }
      if (sub === "equipe") {
        const role = i.options.getRole("role"); settings.supportRoleId = role.id; saveTicketSettings(settings);
        return i.reply({ content: `Rôle du support défini sur ${role}.`, ephemeral: true });
      }
      if (sub === "panneau") {
        settings.panelTitle = i.options.getString("titre"); settings.panelDescription = i.options.getString("description"); saveTicketSettings(settings);
        return i.reply({ content: "Texte du panneau enregistré. Utilise `/ticket` pour publier le nouveau panneau.", ephemeral: true });
      }
      if (sub === "reinitialiser") {
        settings.reasons = DEFAULT_REASONS; saveTicketSettings(settings);
        return i.reply({ content: "Les motifs par défaut ont été restaurés.", ephemeral: true });
      }
      const reasons = settings.reasons.map((r, n) => `**${n + 1}. ${r.label}** — ${r.description}`).join("\n");
      return i.reply({ embeds: [makeEmbed("Configuration des tickets", `${reasons}\n\n**Catégorie :** ${settings.categoryId ? `<#${settings.categoryId}>` : "Non définie"}\n**Équipe :** ${settings.supportRoleId ? `<@&${settings.supportRoleId}>` : "Non définie"}\n**Panneau :** ${settings.panelTitle}`)], ephemeral: true });
    }
  },
  { data: new SlashCommandBuilder().setName("close").setDescription("Ferme le ticket actuel").addStringOption(o => o.setName("raison").setDescription("Raison de fermeture").setMaxLength(300).setRequired(false)), async execute(i) {
    const result = await closeTicket(i, i.options.getString("raison") || "Non précisée");
    if (result.error) return i.reply({ content: result.error, ephemeral: true });
    return i.reply({ content: "Ticket fermé. Le salon sera supprimé dans 10 secondes.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("announce").setDescription("Publie une annonce").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addStringOption(o => o.setName("titre").setDescription("Titre").setMaxLength(256).setRequired(true)).addStringOption(o => o.setName("message").setDescription("Contenu").setMaxLength(4000).setRequired(true)), async execute(i) {
    await i.channel.send({ embeds: [makeEmbed(i.options.getString("titre"), i.options.getString("message"))] });
    return i.reply({ content: "Annonce publiée.", ephemeral: true });
  }},
  { data: new SlashCommandBuilder().setName("embed").setDescription("Envoie un embed personnalisé").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addStringOption(o => o.setName("titre").setDescription("Titre").setMaxLength(256).setRequired(true)).addStringOption(o => o.setName("description").setDescription("Description").setMaxLength(4000).setRequired(true)), async execute(i) {
    await i.channel.send({ embeds: [makeEmbed(i.options.getString("titre"), i.options.getString("description"))] });
    return i.reply({ content: "Embed envoyé.", ephemeral: true });
  }}
];

module.exports = commands;
module.exports.createTicket = createTicket;
module.exports.closeTicket = closeTicket;
module.exports.ticketSettings = ticketSettings;
