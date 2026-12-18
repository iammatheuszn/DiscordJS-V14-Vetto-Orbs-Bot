'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Client, GatewayIntentBits } = require('discord.js');
const banner = require('./src/utils/banner');

let data = {};

try {
  data = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
} catch {
  data = {};
}

const value = (input, fallback = '') => String(input ?? fallback).trim();

const config = {
  token: value(data.token),
  ownerId: value(data.ownerId),
  botName: value(data.botName) || 'Vetto Auto Quest',
  guildId: value(data.guildId) || null,
};

banner.show(config.botName);

const errors = [];

if (!config.token) errors.push('"token" está vazio');
if (!config.ownerId) errors.push('"ownerId" está vazio');
else if (!/^\d{16,20}$/.test(config.ownerId)) errors.push('"ownerId" inválido');
if (config.guildId && !/^\d{16,20}$/.test(config.guildId)) errors.push('"guildId" inválido');

if (errors.length) {
  console.error(`[quest] config.json: ${errors.join(' | ')}`);
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.config = config;
client.commands = new Map();

for (const file of fs.readdirSync(path.join(__dirname, 'src', 'commands'))) {
  if (!file.endsWith('.js')) continue;

  const command = require(path.join(__dirname, 'src', 'commands', file));

  if (command?.data) client.commands.set(command.data.name, command);
}

for (const file of fs.readdirSync(path.join(__dirname, 'src', 'events'))) {
  if (!file.endsWith('.js')) continue;

  const event = require(path.join(__dirname, 'src', 'events', file));

  if (!event?.name) continue;

  const run = (...args) => Promise.resolve(event.execute(...args)).catch((error) => console.error(error));

  if (event.once) client.once(event.name, run);
  else client.on(event.name, run);
}

client.login(config.token).catch((error) => {
  console.error(`[quest] ${error.message}`);
  process.exit(1);
});
