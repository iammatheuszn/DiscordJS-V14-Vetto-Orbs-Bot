'use strict';

const {
  ActivityType,
  OAuth2Scopes,
  PermissionFlagsBits,
  REST,
  Routes,
} = require('discord.js');

const { add } = require('../utils/add-emojis');

module.exports = {
  name: 'clientReady',
  once: true,

  async execute(client) {
    await add(client).catch((error) => console.warn(`[quest] emojis: ${error.message}`));

    client.user.setPresence({
      status: 'online',
      activities: [{ name: 'by TH - iammatheuszn', state: 'by TH - iammatheuszn', type: ActivityType.Custom }],
    });

    const rest = new REST({ version: '10' }).setToken(client.token);
    const route = client.config.guildId
      ? Routes.applicationGuildCommands(client.user.id, client.config.guildId)
      : Routes.applicationCommands(client.user.id);

    await rest.put(route, {
      body: [...client.commands.values()].map((command) => command.data.toJSON()),
    }).catch((error) => {
      if (error.code !== 50001) throw error;

      console.warn(`[quest] o bot nao esta no servidor ${client.config.guildId}.`);
    });

    const invite = client.generateInvite({
      scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
      permissions: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    });

    console.log(`[quest] online como ${client.user.username}`);
    console.log(`[quest] convite: ${invite}`);
  },
};
