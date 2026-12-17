'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'db', 'emojis.json');
const DEFAULT = {
  chart: '1583234460521074910',
  checkverde: '1583234465369432075',
  clock: '1583234471602290879',
  coin: '1583234476249448731',
  controller: '1583234478065844405',
  delete: '1583234479768604704',
  fire: '1583234481102389370',
  gift: '1583234485212938322',
  information: '1583234495283339485',
  key: '1583234496642424884',
  lock: '1583234500182409406',
  pause: '1583234504930238647',
  play: '1583234506650030193',
  rocket: '1583234512916189325',
  settings: '1583234514887385159',
  shield: '1583234518062727178',
  sparkles: '1583234520923111504',
  time: '1583234524282749039',
  trophy: '1583234525813543024',
  user: '1583234529005670400',
  voltar: '1583234533875257375',
  warn: '1583234537087959165',
  wrong: '1583234540497928212',
};

function registry() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

function resolve(name) {
  const emoji = registry()[name] ?? (DEFAULT[name] ? { id: DEFAULT[name] } : null);

  if (!emoji?.id) return null;

  return { id: String(emoji.id), name, animated: Boolean(emoji.animated) };
}

function format(name) {
  const emoji = resolve(name);

  if (!emoji) return '';

  return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;
}

module.exports = { resolve, format };
