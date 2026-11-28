const fs = require("node:fs");
const path = require("node:path");
const { EmbedBuilder } = require("discord.js");
const config = require("./config");

const dataDir = path.join(__dirname, "data");
function readJSON(name, fallback = {}) {
  const file = path.join(dataDir, name);
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return fallback; }
}
function writeJSON(name, value) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, name), JSON.stringify(value, null, 2));
}
function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(config.color)
    .setTitle(title)
    .setDescription(description || "")
    .setTimestamp();
}
async function log(client, text, moderation = false) {
  const id = moderation ? config.channels.modLogs : config.channels.logs;
  if (!id) return;
  const channel = await client.channels.fetch(id).catch(() => null);
  if (channel?.isTextBased()) {
    await channel.send({ embeds: [makeEmbed(moderation ? "Journal de modération" : "Journal du serveur", text)] }).catch(() => {});
  }
}
function isStaff(member) {
  return member.permissions.has("ModerateMembers") ||
    member.permissions.has("ManageGuild") ||
    member.permissions.has("Administrator");
}
module.exports = { readJSON, writeJSON, makeEmbed, log, isStaff };
