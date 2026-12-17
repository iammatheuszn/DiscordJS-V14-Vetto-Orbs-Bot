'use strict';

const {
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
} = require('discord.js');

const session = require('../utils/session');
const settings = require('../utils/settings');
const v2 = require('../utils/v2');

const SELECT = 'aq:config:channel';

function payload(guildId, { notice = '' } = {}) {
  const channelId = settings.logChannel(guildId);
  const select = new ChannelSelectMenuBuilder()
    .setCustomId(SELECT)
    .setPlaceholder('Canal de logs')
    .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    .setMinValues(1)
    .setMaxValues(1);
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('settings')} Configurações`),
      v2.text('Escolha o canal onde o bot registra os logs do farm.'),
      v2.text(channelId ? `**Canal atual:** <#${channelId}>` : '**Canal atual:** nenhum canal selecionado.'),
    )
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(select));

  if (notice) container.addTextDisplayComponents(v2.text(`-# ${notice}`));

  return v2.payload(container, { ephemeral: true });
}

async function execute(interaction) {
  if (interaction.user.id !== interaction.client.config.ownerId) {
    return interaction.reply(v2.plain('❌ Apenas o owner pode usar este comando.'));
  }

  if (!interaction.guildId) {
    return interaction.reply(v2.plain('❌ Use este comando dentro de um servidor.'));
  }

  return interaction.reply(payload(interaction.guildId));
}

async function select(interaction) {
  const state = session.view(interaction.user.id);
  const channelId = interaction.values[0];

  settings.setLogChannel(interaction.guildId, channelId);

  return session.update(interaction, state, payload(interaction.guildId, {
    notice: `Canal de logs atualizado para <#${channelId}>.`,
  }), () => payload(interaction.guildId), { screen: 'config' });
}

module.exports = { SELECT, execute, payload, select };
