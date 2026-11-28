require("dotenv").config();

function bool(name, fallback = false) {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "oui"].includes(value.toLowerCase());
}

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  channels: {
    welcome: process.env.WELCOME_CHANNEL_ID,
    goodbye: process.env.GOODBYE_CHANNEL_ID,
    logs: process.env.LOG_CHANNEL_ID,
    modLogs: process.env.MOD_LOG_CHANNEL_ID,
    suggestions: process.env.SUGGESTION_CHANNEL_ID,
    ticketCategory: process.env.TICKET_CATEGORY_ID,
    ticketRole: process.env.TICKET_SUPPORT_ROLE_ID
  },
  automod: {
    antiSpam: bool("ANTI_SPAM", true),
    antiLinks: bool("ANTI_LINKS", false),
    antiMentions: bool("ANTI_MENTIONS", true),
    maxMentions: Number(process.env.MAX_MENTIONS || 5),
    spamMax: Number(process.env.SPAM_MAX_MESSAGES || 6),
    spamWindow: Number(process.env.SPAM_WINDOW_MS || 7000),
    timeoutMinutes: Number(process.env.SPAM_TIMEOUT_MINUTES || 5)
  },
  welcomeMessage: process.env.WELCOME_MESSAGE || "Bienvenue {user} sur **{server}** !",
  goodbyeMessage: process.env.GOODBYE_MESSAGE || "{user} a quitté {server}.",
  color: process.env.BOT_COLOR || "#78866B",
  activity: process.env.BOT_ACTIVITY || "RegueiraCorp | Communauté"
};
