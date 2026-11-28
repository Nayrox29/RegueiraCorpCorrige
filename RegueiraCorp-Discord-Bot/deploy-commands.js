require("dotenv").config();
const { REST, Routes } = require("discord.js");
const commands = require("./commands");

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error("Remplis DISCORD_TOKEN et CLIENT_ID dans .env");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);
const body = commands.map(command => command.data.toJSON());

(async () => {
  try {
    console.log(`Publication de ${body.length} commandes...`);
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
      console.log("Commandes enregistrées sur le serveur indiqué dans GUILD_ID.");
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body });
      console.log("Commandes globales enregistrées. Leur apparition peut prendre un peu de temps.");
    }
  } catch (error) {
    console.error("Échec de publication :", error);
    process.exitCode = 1;
  }
})();
