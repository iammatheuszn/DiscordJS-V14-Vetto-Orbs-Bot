'use strict';

const {
  ButtonStyle,
  ContainerBuilder,
  ModalBuilder,
  SectionBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
} = require('discord.js');

const accounts = require('../utils/accounts-store');
const profileStore = require('../utils/profile');
const quests = require('../utils/quests');
const rest = require('../utils/rest');
const session = require('../utils/session');
const settings = require('../utils/settings');
const v2 = require('../utils/v2');
const { notice } = require('./panel');

const MODAL = 'aq:modal:token';
const TOKEN_FIELD = 'aq:modal:token:value';

function modal() {
  const input = new TextInputBuilder()
    .setCustomId(TOKEN_FIELD)
    .setLabel('Token')
    .setPlaceholder('Cole aqui. Fica criptografado e não aparece no chat.')
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(50)
    .setMaxLength(200)
    .setRequired(true);

  return new ModalBuilder()
    .setCustomId(MODAL)
    .setTitle('Adicionar conta — token')
    .addComponents(v2.row(input));
}

function accountSelect(userId, activeId) {
  const builder = new StringSelectMenuBuilder()
    .setCustomId('aq:account:pick')
    .setPlaceholder('Selecione uma conta')
    .setMinValues(1)
    .setMaxValues(1);

  for (const account of accounts.list(userId)) {
    builder.addOptions(new StringSelectMenuOptionBuilder()
      .setLabel(account.username.slice(0, 100))
      .setValue(account.id)
      .setEmoji(v2.e('user') ? { id: require('../utils/emojis').resolve('user').id, name: 'user' } : undefined)
      .setDefault(account.id === activeId));
  }

  return v2.row(builder);
}

function connectPayload(userId) {
  const state = session.view(userId);
  const list = accounts.list(userId);
  const current = list.find((account) => account.id === state.accountId) ?? list[0] ?? null;
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('user')} Conecte sua conta`),
      v2.text('Para começar, adicione a conta que deseja usar no **Clonar th quente**.'),
    )
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text([
      `${v2.e('information')} **Como funciona**`,
      '1. Clique em **Adicionar Conta** e informe o token no formulário privado.',
      '2. O nome da conta aparecerá aqui automaticamente.',
      '3. Selecione a conta para abrir suas ferramentas.',
    ].join('\n')))
    .addSeparatorComponents(v2.divider());

  if (current) {
    container
      .addTextDisplayComponents(v2.text([
        `${v2.e('checkverde')} **Conta ativa:** ${current.username}`,
        `-# ${list.length}/${accounts.MAX_ACCOUNTS} contas conectadas`,
      ].join('\n')))
      .addActionRowComponents(accountSelect(userId, current.id));
  } else {
    container.addTextDisplayComponents(v2.text('-# Nenhuma conta conectada ainda.'));
  }

  container.addActionRowComponents(v2.row(
    v2.button({
      customId: 'aq:account:add',
      label: 'Adicionar Conta',
      emoji: 'user',
      style: ButtonStyle.Primary,
    }),
    v2.button({
      customId: 'aq:account:remove',
      label: 'Remover Conta',
      emoji: 'wrong',
      style: ButtonStyle.Primary,
      disabled: !list.length,
    }),
    ...(current ? [v2.button({
      customId: 'aq:account:open',
      label: 'Abrir meu painel',
      emoji: 'chart',
      style: ButtonStyle.Primary,
    })] : []),
  ));

  return v2.payload(container, { ephemeral: true });
}

function successPayload(profile) {
  const created = profile.createdAt ? `<t:${Math.floor(profile.createdAt / 1000)}:D>` : 'data não informada';
  const name = String(profile.displayName ?? profile.username ?? 'Conta').replace(/[*_~`|\<>]/g, '');
  const section = new SectionBuilder()
    .addTextDisplayComponents(
      v2.text(`## ${name}`),
      v2.text([
        `${v2.e('user')} @${profile.username}`,
        `${v2.e('key')} ID: \`${profile.id}\``,
        `${v2.e('clock')} Conta criada ${created}`,
        `${v2.e('coin')} Orbs: **${Number(profile.orbs ?? 0).toLocaleString('pt-BR')}**`,
      ].join('\n')),
    )
    .setThumbnailAccessory(new ThumbnailBuilder()
      .setURL(profile.avatar)
      .setDescription('Imagem da conta'));

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.green)
    .addTextDisplayComponents(v2.text(`# ${v2.e('checkverde')} Conectado com sucesso`))
    .addSeparatorComponents(v2.divider())
    .addSectionComponents(section)
    .addSeparatorComponents(v2.divider())
    .addTextDisplayComponents(v2.text(`${v2.e('shield')} Token guardado **criptografado**. Ele não aparece no chat nem nos logs.`))
    .addActionRowComponents(v2.row(
      v2.button({
        customId: 'aq:success:panel',
        label: 'Abrir meu painel',
        emoji: 'chart',
        style: ButtonStyle.Primary,
      }),
      v2.button({
        customId: 'aq:success:start',
        label: 'Iniciar farm',
        emoji: 'rocket',
        style: ButtonStyle.Success,
      }),
      v2.button({
        customId: 'aq:success:accounts',
        label: 'Contas',
        emoji: 'user',
        style: ButtonStyle.Primary,
      }),
    ));

  return v2.payload(container, { ephemeral: true });
}

function removePayload(userId) {
  const list = accounts.list(userId);
  const select = new StringSelectMenuBuilder()
    .setCustomId('aq:remove:pick')
    .setPlaceholder('Qual conta remover?')
    .setMinValues(1)
    .setMaxValues(1);

  for (const account of list) {
    select.addOptions(new StringSelectMenuOptionBuilder()
      .setLabel(account.username.slice(0, 100))
      .setValue(account.id));
  }

  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.red)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('delete')} Remover conta`),
      v2.text('-# Escolha qual conta desconectar. O token dela será apagado.'),
    )
    .addSeparatorComponents(v2.divider());

  if (list.length) container.addActionRowComponents(v2.row(select));

  container.addActionRowComponents(v2.row(v2.button({
    customId: 'aq:account:back',
    label: 'Voltar',
    emoji: 'voltar',
    style: ButtonStyle.Primary,
  })));

  return v2.payload(container, { ephemeral: true });
}

function confirmRemovePayload(account) {
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.red)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('warn')} Remover **${account.username}**?`),
      v2.text('O token dessa conta será apagado do armazenamento. O histórico fica guardado.'),
    )
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(
      v2.button({
        customId: `aq:remove:confirm:${account.id}`,
        label: 'Confirmar remoção',
        emoji: 'delete',
        style: ButtonStyle.Danger,
      }),
      v2.button({
        customId: 'aq:remove:cancel',
        label: 'Cancelar',
        emoji: 'voltar',
        style: ButtonStyle.Primary,
      }),
    ));

  return v2.payload(container, { ephemeral: true });
}

async function open(interaction) {
  const state = session.view(interaction.user.id);

  session.active(interaction.user.id);
  await session.update(interaction, state, connectPayload(interaction.user.id), () => connectPayload(interaction.user.id), {
    screen: 'accounts',
  });
}

async function openRemove(interaction) {
  const state = session.view(interaction.user.id);

  if (!accounts.list(interaction.user.id).length) return open(interaction);

  await session.update(interaction, state, removePayload(interaction.user.id), () => removePayload(interaction.user.id), {
    screen: 'remove',
  });
}

async function submit(interaction) {
  const state = session.view(interaction.user.id);
  const value = interaction.fields.getTextInputValue(TOKEN_FIELD).trim();

  if (value.length < 50 || value.length > 200 || /\s/.test(value)) {
    return session.modal(interaction, state, notice({
      title: `${v2.e('wrong')} Token com formato inválido`,
      description: 'Confira se copiou o token inteiro.',
      accent: v2.ACCENT.red,
    }), null, { screen: 'invalid' });
  }

  const me = await rest.api(value, '/users/@me');

  if (!me.ok || !me.data?.id || me.data.bot) {
    return session.modal(interaction, state, notice({
      title: `${v2.e('wrong')} Token com formato inválido`,
      description: 'Confira se copiou o token inteiro.',
      accent: v2.ACCENT.red,
    }), null, { screen: 'invalid' });
  }

  const saved = accounts.save(
    { id: interaction.user.id, username: interaction.user.username },
    { id: me.data.id, username: me.data.username },
    value,
  );

  if (!saved) {
    return session.modal(interaction, state, notice({
      title: `${v2.e('wrong')} Limite de contas`,
      description: `Esta conta já está no limite de ${accounts.MAX_ACCOUNTS} contas salvas.`,
      accent: v2.ACCENT.red,
    }), null, { screen: 'limit' });
  }

  const profile = await profileStore.profile(value);

  if (!profile) {
    return session.modal(interaction, state, notice({
      title: `${v2.e('wrong')} Token com formato inválido`,
      description: 'Confira se copiou o token inteiro.',
      accent: v2.ACCENT.red,
    }), null, { screen: 'invalid' });
  }

  settings.setActive(interaction.user.id, profile.id);
  session.resetAccount(state, profile.id);
  session.setProfile(state, profile);

  return session.modal(interaction, state, successPayload(profile), () => successPayload(profile), {
    screen: 'success',
  });
}

async function pick(interaction) {
  const state = session.view(interaction.user.id);
  const id = interaction.values[0];
  const account = accounts.list(interaction.user.id).find((item) => item.id === id);

  if (!account) return open(interaction);

  settings.setActive(interaction.user.id, id);
  session.resetAccount(state, id);

  await session.update(interaction, state, connectPayload(interaction.user.id), () => connectPayload(interaction.user.id), {
    screen: 'accounts',
  });
}

async function pickRemove(interaction) {
  const state = session.view(interaction.user.id);
  const id = interaction.values[0];
  const account = accounts.list(interaction.user.id).find((item) => item.id === id);

  if (!account) return openRemove(interaction);

  await session.update(interaction, state, confirmRemovePayload(account), null, { screen: 'remove-confirm' });
}

async function confirmRemove(interaction, id) {
  const state = session.view(interaction.user.id);
  const account = accounts.list(interaction.user.id).find((item) => item.id === id);

  if (!account) return open(interaction);

  const activeId = settings.active(interaction.user.id);

  quests.stop(account.id);
  accounts.remove(interaction.user.id, account.id);

  const remaining = accounts.list(interaction.user.id);

  if (!remaining.length) {
    settings.setActive(interaction.user.id, null);
    state.accountId = null;
    return open(interaction);
  }

  const next = remaining.find((item) => item.id === activeId) ?? remaining[0];

  settings.setActive(interaction.user.id, next.id);
  session.resetAccount(state, next.id);

  await session.update(interaction, state, connectPayload(interaction.user.id), () => connectPayload(interaction.user.id), {
    screen: 'accounts',
  });
}

async function stateOf(interaction) {
  const state = session.view(interaction.user.id);
  const current = session.active(interaction.user.id);

  return { state, current };
}

module.exports = {
  MODAL,
  confirmRemove,
  connectPayload,
  successPayload,
  open,
  openRemove,
  pick,
  pickRemove,
  modal,
  stateOf,
  submit,
};
