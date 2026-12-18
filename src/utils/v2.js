'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
} = require('discord.js');

const emojis = require('./emojis');

const V2 = MessageFlags.IsComponentsV2;
const ACCENT = {
  blue: 0x5865f2,
  green: 0x57f287,
  yellow: 0xfee75c,
  red: 0xed4245,
  dark: 0x2b2d31,
};

function text(content) {
  return new TextDisplayBuilder().setContent(content);
}

function divider({ large = false } = {}) {
  const builder = new SeparatorBuilder();

  if (large) builder.setSpacing(SeparatorSpacingSize.Large);

  return builder;
}

function row(...components) {
  return new ActionRowBuilder().addComponents(...components);
}

function button({ customId = null, label = '', emoji = null, style = ButtonStyle.Secondary, url = null, disabled = false }) {
  const builder = new ButtonBuilder().setStyle(style);
  const icon = emoji ? emojis.resolve(emoji) : null;

  if (url) builder.setURL(url);
  else builder.setCustomId(customId);

  if (label) builder.setLabel(label);
  if (icon) builder.setEmoji(icon);
  if (disabled) builder.setDisabled(true);
  if (!label && !icon) builder.setLabel('Abrir');

  return builder;
}

function file(name) {
  const source = path.join(__dirname, '..', 'assets', 'media', name);

  if (!fs.existsSync(source)) return null;

  return new AttachmentBuilder(source, { name });
}

function banner() {
  const attachment = file('quest_banner.webp');

  if (!attachment) return null;

  const gallery = new MediaGalleryBuilder().addItems(
    new MediaGalleryItemBuilder()
      .setURL('attachment://quest_banner.webp')
      .setDescription('Banner do Vetto Auto Quest'),
  );

  return { gallery, attachment };
}

function payload(container, { ephemeral = false, files = [] } = {}) {
  const list = (Array.isArray(files) ? files : [files]).filter(Boolean);

  return {
    components: [container],
    files: list,
    flags: V2 | (ephemeral ? MessageFlags.Ephemeral : 0),
    allowedMentions: { parse: [] },
  };
}

function plain(content, { ephemeral = true } = {}) {
  return {
    content,
    flags: ephemeral ? MessageFlags.Ephemeral : 0,
    allowedMentions: { parse: [] },
  };
}

function e(name) {
  return emojis.format(name);
}

module.exports = {
  ACCENT,
  V2,
  banner,
  button,
  divider,
  e,
  file,
  payload,
  plain,
  row,
  text,
};
