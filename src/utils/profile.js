'use strict';

const rest = require('./rest');

const DISCORD_EPOCH = 1420070400000;
const premiumCache = new Map();
const PREMIUM_TTL = 5 * 60 * 1000;

function createdAt(id) {
  try {
    return Number((BigInt(id) >> 22n) + BigInt(DISCORD_EPOCH));
  } catch {
    return null;
  }
}

function avatarUrl(user) {
  if (typeof user?.avatar === 'string' && user.avatar) {
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith('a_') ? 'gif' : 'png'}?size=256`;
  }

  return `https://cdn.discordapp.com/embed/avatars/${Number(user?.id) % 6}.png`;
}

async function balance(token) {
  const res = await rest.api(token, '/users/@me/virtual-currency/balance');

  if (!res.ok) return null;

  const value = Number(res.data?.balance);

  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

async function premium(token) {
  const cached = premiumCache.get(token);

  if (cached && Date.now() - cached.at < PREMIUM_TTL) return cached.value;

  const me = await rest.api(token, '/users/@me');

  if (!me.ok) return false;

  const value = Number(me.data?.premium_type) > 0;

  premiumCache.set(token, { value, at: Date.now() });
  return value;
}

async function profile(token) {
  const [me, orbs] = await Promise.all([
    rest.api(token, '/users/@me'),
    balance(token).catch(() => null),
  ]);

  if (!me.ok || !me.data?.id) return null;

  return {
    id: me.data.id,
    username: me.data.username,
    displayName: me.data.global_name || me.data.globalName || me.data.username,
    avatar: avatarUrl(me.data),
    createdAt: createdAt(me.data.id),
    orbs,
  };
}

module.exports = { balance, premium, profile };
