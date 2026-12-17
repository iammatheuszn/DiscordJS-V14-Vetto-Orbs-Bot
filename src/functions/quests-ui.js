'use strict';

const {
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ThumbnailBuilder,
} = require('discord.js');

const history = require('../utils/history');
const profileStore = require('../utils/profile');
const quests = require('../utils/quests');
const session = require('../utils/session');
const v2 = require('../utils/v2');
const { noAccountPayload, notice } = require('./panel');
const farm = require('./farm');

const GROUPS = {
  all: 'Todas',
  video: 'Vídeos',
  game: 'Jogos',
};

function number(value) {
  return Number(value ?? 0).toLocaleString('pt-BR');
}

function seconds(quest) {
  return Math.max(0, Math.round(Number(quest.target) || 0));
}

function duration(value) {
  const total = Math.max(0, Math.round(Number(value) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;

  if (!minutes) return `${rest} s`;

  return rest ? `${minutes}min ${rest}s` : `${minutes} min`;
}

function longDuration(value) {
  const total = Math.max(0, Math.round(Number(value) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;

  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function reward(quest) {
  if (Number(quest.orbs) > 0) return `${number(quest.orbs)} Orbs`;
  if (quest.reward) return quest.reward;

  return 'Recompensa não informada';
}

function openQuests(view) {
  return view.quests.filter((quest) => !quest.completed && quest.progress < quest.target);
}

function selectedQuests(view) {
  return openQuests(view).filter((quest) => view.selected.has(quest.id));
}

function label(view) {
  const open = openQuests(view);
  const selected = selectedQuests(view);

  if (!view.initialized || selected.length === open.length) return 'Todas';
  if (!selected.length) return 'Nenhuma';
  if (selected.every((quest) => quest.kind === 'video') && selected.length === open.filter((q) => q.kind === 'video').length) return 'Vídeos';
  if (selected.every((quest) => quest.kind === 'game') && selected.length === open.filter((q) => q.kind === 'game').length) return 'Jogos';

  return `Personalizada (${selected.length})`;
}

function estimate(view, list, parallel) {
  if (!list.length) return 0;

  const total = list.reduce((sum, quest) => sum + seconds(quest), 0);
  const longest = Math.max(...list.map(seconds));
  const links = Math.max(1, Math.min(50, Number(parallel) || 1));

  if (links >= list.length) return longest;

  return Math.ceil(total / links);
}

async function load(interaction, view, force = false) {
  const current = session.active(interaction.user.id);

  if (!current) return false;

  if (!force && view.fetchedAt && Date.now() - view.fetchedAt < 30000) return true;

  const data = await quests.list(current.token);

  view.quests = data.quests;
  view.fetchedAt = Date.now();

  if (!view.initialized) {
    view.selected = new Set(openQuests(view).map((quest) => quest.id));
    view.initialized = true;
  }

  if (data.blocked) {
    throw new Error(`Esta conta está com missões suspensas até ${new Date(data.blocked).toLocaleDateString('pt-BR')}.`);
  }

  return true;
}

function questSelect(view) {
  const open = openQuests(view).slice(0, 25);
  const builder = new StringSelectMenuBuilder()
    .setCustomId('aq:quests:pick')
    .setPlaceholder('Selecionar missões')
    .setMinValues(0)
    .setMaxValues(Math.max(1, Math.min(25, open.length)))
    .setDisabled(!open.length);

  for (const quest of open) {
    builder.addOptions(new StringSelectMenuOptionBuilder()
      .setLabel(String(quest.name).slice(0, 100))
      .setValue(quest.id)
      .setDescription(`${quest.kind === 'video' ? 'Vídeo' : 'Jogar'} · ${duration(seconds(quest))} · ${reward(quest)}`)
      .setDefault(view.selected.has(quest.id)));
  }

  return v2.row(builder);
}

function chooserPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const run = quests.status(current.account.id);
  const running = Boolean(run?.active);
  const open = openQuests(state);
  const selected = running ? open.filter((quest) => state.selected.has(quest.id)) : selectedQuests(state);
  const list = selected.length ? selected : open;
  const videos = list.filter((quest) => quest.kind === 'video').length;
  const games = list.filter((quest) => quest.kind === 'game').length;
  const parallel = running ? run.parallel : state.parallel;
  const actual = Math.max(1, Math.min(list.length || 1, parallel));
  const totalLabel = running ? `${run.total}` : `${selected.length}`;
  const totalCount = running ? run.total : open.length;

  const lines = [
    `${v2.e('sparkles')} **Seleção atual:** ${running ? (run.selectionLabel ?? label(state)) : label(state)} — **${totalLabel}** de ${totalCount}`,
    `${v2.e('play')} **Vídeos:** ${videos} · ${v2.e('controller')} **Jogos:** ${games}`,
    `${v2.e('coin')} **Potencial:** ${number(list.reduce((sum, quest) => sum + (Number(quest.orbs) || 0), 0))} Orbs · ${v2.e('time')} **Tempo estimado:** ${longDuration(estimate(state, list, parallel))}`,
    `${v2.e('fire')} **Em paralelo:** ${actual} missão(ões) ao mesmo tempo (limite escolhido: ${parallel}x)`,
    '-# Cada missão leva o tempo real dela; o paralelo só sobrepõe as missões.',
  ];

  const preview = (running ? list : open).slice(0, 8);

  if (preview.length) {
    lines.push('');

    for (const quest of preview) {
      const mark = running || state.selected.has(quest.id) ? v2.e('checkverde') : '▫️';
      const type = quest.kind === 'video' ? 'Vídeo' : 'Jogar';

      lines.push(`${mark} ${v2.e(quest.kind === 'video' ? 'play' : 'controller')} **${quest.name}**`);
      lines.push(`-# ${type} · ${duration(seconds(quest))} · ${reward(quest)}`);
    }

    const more = (running ? list : open).length - preview.length;

    if (more > 0) lines.push(`-# … e mais ${more} no menu abaixo`);
  }

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('settings')} Escolher missões`),
      v2.text('-# Defina o que o farm vai executar'),
    )
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addSeparatorComponents(v2.divider());

  if (!running && open.length) {
    container
      .addActionRowComponents(v2.row(
        v2.button({ customId: 'aq:group:all', label: `Todas (${open.length})`, emoji: 'sparkles', style: state.filter === 'all' ? ButtonStyle.Success : ButtonStyle.Primary }),
        v2.button({ customId: 'aq:group:video', label: `Vídeos (${open.filter((q) => q.kind === 'video').length})`, emoji: 'play', style: state.filter === 'video' ? ButtonStyle.Success : ButtonStyle.Primary }),
        v2.button({ customId: 'aq:group:game', label: `Jogos (${open.filter((q) => q.kind === 'game').length})`, emoji: 'controller', style: state.filter === 'game' ? ButtonStyle.Success : ButtonStyle.Primary }),
      ))
      .addActionRowComponents(questSelect(state))
      .addActionRowComponents(v2.row(
        ...[1, 2, 3, 5, 50].map((value) => v2.button({
          customId: `aq:parallel:${value}`,
          label: value === 50 ? '50x (máx)' : `${value}x`,
          emoji: 'fire',
          style: state.parallel === value ? ButtonStyle.Success : ButtonStyle.Primary,
        })),
      ))
      .addActionRowComponents(v2.row(
        v2.button({ customId: 'aq:quests:start', label: `Iniciar ${selected.length} missão(ões)`, emoji: 'rocket', style: ButtonStyle.Success, disabled: !selected.length }),
        v2.button({ customId: 'aq:chooser:refresh', label: 'Atualizar lista', emoji: 'voltar', style: ButtonStyle.Primary }),
        v2.button({ customId: 'aq:chooser:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
      ));
  } else if (running) {
    container.addActionRowComponents(v2.row(
      v2.button({ customId: 'aq:chooser:running', label: 'Farm em andamento', emoji: 'rocket', style: ButtonStyle.Success }),
      v2.button({ customId: 'aq:chooser:refresh', label: 'Atualizar lista', emoji: 'voltar', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:chooser:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
    ));
  } else {
    container
      .addTextDisplayComponents(v2.text('Nenhuma missão disponível agora.'))
      .addActionRowComponents(v2.row(
        v2.button({ customId: 'aq:chooser:refresh', label: 'Atualizar lista', emoji: 'voltar', style: ButtonStyle.Primary }),
        v2.button({ customId: 'aq:chooser:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
      ));
  }

  return v2.payload(container, { ephemeral: true });
}

async function openChooser(interaction, { force = false } = {}) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

  try {
    await load(interaction, state, force);
  } catch (error) {
    return session.update(interaction, state, notice({
      title: `${v2.e('wrong')} Não foi possível carregar`,
      description: error.message,
      accent: v2.ACCENT.red,
    }), null, { screen: 'error' });
  }

  const run = quests.status(current.account.id);
  const live = Boolean(run?.active);

  return session.update(interaction, state, chooserPayload(userId), () => chooserPayload(userId), {
    live,
    screen: 'chooser',
  });
}

async function openMissions(interaction, { force = false } = {}) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

  try {
    await load(interaction, state, force);
  } catch (error) {
    return session.update(interaction, state, notice({
      title: `${v2.e('wrong')} Não foi possível carregar`,
      description: error.message,
      accent: v2.ACCENT.red,
    }), null, { screen: 'error' });
  }

  const run = quests.status(current.account.id);

  return session.update(interaction, state, missionsPayload(userId), () => missionsPayload(userId), {
    live: Boolean(run?.active),
    screen: 'missions',
  });
}

async function openOrbs(interaction, { force = false } = {}) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

  try {
    await load(interaction, state, force);
  } catch (error) {
    return session.update(interaction, state, notice({
      title: `${v2.e('wrong')} Não foi possível carregar`,
      description: error.message,
      accent: v2.ACCENT.red,
    }), null, { screen: 'error' });
  }

  const run = quests.status(current.account.id);
  const payload = await orbsPayload(userId);

  return session.update(interaction, state, payload, () => orbsPayload(userId), {
    live: Boolean(run?.active),
    screen: 'orbs',
  });
}

async function openHistory(interaction) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  return session.update(interaction, state, historyPayload(userId), () => historyPayload(userId), {
    screen: 'history',
  });
}

async function group(interaction, key) {
  const state = session.view(interaction.user.id);
  const kind = GROUPS[key] ? key : 'all';

  state.filter = kind;
  state.selected = new Set(openQuests(state)
    .filter((quest) => kind === 'all' || quest.kind === kind)
    .map((quest) => quest.id));
  state.initialized = true;

  return openChooser(interaction);
}

async function pick(interaction) {
  const state = session.view(interaction.user.id);

  state.selected = new Set(interaction.values);
  state.initialized = true;
  state.filter = 'all';

  return openChooser(interaction);
}

async function parallel(interaction, value) {
  const state = session.view(interaction.user.id);

  state.parallel = Math.max(1, Math.min(50, Number(value) || 1));

  return openChooser(interaction);
}

async function startSelected(interaction) {
  return farm.startFarm(interaction);
}

function missionsPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const open = state.quests.filter((quest) => !quest.completed && quest.progress < quest.target);
  const potential = open.reduce((sum, quest) => sum + (Number(quest.orbs) || 0), 0);
  const total = open.reduce((sum, quest) => sum + seconds(quest), 0);
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('chart')} Missões disponíveis (${open.length})`),
      v2.text('-# O que o Discord liberou para sua conta agora'),
      v2.text(`${v2.e('coin')} **Potencial:** ${number(potential)} Orbs · ${v2.e('time')} **Tempo (uma a uma):** ${longDuration(total)}`),
    )
    .addSeparatorComponents(v2.divider());

  const preview = open.slice(0, 8);

  for (const [index, quest] of preview.entries()) {
    const game = quest.publisher && quest.publisher !== quest.applicationName
      ? `${quest.applicationName} · ${quest.publisher}`
      : quest.applicationName;
    const expires = quest.expiresAt && !Number.isNaN(Date.parse(quest.expiresAt))
      ? ` · ${v2.e('time')} termina <t:${Math.floor(Date.parse(quest.expiresAt) / 1000)}:R>`
      : '';
    const content = [
      `## ${quest.name}`,
      game ? `-# ${game}` : null,
      `${v2.e(quest.kind === 'video' ? 'play' : 'controller')} ${quest.kind === 'video' ? 'Vídeo' : 'Jogar'} · ${v2.e('clock')} ${duration(seconds(quest))} · ${v2.e('gift')} ${reward(quest)}${expires}`,
    ].filter(Boolean).join('\n');

    if (quest.image) {
      container.addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(v2.text(content))
        .setThumbnailAccessory(new ThumbnailBuilder()
          .setURL(quest.image)
          .setDescription('Imagem da missão')));
    } else {
      container.addTextDisplayComponents(v2.text(content));
    }

    if (index < preview.length - 1) container.addSeparatorComponents(v2.divider());
  }

  if (open.length > preview.length) {
    container.addTextDisplayComponents(v2.text(`-# … e mais ${open.length - preview.length}`));
  }

  container.addSeparatorComponents(v2.divider()).addActionRowComponents(v2.row(
    v2.button({ customId: 'aq:farm:start', label: 'Iniciar farm', emoji: 'rocket', style: ButtonStyle.Success }),
    v2.button({ customId: 'aq:quests:choose', label: 'Escolher missões', emoji: 'settings', style: ButtonStyle.Primary }),
    v2.button({ customId: 'aq:missions:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
  ));

  return v2.payload(container, { ephemeral: true });
}

async function orbsPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const profile = await session.profile(state, () => profileStore.profile(current.token));
  const selected = selectedQuests(state);
  const queued = (state.initialized ? selected : openQuests(state)).reduce((sum, quest) => sum + (Number(quest.orbs) || 0), 0);
  const collect = state.quests.filter((quest) => quest.completed && !quest.claimed);
  const collectOrbs = collect.reduce((sum, quest) => sum + (Number(quest.orbs) || 0), 0);
  const balance = Number(profile?.orbs ?? 0);
  const projection = balance + queued + collectOrbs;
  const lines = [
    `${v2.e('coin')} **Saldo atual:** ${number(balance)}`,
    `${v2.e('rocket')} **Na fila** (${label(state)} · ${state.initialized ? selected.length : openQuests(state).length}): +${number(queued)}`,
    `${v2.e('gift')} **Concluídas para coletar** (${collect.length}): +${number(collectOrbs)}`,
  ];

  if (collect.length) {
    lines.push('');

    for (const quest of collect.slice(0, 8)) {
      lines.push(`${v2.e('gift')} ${quest.name} — ${reward(quest)}`);
    }

    if (collect.length > 8) lines.push(`-# … e mais ${collect.length - 8}`);
  }

  lines.push('', `${v2.e('trophy')} **Projeção ao concluir tudo da fila e coletar:** **${number(projection)} Orbs**`);

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.green)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('coin')} Resumo de Orbs`),
      v2.text('-# Estimativa com base nas missões liberadas agora'),
    )
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addTextDisplayComponents(v2.text('-# Só recompensas em Orbs entram na soma (decorações e itens não). Se as concluídas já tiverem sido creditadas, o saldo atual já as inclui.'))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(
      v2.button({
        customId: 'aq:orbs:collect',
        label: collect.length ? `Coletar ${collect.length} recompensa(s)` : 'Nada para coletar',
        emoji: 'gift',
        style: ButtonStyle.Success,
        disabled: true,
      }),
      v2.button({ customId: 'aq:farm:start', label: 'Iniciar farm', emoji: 'rocket', style: ButtonStyle.Success }),
    ))
    .addActionRowComponents(v2.row(
      v2.button({ customId: 'aq:orbs:refresh', label: 'Atualizar', emoji: 'voltar', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:choose', label: 'Escolher missões', emoji: 'settings', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:orbs:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
    ));

  return v2.payload(container, { ephemeral: true });
}

function historyPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const stats = history.stats(current.account.id);

  if (!stats.entries.length) {
    return notice({
      title: `${v2.e('information')} Histórico vazio`,
      description: 'Quando você concluir missões, elas aparecem aqui.',
      accent: v2.ACCENT.dark,
    });
  }

  const total = stats.completed + stats.failed;
  const hours = Math.floor(stats.seconds / 3600);
  const minutes = Math.floor((stats.seconds % 3600) / 60);
  const lines = [
    `${v2.e('checkverde')} ${stats.completed} ${stats.completed === 1 ? 'concluída' : 'concluídas'} · ${v2.e('wrong')} ${stats.failed} ${stats.failed === 1 ? 'falha' : 'falhas'} · ${v2.e('chart')} ${total} no total`,
    `${v2.e('coin')} ${number(stats.orbs)} Orbs ganhos · ${v2.e('time')} ${hours}h ${minutes}min farmando`,
    '',
  ];

  for (const entry of stats.entries.slice(0, 8)) {
    const icon = entry.status === 'completed' ? 'checkverde' : entry.status === 'failed' ? 'wrong' : 'pause';
    const labelText = entry.status === 'completed' ? 'concluída' : entry.status === 'failed' ? 'falhou' : 'interrompida';
    const when = Math.floor(Date.parse(entry.at) / 1000);
    const item = entry.orbs > 0 ? `${number(entry.orbs)} Orbs` : (entry.reward ?? 'Sem recompensa');

    lines.push(`${v2.e(icon)} ${entry.name} — ${labelText}`);
    lines.push(`-# ${v2.e('gift')} ${item} · ${v2.e('clock')} ${longDuration(Math.round(entry.durationMs / 1000))} · <t:${when}:R>`);
  }

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.dark)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('clock')} Histórico de missões`),
      v2.text('-# Últimas missões e totais da sua conta'),
    )
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(v2.button({
      customId: 'aq:history:panel',
      label: 'Meu painel',
      emoji: 'user',
      style: ButtonStyle.Primary,
    })));

  return v2.payload(container, { ephemeral: true });
}

module.exports = {
  chooserPayload,
  group,
  historyPayload,
  missionsPayload,
  openChooser,
  openHistory,
  openMissions,
  openOrbs,
  orbsPayload,
  parallel,
  pick,
  startSelected,
};
