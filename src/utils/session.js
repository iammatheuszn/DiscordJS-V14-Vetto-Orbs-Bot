'use strict';

const accounts = require('./accounts-store');
const settings = require('./settings');

const VIEWS = new Map();

function view(userId) {
  if (!VIEWS.has(userId)) {
    VIEWS.set(userId, {
      userId,
      accountId: null,
      filter: 'all',
      parallel: 50,
      selected: new Set(),
      initialized: false,
      quests: [],
      fetchedAt: 0,
      profile: null,
      profileAt: 0,
      message: null,
      timer: null,
      renderer: null,
      screen: null,
      final: null,
      fetching: false,
      cancelStart: false,
    });
  }

  return VIEWS.get(userId);
}

function clearTimer(state) {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function resetAccount(state, accountId) {
  state.accountId = accountId;
  state.filter = 'all';
  state.selected = new Set();
  state.initialized = false;
  state.quests = [];
  state.fetchedAt = 0;
  state.profile = null;
  state.profileAt = 0;
  state.final = null;
  state.fetching = false;
  state.cancelStart = false;
  state.stoppingUntil = 0;
}

function active(userId) {
  const state = view(userId);
  const list = accounts.list(userId);

  if (!list.length) {
    state.accountId = null;
    return null;
  }

  let id = settings.active(userId);

  if (!id || !list.some((account) => account.id === id)) id = list[0].id;
  if (state.accountId !== id) resetAccount(state, id);
  if (settings.active(userId) !== id) settings.setActive(userId, id);

  const account = list.find((item) => item.id === id);
  const token = accounts.getToken(userId, id);

  if (!account || !token) return null;

  return { account, token };
}

function setProfile(state, profile) {
  state.profile = profile;
  state.profileAt = Date.now();
}

async function profile(state, loader, force = false) {
  if (!force && state.profile && Date.now() - state.profileAt < 15000) return state.profile;

  const value = await loader();

  if (value) setProfile(state, value);

  return value;
}

function stopTicker(state) {
  clearTimer(state);
  state.renderer = null;
}

function ticker(state, live) {
  clearTimer(state);

  if (!live || !state.message || !state.renderer) return;

  state.timer = setInterval(async () => {
    if (!state.message || !state.renderer) return;

    try {
      await state.message.edit(await state.renderer());
    } catch {
      clearTimer(state);
    }
  }, 5000);
}

function remember(state, message) {
  state.message = message ?? null;
}

async function update(interaction, state, payload, renderer, { live = false, screen = null } = {}) {
  if (interaction.deferred || interaction.replied) await interaction.editReply(payload);
  else await interaction.update(payload);

  remember(state, interaction.message);
  state.screen = screen;
  state.renderer = renderer;
  ticker(state, live);

  return interaction.message;
}

async function reply(interaction, state, payload, renderer, { live = false, screen = null } = {}) {
  const message = await interaction.reply({ ...payload, fetchReply: true });

  remember(state, message);
  state.screen = screen;
  state.renderer = renderer;
  ticker(state, live);

  return message;
}

async function modal(interaction, state, payload, renderer, { live = false, screen = null } = {}) {
  const message = interaction.message;

  if (message?.flags?.has(64)) {
    await interaction.deferUpdate();
    await interaction.editReply(payload);
    remember(state, message);
  } else {
    const sent = await interaction.reply({ ...payload, fetchReply: true });
    remember(state, sent);
  }

  state.screen = screen;
  state.renderer = renderer;
  ticker(state, live);

  return state.message;
}


async function deferred(interaction, state, loader, renderer, { live = false, screen = null } = {}) {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: 64 });
  }

  const payload = await loader();
  const message = await interaction.editReply(payload);

  remember(state, message);
  state.screen = screen;
  state.renderer = renderer;
  ticker(state, live);

  return message;
}

module.exports = {
  active,
  clearTimer,
  deferred,
  modal,
  profile,
  reply,
  resetAccount,
  setProfile,
  stopTicker,
  ticker,
  update,
  view,
};
