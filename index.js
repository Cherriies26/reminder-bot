const { Client, GatewayIntentBits } = require("discord.js");
const { DateTime } = require("luxon");
const fs = require("fs");
require("dotenv").config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// =======================
// CONFIG
// =======================

// 🔴 PUT YOUR CHANNEL ID HERE
const CHANNEL_ID =1429124403081515160;

// Bear trap times (UTC)
const BEARTRAPS = {
  1: { hour: 18, minute: 10 },
  2: { hour: 1, minute: 10 }
};

// 🔥 START DAY (Tuesday anchor)
const BASE_DATE = DateTime.fromISO("2026-03-31T00:00:00Z");

// =======================
// SAVE SYSTEM
// =======================
const SAVE_FILE = "data.json";
const sent = new Map();

// load saved data
if (fs.existsSync(SAVE_FILE)) {
  const data = JSON.parse(fs.readFileSync(SAVE_FILE));
  for (const key in data) {
    sent.set(key, data[key]);
  }
}

function saveData() {
  const obj = Object.fromEntries(sent);
  fs.writeFileSync(SAVE_FILE, JSON.stringify(obj, null, 2));
}

// =======================
// BOT READY
// =======================
client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  setInterval(runScheduler, 20 * 1000);
});

// =======================
// MAIN SCHEDULER
// =======================
function runScheduler() {
  const now = DateTime.utc();

  for (const [id, t] of Object.entries(BEARTRAPS)) {
    const target = getNextOccurrence(t.hour, t.minute);
    const diff = target.diff(now, "minutes").minutes;

    const baseKey = `${id}-${target.toISODate()}`;

    if (sent.get(baseKey) === "done") continue;

    // 1 HOUR BEFORE
    if (Math.floor(diff) === 60 && !sent.get(baseKey + "-1h")) {
      send(`⏰ BEAR TRAP ${id} in 1 HOUR`);
      sent.set(baseKey + "-1h", true);
      saveData();
    }

    // 5 MIN BEFORE
    if (Math.floor(diff) === 5 && !sent.get(baseKey + "-5m")) {
      send(`⚠️ BEAR TRAP ${id} in 5 MINUTES`);
      sent.set(baseKey + "-5m", true);
      saveData();
    }

    // EXACT TIME
    if (Math.abs(diff) < 0.5 && !sent.get(baseKey + "-now")) {
      send(`🐻 BEAR TRAP ${id} HAS STARTED!`);
      sent.set(baseKey + "-now", true);
      sent.set(baseKey, "done");
      saveData();
    }
  }

  cleanupOldKeys();
}

// =======================
// 2-DAY CYCLE LOGIC
// =======================
function getNextOccurrence(hour, minute) {
  const now = DateTime.utc();

  let target = now.set({
    hour,
    minute,
    second: 0,
    millisecond: 0
  });

  if (target <= now) {
    target = target.plus({ days: 1 });
  }

  while (target.diff(BASE_DATE, "days").days % 2 !== 0) {
    target = target.plus({ days: 1 });
  }

  return target;
}

// =======================
// CLEANUP OLD DATA
// =======================
function cleanupOldKeys() {
  const now = DateTime.utc();

  for (const [key] of sent.entries()) {
    const parts = key.split("-");
    if (parts.length < 3) continue;

    const date = parts[1];
    const diffDays = now.diff(DateTime.fromISO(date), "days").days;

    if (diffDays > 3) {
      sent.delete(key);
    }
  }
}

// =======================
// SEND FUNCTION
// =======================
function send(text) {
  const channel = client.channels.cache.get(CHANNEL_ID);

  if (!channel) {
    console.log("❌ Channel not found");
    return;
  }

  channel.send({
    content: `@everyone ${text}`,
    allowedMentions: { parse: ["everyone"] }
  })
  .then(() => {
    console.log("✅ Sent:", text);
  })
  .catch((err) => {
    console.error("❌ Send error:", err);
  });
}

// =======================
// COMMAND
// =======================
client.on("messageCreate", (message) => {
  if (message.author.bot) return;

  if (message.content.startsWith("!beartrap")) {
    const id = message.content.split(" ")[1];

    if (!BEARTRAPS[id]) {
      return message.reply("Use: !beartrap 1 or !beartrap 2");
    }

    const t = BEARTRAPS[id];

    message.reply(
      `🐻 Bear Trap ${id} set!\n⏰ ${t.hour
        .toString()
        .padStart(2, "0")}:${t.minute
        .toString()
        .padStart(2, "0")} UTC\n🔁 Repeats every 2 days (Tuesday anchored)\n⚡ Alerts: 1h / 5m / started`
    );
  }
});

client.login(process.env.DISCORD_TOKEN);