const { Client, GatewayIntentBits, Partials, Events, ActivityType } = require("discord.js");
const config = require("./config");
const commands = require("./commands");
const { makeEmbed, log } = require("./utils");

if (!config.token || !config.clientId) {
  console.error("Configuration manquante : remplis DISCORD_TOKEN et CLIENT_ID dans les variables d'environnement.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildModeration],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
});
const recentMessages = new Map();

client.once(Events.ClientReady, ready => {
  console.log(`Connecté en tant que ${ready.user.tag}`);
  ready.user.setActivity(config.activity, { type: ActivityType.Watching });
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = commands.find(c => c.data.name === interaction.commandName);
      if (command) await command.execute(interaction);
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "ticket_reason") {
      const settings = commands.ticketSettings();
      const selected = settings.reasons.find(reason => reason.label === interaction.values[0]);
      if (!selected) return interaction.reply({ content: "Ce motif n'existe plus. Demande à un administrateur de republier le panneau.", ephemeral: true });
      await interaction.deferReply({ ephemeral: true });
      const result = await commands.createTicket(interaction, selected.label);
      if (result.existing) return interaction.editReply({ content: `Tu as déjà un ticket ouvert : <#${result.existing}>` });
      return interaction.editReply({ content: `Ton ticket **${selected.label}** a été créé : ${result.channel}` });
    }

    if (interaction.isButton() && interaction.customId === "ticket_close") {
      const result = await commands.closeTicket(interaction, "Fermeture via le bouton");
      if (result.error) return interaction.reply({ content: result.error, ephemeral: true });
      return interaction.reply({ content: "Ticket fermé. Le salon sera supprimé dans 10 secondes.", ephemeral: true });
    }
  } catch (error) {
    console.error("Erreur interaction :", error);
    const payload = { content: "Une erreur est survenue. Vérifie les permissions du bot et réessaie.", ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
  }
});

client.on(Events.GuildMemberAdd, async member => {
  const channel = config.channels.welcome && await client.channels.fetch(config.channels.welcome).catch(() => null);
  if (channel?.isTextBased()) {
    const message = config.welcomeMessage.replaceAll("{user}", `${member}`).replaceAll("{server}", member.guild.name).replaceAll("{count}", String(member.guild.memberCount));
    await channel.send({ embeds: [makeEmbed("Bienvenue chez RegueiraCorp", message).setThumbnail(member.user.displayAvatarURL())] }).catch(() => {});
  }
  await log(client, `${member.user.tag} a rejoint le serveur.`);
});
client.on(Events.GuildMemberRemove, async member => {
  const channel = config.channels.goodbye && await client.channels.fetch(config.channels.goodbye).catch(() => null);
  if (channel?.isTextBased()) {
    const message = config.goodbyeMessage.replaceAll("{user}", member.user.tag).replaceAll("{server}", member.guild.name);
    await channel.send({ embeds: [makeEmbed("Départ", message)] }).catch(() => {});
  }
  await log(client, `${member.user.tag} a quitté le serveur.`);
});

client.on(Events.MessageCreate, async message => {
  if (!message.guild || message.author.bot || !message.member) return;
  const now = Date.now(), key = `${message.guildId}:${message.author.id}`;
  const list = (recentMessages.get(key) || []).filter(t => now - t < config.automod.spamWindow);
  list.push(now); recentMessages.set(key, list);
  if (config.automod.antiSpam && list.length >= config.automod.spamMax && message.member.moderatable && !message.member.permissions.has("ManageMessages")) {
    await message.delete().catch(() => {});
    await message.member.timeout(config.automod.timeoutMinutes * 60000, "Antispam automatique").catch(() => {});
    await log(client, `Antispam : ${message.author.tag} a été mis en timeout ${config.automod.timeoutMinutes} min dans ${message.channel}.`, true);
    recentMessages.set(key, []); return;
  }
  if (config.automod.antiLinks && /(https?:\/\/|discord\.gg\/)/i.test(message.content) && !message.member.permissions.has("ManageMessages")) {
    await message.delete().catch(() => {});
    await message.channel.send({ content: `${message.author}, les liens ne sont pas autorisés ici.` }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000)).catch(() => {}); return;
  }
  if (config.automod.antiMentions && message.mentions.users.size + message.mentions.roles.size > config.automod.maxMentions && !message.member.permissions.has("MentionEveryone")) {
    await message.delete().catch(() => {});
    await message.channel.send({ content: `${message.author}, trop de mentions dans un seul message.` }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000)).catch(() => {});
  }
});

client.on(Events.MessageDelete, async message => {
  if (!message.guild || message.author?.bot) return;
  await log(client, `Message supprimé dans ${message.channel} · Auteur : ${message.author?.tag || "inconnu"}\n${(message.content || "[contenu non disponible]").slice(0, 1200)}`);
});
client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
  if (!newMessage.guild || newMessage.author?.bot || oldMessage.content === newMessage.content) return;
  await log(client, `Message modifié dans ${newMessage.channel} · ${newMessage.author?.tag || "inconnu"}\nAvant : ${(oldMessage.content || "").slice(0, 500)}\nAprès : ${(newMessage.content || "").slice(0, 500)}`);
});
client.on(Events.GuildBanAdd, async ban => log(client, `${ban.user.tag} a été banni.`, true));
client.on(Events.GuildBanRemove, async ban => log(client, `${ban.user.tag} a été débanni.`, true));
client.on(Events.Error, error => console.error("Erreur Discord :", error));
process.on("unhandledRejection", error => console.error("Promesse rejetée :", error));
process.on("uncaughtException", error => console.error("Erreur non interceptée :", error));

client.login(config.token);
