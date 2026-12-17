'use strict';

const { InteractionContextType, SlashCommandBuilder } = require('discord.js');
const config = require('../functions/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Configura o canal de logs.')
    .setContexts(InteractionContextType.Guild),
  execute: config.execute,
};
