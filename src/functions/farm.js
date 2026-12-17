'use strict';

const {
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  ThumbnailBuilder,
} = require('discord.js');

const logger = require('../utils/logger');
const profileStore = require('../utils/profile');
const quests = require('../utils/quests');
const session = require('../utils/session');
const v2 = require('../utils/v2');
const { noAccountPayload, notice } = require('./panel');

function number(value) {
  return Number(value ?? 0).toLocaleString('pt-BR');
}

function clock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;

  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function bar(value, total, size = 20) {
  const ratio = total > 0 ? Math.max(0, Math.min(1, Number(value) / Number(total))) : 0;
  const full = Math.round(ratio * size);

  return `${'█'.repeat(full)}${'░'.repeat(size - full)}`;
}

function percent(value, total) {
  if (!total) return 0;

  return Math.max(0, Math.min(100, Math.round((Number(value) / Number(total)) * 100)));
}

function truncate(value, size = 30) {
  const text = String(value ?? '');

  return text.length > size ? text.slice(0, size) : text;
}

function reward(quest) {
  if (Number(quest.orbs) > 0) return `${number(quest.orbs)} Orbs`;
  if (quest.reward) return quest.reward;

  return 'Recompensa não informada';
}

function selectionLabel(view) {
  const open = view.quests.filter((quest) => !quest.completed && quest.progress < quest.target);
  const selected = open.filter((quest) => view.selected.has(quest.id));

  if (!view.initialized || selected.length === open.length) return 'Todas';
  if (!selected.length) return 'Nenhuma';
  if (selected.every((quest) => quest.kind === 'video') && selected.length === open.filter((q) => q.kind === 'video').length) return 'Vídeos';
  if (selected.every((quest) => quest.kind === 'game') && selected.length === open.filter((q) => q.kind === 'game').length) return 'Jogos';

  return `Personalizada (${selected.length})`;
}

function accountBlock(profile, account) {
  const created = profile?.createdAt ? `<t:${Math.floor(profile.createdAt / 1000)}:D>` : 'data não informada';

  return [
    `## ${String(profile?.displayName ?? profile?.username ?? account.username).replace(/[*_~`|\<>]/g, '')}`,
    `${v2.e('user')} @${profile?.username ?? account.username}`,
    `${v2.e('key')} ID: \`${account.id}\``,
    `${v2.e('clock')} Conta criada ${created}`,
    `${v2.e('coin')} Orbs: **${number(profile?.orbs ?? 0)}**`,
  ].join('\n');
}

async function dashboardPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const profile = await session.profile(state, () => profileStore.profile(current.token));
  const run = quests.status(current.account.id);
  const live = Boolean(run?.active);
  const section = new SectionBuilder()
    .addTextDisplayComponents(v2.text(accountBlock(profile, current.account)))
    .setThumbnailAccessory(new ThumbnailBuilder()
      .setURL(profile?.avatar ?? 'https://cdn.discordapp.com/embed/avatars/0.png')
      .setDescription('Imagem da conta'));

  const lines = [
    `${v2.e('sparkles')} **Status:** ${live ? `${v2.e('fire')} Farm em andamento` : `${v2.e('checkverde')} Pronto para farmar`}`,
    `${v2.e('settings')} **Seleção:** ${selectionLabel(state)}`,
  ];

  if (live) {
    lines.push(`${v2.e('trophy')} **Resumo:** ${run.completed} concluídas · ${v2.e('coin')} ${number(run.sessionOrbs)} Orbs ganhos`);
  }

  const first = live
    ? v2.row(
      v2.button({ customId: 'aq:farm:stop', label: 'Parar', emoji: 'wrong', style: ButtonStyle.Danger }),
      v2.button({ customId: 'aq:quests:choose', label: 'Escolher missões', emoji: 'settings', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:orbs', label: 'Orbs', emoji: 'coin', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:missions', label: 'Missões', emoji: 'chart', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:history', label: 'Histórico', emoji: 'clock', style: ButtonStyle.Primary }),
    )
    : v2.row(
      v2.button({ customId: 'aq:farm:start', label: 'Iniciar farm', emoji: 'rocket', style: ButtonStyle.Success }),
      v2.button({ customId: 'aq:quests:choose', label: 'Escolher missões', emoji: 'settings', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:orbs', label: 'Orbs', emoji: 'coin', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:missions', label: 'Missões', emoji: 'chart', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:quests:history', label: 'Histórico', emoji: 'clock', style: ButtonStyle.Primary }),
    );

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('user')} Meu painel`),
      v2.text('-# Controle seu farm e acompanhe seu progresso'),
    )
    .addSeparatorComponents(v2.divider())
    .addSectionComponents(section)
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(first)
    .addActionRowComponents(v2.row(
      v2.button({ customId: 'aq:dashboard:refresh', label: 'Atualizar', emoji: 'voltar', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:dashboard:switch', label: 'Trocar conta', emoji: 'user', style: ButtonStyle.Primary }),
    ));

  return v2.payload(container, { ephemeral: true });
}

async function openDashboard(interaction) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) {
    if (interaction.message?.flags?.has(64) || interaction.deferred) {
      return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });
    }

    return session.reply(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });
  }

  const run = quests.status(current.account.id);
  const live = Boolean(run?.active);
  const renderer = () => dashboardPayload(userId);

  if (interaction.message?.flags?.has(64)) {
    if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

    return session.update(interaction, state, await renderer(), renderer, { live, screen: 'dashboard' });
  }

  return session.deferred(interaction, state, renderer, renderer, { live, screen: 'dashboard' });
}

async function startFarm(interaction, { restart = false } = {}) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) {
    return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });
  }

  const running = quests.status(current.account.id);

  if (running?.active) {
    return session.update(interaction, state, runningPayload(userId), () => runningPayload(userId), {
      live: true,
      screen: 'running',
    });
  }

  state.fetching = true;
  state.cancelStart = false;
  state.stoppingUntil = 0;

  await session.update(interaction, state, runningPayload(userId), () => runningPayload(userId), {
    live: true,
    screen: 'running',
  });

  try {
    const data = await quests.list(current.token);

    if (state.cancelStart) {
      state.cancelStart = false;
      state.fetching = false;
      session.stopTicker(state);

      return state.message?.edit(notice({
        title: `${v2.e('information')} Farm cancelado`,
        description: 'A conta não foi validada porque você parou antes do início.',
        accent: v2.ACCENT.yellow,
      }));
    }

    state.quests = data.quests;
    state.fetchedAt = Date.now();

    if (data.blocked) {
      throw new Error(`Esta conta está com missões suspensas até ${new Date(data.blocked).toLocaleDateString('pt-BR')}.`);
    }

    const open = data.quests.filter((quest) => !quest.completed && quest.progress < quest.target);
    let queue;

    if (!state.initialized || restart) {
      state.selected = new Set(open.map((quest) => quest.id));
      state.initialized = true;
      queue = open;
    } else {
      queue = open.filter((quest) => state.selected.has(quest.id));
    }

    if (!queue.length) {
      state.fetching = false;
      session.stopTicker(state);

      return state.message?.edit(notice({
        title: `${v2.e('wrong')} Nenhuma missão selecionada`,
        description: 'Abra **Escolher missões** e marque o que deseja farmar.',
        accent: v2.ACCENT.red,
      }));
    }

    const snapshot = quests.start({
      userId,
      accountId: current.account.id,
      queue,
      parallel: state.parallel,
      selectionLabel: selectionLabel(state),
      onLog: (item) => {
        if (!/failed/i.test(item.text)) return;

        logger.send(interaction.client, interaction.guildId, `@${current.account.username} · ${item.text}`);
      },
      onFinish: (value) => {
        state.final = value;
        logger.send(interaction.client, interaction.guildId, [
          `Farm finalizado · @${current.account.username}`,
          `${value.completed}/${value.total} concluídas · ${number(value.sessionOrbs)} Orbs nesta sessão`,
          value.error ? value.error : null,
        ].filter(Boolean).join('\n'));
        if (state.stoppingUntil > Date.now()) return;
        session.stopTicker(state);
        finalPayload(userId).then((payload) => state.message?.edit(payload)).catch(() => {});
      },
    });

    state.fetching = false;
    state.final = snapshot;
    state.message?.edit(await runningPayload(userId)).catch(() => {});

    logger.send(interaction.client, interaction.guildId, [
      `Farm iniciado · @${current.account.username}`,
      `${queue.length} missões · ${state.parallel}x`,
    ].join('\n'));
  } catch (error) {
    state.fetching = false;
    session.stopTicker(state);

    return state.message?.edit(notice({
      title: `${v2.e('wrong')} Não foi possível iniciar`,
      description: error.message,
      accent: v2.ACCENT.red,
    }));
  }
}

async function stopFarm(interaction) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return openDashboard(interaction);

  if (state.fetching) {
    state.cancelStart = true;
    state.fetching = false;
    session.stopTicker(state);

    return session.update(interaction, state, notice({
      title: `${v2.e('information')} Farm cancelado`,
      description: 'A conta não foi validada porque você parou antes do início.',
      accent: v2.ACCENT.yellow,
    }), null, { screen: 'cancel' });
  }

  const run = quests.status(current.account.id);

  if (!run?.active) {
    if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

    return session.update(interaction, state, await finalPayload(userId), null, { screen: 'final' });
  }

  state.stoppingUntil = Date.now() + 3000;
  quests.stop(current.account.id);

  await session.update(interaction, state, runningPayload(userId), () => runningPayload(userId), {
    live: true,
    screen: 'stopping',
  });

  setTimeout(async () => {
    state.final = quests.status(current.account.id);
    state.stoppingUntil = 0;
    session.stopTicker(state);

    if (state.message) {
      await state.message.edit(await finalPayload(userId)).catch(() => {});
    }
  }, 3000);
}

function runningPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);
  const run = current ? quests.status(current.account.id) : null;

  if (!run || state.fetching) {
    const container = new ContainerBuilder()
      .setAccentColor(v2.ACCENT.dark)
      .addTextDisplayComponents(v2.text(`# ${v2.e('fire')} Farm em andamento`))
      .addSeparatorComponents(v2.divider())
      .addTextDisplayComponents(v2.text(`${v2.e('time')} Validando a conta e buscando missões…`))
      .addSeparatorComponents(v2.divider())
      .addActionRowComponents(v2.row(
        v2.button({ customId: 'aq:farm:stop', label: 'Parar', emoji: 'wrong', style: ButtonStyle.Danger }),
        v2.button({ customId: 'aq:running:refresh', label: 'Atualizar', emoji: 'voltar', style: ButtonStyle.Primary }),
        v2.button({ customId: 'aq:running:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
      ));

    return v2.payload(container, { ephemeral: true });
  }

  const elapsed = Math.max(0, Math.floor(((run.finishedAt ?? Date.now()) - run.startedAt) / 1000));
  const stopping = run.stopping || state.stoppingUntil > Date.now();
  const lines = [
    `${v2.e('settings')} **Seleção:** ${run.selectionLabel ?? selectionLabel(state)} · ${v2.e('fire')} **${run.parallel} em paralelo**`,
    `${v2.e('chart')} **Missões:** ${run.completed}/${run.total} concluídas · ${v2.e('clock')} **Tempo:** ${clock(elapsed)} ${bar(run.completed, run.total)} ${percent(run.completed, run.total)}%`,
  ];

  if (stopping) lines.push(`**Parando...**`);

  const active = run.activeQuests.slice(0, 8);

  if (active.length) {
    lines.push('', `${v2.e('fire')} **${run.activeQuests.length} ${run.activeQuests.length === 1 ? 'missão ativa' : 'missões ativas'} agora**`);
    for (const quest of active) {
      const value = Math.min(quest.progress, quest.target);
      const pct = percent(value, quest.target);
      const remaining = Math.max(0, quest.target - value);

      lines.push(`${v2.e(quest.kind === 'video' ? 'play' : 'controller')} ${truncate(quest.name, 30)} · ${bar(pct, 100, 8)} ${pct}% · ${clock(remaining)}`);
    }

    if (run.activeQuests.length > active.length) lines.push(`… e mais ${run.activeQuests.length - active.length} em andamento`);
  }

  const logs = run.logs.slice(-8);

  if (logs.length) {
    lines.push('', ...logs.map((item) => {
      const at = new Date(item.at).toLocaleTimeString('pt-BR', { hour12: false });

      return `-# ${at} ${item.text}`;
    }));
  }

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.dark)
    .addTextDisplayComponents(v2.text(`# ${v2.e('fire')} Farm em andamento`))
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(
      v2.button({ customId: 'aq:farm:stop', label: 'Parar', emoji: 'wrong', style: ButtonStyle.Danger }),
      v2.button({ customId: 'aq:running:refresh', label: 'Atualizar', emoji: 'voltar', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:running:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
    ));

  return v2.payload(container, { ephemeral: true });
}

async function finalPayload(userId) {
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return noAccountPayload();

  const run = state.final ?? quests.status(current.account.id);

  if (!run) return noAccountPayload();

  const profile = (await session.profile(state, () => profileStore.profile(current.token), true)) ?? state.profile;
  const elapsed = Math.max(0, Math.floor(((run.finishedAt ?? Date.now()) - run.startedAt) / 1000));
  const results = run.results.slice(-14);
  const lines = [
    `${v2.e('settings')} **Seleção:** ${run.selectionLabel ?? selectionLabel(state)} · ${v2.e('fire')} **${run.parallel} em paralelo**`,
    `${v2.e('chart')} **Missões:** ${run.completed}/${run.total} concluídas · ${v2.e('clock')} **Tempo:** ${clock(elapsed)} ${bar(run.completed, run.total)} ${percent(run.completed, run.total)}%`,
  ];

  if (results.length) {
    lines.push('');

    for (const result of results) {
      const icon = result.status === 'done' ? 'checkverde' : result.status === 'failed' ? 'wrong' : 'pause';
      const label = result.status === 'done' ? 'concluída' : result.status === 'failed' ? `falhou (${result.error})` : 'interrompida';

      lines.push(`${v2.e(icon)} ${result.name} — ${label}`);
    }
  }

  const logs = run.logs.slice(-8);

  if (logs.length) {
    lines.push('', ...logs.map((item) => {
      const at = new Date(item.at).toLocaleTimeString('pt-BR', { hour12: false });

      return `-# ${at} ${item.text}`;
    }));
  }

  lines.push('', `${v2.e('coin')} **Saldo de Orbs:** ${number(profile?.orbs ?? 0)} (+${number(run.sessionOrbs)} nesta sessão)`);

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.dark)
    .addTextDisplayComponents(v2.text(`# ${v2.e('trophy')} Farm finalizado`))
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(lines.join('\n')))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(
      v2.button({ customId: 'aq:farm:restart', label: 'Iniciar de novo', emoji: 'rocket', style: ButtonStyle.Success }),
      v2.button({ customId: 'aq:final:refresh', label: 'Atualizar', emoji: 'voltar', style: ButtonStyle.Primary }),
      v2.button({ customId: 'aq:final:panel', label: 'Meu painel', emoji: 'user', style: ButtonStyle.Primary }),
    ));

  return v2.payload(container, { ephemeral: true });
}

async function openRunning(interaction) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  const run = quests.status(current.account.id);

  if (!run) return openDashboard(interaction);

  if (!run.active) {
    state.final = run;

    if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

    return session.update(interaction, state, await finalPayload(userId), null, { screen: 'final' });
  }

  return session.update(interaction, state, runningPayload(userId), () => runningPayload(userId), {
    live: true,
    screen: 'running',
  });
}

async function refreshFinal(interaction) {
  const userId = interaction.user.id;
  const state = session.view(userId);
  const current = session.active(userId);

  if (!current) return session.update(interaction, state, noAccountPayload(), null, { screen: 'noaccount' });

  state.final = quests.status(current.account.id) ?? state.final;

  if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

  return session.update(interaction, state, await finalPayload(userId), null, { screen: 'final' });
}

module.exports = {
  dashboardPayload,
  finalPayload,
  openDashboard,
  openRunning,
  refreshFinal,
  runningPayload,
  startFarm,
  stopFarm,
};
