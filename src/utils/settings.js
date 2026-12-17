'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'db', 'settings.json');

function read() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));

    if (data && typeof data === 'object') {
      return {
        active: data.active && typeof data.active === 'object' ? data.active : {},
        guilds: data.guilds && typeof data.guilds === 'object' ? data.guilds : {},
      };
    }
  } catch {}

  return { active: {}, guilds: {} };
}

function write(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
}

function active(userId) {
  return read().active[userId] ?? null;
}

function setActive(userId, accountId) {
  const data = read();

  if (accountId) data.active[userId] = accountId;
  else delete data.active[userId];

  write(data);
}

function logChannel(guildId) {
  if (!guildId) return null;

  return read().guilds[guildId]?.logChannelId ?? null;
}

function setLogChannel(guildId, channelId) {
  const data = read();

  data.guilds[guildId] = {
    ...(data.guilds[guildId] ?? {}),
    logChannelId: channelId,
  };

  write(data);
}

module.exports = { active, logChannel, setActive, setLogChannel };
