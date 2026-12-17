'use strict';

const settings = require('./settings');

async function send(client, guildId, content) {
  if (!client || !guildId || !content) return false;

  const channelId = settings.logChannel(guildId);

  if (!channelId) return false;

  try {
    const channel = await client.channels.fetch(channelId);

    if (!channel?.isTextBased?.()) return false;

    await channel.send({
      content: String(content).slice(0, 1900),
      allowedMentions: { parse: [] },
    });

    return true;
  } catch {
    return false;
  }
}

module.exports = { send };
