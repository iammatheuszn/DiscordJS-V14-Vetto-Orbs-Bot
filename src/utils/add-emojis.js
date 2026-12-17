'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ASSETS = path.join(__dirname, '..', 'assets', 'emojis');
const FILE = path.join(__dirname, '..', 'db', 'emojis.json');
const EXTENSIONS = new Set(['.png', '.gif', '.webp', '.jpg', '.jpeg']);
const NAME = /^[a-zA-Z0-9_]{2,32}$/;

function assets() {
  if (!fs.existsSync(ASSETS)) return [];

  return fs.readdirSync(ASSETS)
    .filter((file) => EXTENSIONS.has(path.extname(file).toLowerCase()))
    .map((file) => ({ file, name: path.basename(file, path.extname(file)) }));
}

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

function save(registry) {
  fs.writeFileSync(FILE, `${JSON.stringify(registry, null, 2)}\n`);
}

async function add(client) {
  const registry = load();
  const files = assets();

  if (!files.length) return registry;

  const existing = await client.application.emojis.fetch();
  const byName = new Map([...existing.values()].map((emoji) => [emoji.name, emoji]));

  for (const { file, name } of files) {
    if (!NAME.test(name)) {
      console.warn(`[quest] nome de emoji inválido: ${file}`);
      continue;
    }

    const current = byName.get(name);

    if (current) {
      registry[name] = { id: current.id, animated: current.animated };
      continue;
    }

    try {
      const created = await client.application.emojis.create({
        attachment: path.join(ASSETS, file),
        name,
      });

      registry[name] = { id: created.id, animated: created.animated };
      console.log(`[quest] emoji adicionado: ${name}`);
    } catch (error) {
      console.warn(`[quest] falha no emoji ${name}: ${error.message}`);
    }
  }

  save(registry);

  return registry;
}

if (require.main === module) {
  const { Client, GatewayIntentBits } = require('discord.js');

  let config = {};

  try {
    config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'config.json'), 'utf8'));
  } catch {
    config = {};
  }

  if (!config.token) {
    console.error('[quest] config.json sem token');
    process.exit(1);
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.login(config.token)
    .then(() => add(client))
    .then((registry) => console.log(`[quest] ${Object.keys(registry).length} emojis no banco`))
    .catch((error) => console.error(`[quest] ${error.message}`))
    .finally(() => client.destroy());
}

module.exports = { add };
