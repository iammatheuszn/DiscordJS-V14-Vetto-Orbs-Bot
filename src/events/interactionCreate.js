'use strict';

const accounts = require('../functions/accounts');
const config = require('../functions/config');
const farm = require('../functions/farm');
const questsUi = require('../functions/quests-ui');
const v2 = require('../utils/v2');
const { notice } = require('../functions/panel');

const closed = new Set([10062, 40060]);

async function fail(interaction, error) {
  if (closed.has(error?.code)) return;

  console.error(error);

  const payload = notice({
    title: `${v2.e('wrong')} Algo deu errado`,
    description: 'Tente novamente em instantes.',
    accent: v2.ACCENT.red,
  });

  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function button(interaction) {
  const id = interaction.customId;

  if (id === 'aq:panel:connect') return interaction.showModal(accounts.modal());
  if (id === 'aq:panel:me') return farm.openDashboard(interaction);

  if (id === 'aq:account:add') return interaction.showModal(accounts.modal());
  if (id === 'aq:account:remove') return accounts.openRemove(interaction);
  if (id === 'aq:account:back') return accounts.open(interaction);
  if (id === 'aq:account:open') return farm.openDashboard(interaction);

  if (id === 'aq:remove:cancel') return accounts.openRemove(interaction);
  if (id.startsWith('aq:remove:confirm:')) return accounts.confirmRemove(interaction, id.split(':').at(-1));

  if (id === 'aq:success:panel') return farm.openDashboard(interaction);
  if (id === 'aq:success:start') return farm.startFarm(interaction);
  if (id === 'aq:success:accounts') return accounts.open(interaction);

  if (id === 'aq:farm:start') return farm.startFarm(interaction);
  if (id === 'aq:farm:restart') return farm.startFarm(interaction, { restart: true });
  if (id === 'aq:farm:stop') return farm.stopFarm(interaction);

  if (id === 'aq:dashboard:refresh') return farm.openDashboard(interaction);
  if (id === 'aq:dashboard:switch') return accounts.open(interaction);

  if (id === 'aq:quests:choose') return questsUi.openChooser(interaction);
  if (id === 'aq:quests:missions') return questsUi.openMissions(interaction);
  if (id === 'aq:quests:orbs') return questsUi.openOrbs(interaction);
  if (id === 'aq:quests:history') return questsUi.openHistory(interaction);
  if (id === 'aq:quests:start') return questsUi.startSelected(interaction);

  if (id.startsWith('aq:group:')) return questsUi.group(interaction, id.split(':').at(-1));
  if (id.startsWith('aq:parallel:')) return questsUi.parallel(interaction, id.split(':').at(-1));

  if (id === 'aq:chooser:refresh') return questsUi.openChooser(interaction, { force: true });
  if (id === 'aq:chooser:running') return farm.openRunning(interaction);
  if (id === 'aq:chooser:panel') return farm.openDashboard(interaction);

  if (id === 'aq:running:refresh') return farm.openRunning(interaction);
  if (id === 'aq:running:panel') return farm.openDashboard(interaction);

  if (id === 'aq:final:refresh') return farm.refreshFinal(interaction);
  if (id === 'aq:final:panel') return farm.openDashboard(interaction);

  if (id === 'aq:orbs:refresh') return questsUi.openOrbs(interaction, { force: true });
  if (id === 'aq:orbs:panel') return farm.openDashboard(interaction);

  if (id === 'aq:missions:panel') return farm.openDashboard(interaction);
  if (id === 'aq:history:panel') return farm.openDashboard(interaction);

  return interaction.reply(notice({
    title: `${v2.e('information')} Componente expirado`,
    description: 'Use `/quest` para abrir o painel novamente.',
    accent: v2.ACCENT.yellow,
  }));
}

async function select(interaction) {
  const id = interaction.customId;

  if (id === 'aq:account:pick') return accounts.pick(interaction);
  if (id === 'aq:remove:pick') return accounts.pickRemove(interaction);
  if (id === 'aq:quests:pick') return questsUi.pick(interaction);
  if (id === config.SELECT) return config.select(interaction);

  return interaction.reply(notice({
    title: `${v2.e('information')} Componente expirado`,
    description: 'Use `/quest` para abrir o painel novamente.',
    accent: v2.ACCENT.yellow,
  }));
}

module.exports = {
  name: 'interactionCreate',

  async execute(interaction) {
    try {
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);

        if (command) await command.execute(interaction);

        return;
      }

      if (interaction.isButton()) await button(interaction);
      else if (interaction.isAnySelectMenu()) await select(interaction);
      else if (interaction.isModalSubmit() && interaction.customId === accounts.MODAL) {
        await accounts.submit(interaction);
      }
    } catch (error) {
      await fail(interaction, error);
    }
  },
};
