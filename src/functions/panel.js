'use strict';

const {
  ButtonStyle,
  ContainerBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const v2 = require('../utils/v2');

function panelPayload() {
  const media = v2.banner();
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.blue)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('trophy')} Painel Autoquest`),
      v2.text('Farm automático de missões de Orbs, direto pelo Discord.'),
    )
    .addSeparatorComponents(v2.divider());

  if (media) container.addMediaGalleryComponents(media.gallery);

  container
    .addSeparatorComponents(v2.divider({ large: true }))
    .addTextDisplayComponents(v2.text([
      `${v2.e('key')} **1.** Clique em **Login** e informe seu token`,
      `${v2.e('chart')} **2.** Abra o **Meu painel** para ver missões e saldo`,
      `${v2.e('rocket')} **3.** Toque em **Iniciar** e acompanhe o progresso ao vivo`,
      '',
      `${v2.e('shield')} Seu token é guardado **criptografado** e nunca aparece no chat.`,
    ].join('\n')))
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(
      v2.button({
        customId: 'aq:panel:connect',
        label: 'Conectar conta',
        emoji: 'user',
        style: ButtonStyle.Primary,
      }),
      v2.button({
        customId: 'aq:panel:me',
        label: 'Meu painel',
        emoji: 'chart',
        style: ButtonStyle.Primary,
      }),
    ))
    .addTextDisplayComponents(v2.text('-# Progresso ao vivo · histórico de missões · token criptografado'));

  return v2.payload(container, { files: media ? [media.attachment] : [] });
}

function noAccountPayload() {
  const container = new ContainerBuilder()
    .setAccentColor(v2.ACCENT.yellow)
    .addTextDisplayComponents(
      v2.text(`# ${v2.e('lock')} Conecte uma conta primeiro`),
      v2.text('Você ainda não adicionou nenhuma conta.'),
    )
    .addSeparatorComponents(v2.divider())
    .addActionRowComponents(v2.row(v2.button({
      customId: 'aq:account:add',
      label: 'Adicionar Conta',
      emoji: 'user',
      style: ButtonStyle.Primary,
    })));

  return v2.payload(container, { ephemeral: true });
}

function notice({ title, description = '', accent = v2.ACCENT.blue, extra = '', ephemeral = true }) {
  const container = new ContainerBuilder().setAccentColor(accent);

  if (title) container.addTextDisplayComponents(v2.text(`# ${title}`));
  if (description) container.addTextDisplayComponents(v2.text(description));
  if (extra) container.addTextDisplayComponents(v2.text(extra));

  return v2.payload(container, { ephemeral });
}

async function denied(interaction) {
  return interaction.reply(v2.plain('❌ Apenas o owner pode usar este comando.'));
}

async function executeQuest(interaction) {
  if (interaction.user.id !== interaction.client.config.ownerId) return denied(interaction);

  const missing = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles]
    .some((permission) => !interaction.appPermissions?.has(permission));

  if (missing) {
    return interaction.reply(notice({
      title: `${v2.e('wrong')} Permissão insuficiente`,
      description: `Preciso de **Enviar mensagens** e **Anexar arquivos** em ${interaction.channel}.`,
      accent: v2.ACCENT.red,
    }));
  }

  return interaction.reply(panelPayload());
}

module.exports = { executeQuest, noAccountPayload, notice, panelPayload };
