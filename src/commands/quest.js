'use strict';

const { InteractionContextType, SlashCommandBuilder } = require('discord.js');
const panel = require('../functions/panel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('quest')
    .setDescription('Envia o painel do Auto Quest.')
    .setContexts(InteractionContextType.Guild),
  execute: panel.executeQuest,
};
