'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_ACCOUNTS = 5;

function createStore(directory) {
  const file = path.join(directory, 'accounts.json');
  const keyFile = path.join(directory, 'accounts.key');

  function read() {
    let data;

    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return { version: 1, accounts: [] };
      throw error;
    }

    if (data?.version !== 1 || !Array.isArray(data.accounts)
      || data.accounts.some((account) => !account
        || !['id', 'username', 'addedById', 'addedByUsername', 'addedAt'].every((field) => typeof account[field] === 'string')
        || account.token?.algorithm !== 'aes-256-gcm'
        || !['iv', 'tag', 'ciphertext'].every((field) => typeof account.token[field] === 'string'))) {
      throw new Error('Banco de contas inválido. Os dados existentes não foram alterados.');
    }

    return data;
  }

  function key(data) {
    let value;

    try {
      value = fs.readFileSync(keyFile);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if (data.accounts.length) throw new Error('Chave de criptografia das contas não encontrada.');

      fs.mkdirSync(directory, { recursive: true });
      value = crypto.randomBytes(32);

      try {
        fs.writeFileSync(keyFile, value, { flag: 'wx', mode: 0o600 });
      } catch (writeError) {
        if (writeError.code !== 'EEXIST') throw writeError;
        value = fs.readFileSync(keyFile);
      }
    }

    if (value.length !== 32) throw new Error('Chave de criptografia das contas inválida.');

    return value;
  }

  function write(data) {
    fs.mkdirSync(directory, { recursive: true });
    const temporary = `${file}.${crypto.randomBytes(8).toString('hex')}.tmp`;

    fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx', mode: 0o600 });

    try {
      fs.renameSync(temporary, file);
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    }
  }

  function seal(data, aad, value) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key(data), iv);
    cipher.setAAD(Buffer.from(aad));
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);

    return {
      algorithm: 'aes-256-gcm',
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      ciphertext: ciphertext.toString('base64'),
    };
  }

  function open(data, aad, sealed) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(data), Buffer.from(sealed.iv, 'base64'));
    decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(Buffer.from(sealed.tag, 'base64'));

    return Buffer.concat([
      decipher.update(Buffer.from(sealed.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }

  function list(userId) {
    return read().accounts
      .filter((account) => account.addedById === userId)
      .map(({ id, username }) => ({ id, username }));
  }

  function every() {
    return read().accounts.map(({ id, username, addedById, addedByUsername }) => ({
      id,
      username,
      addedById,
      addedByUsername,
    }));
  }

  function save(user, account, token) {
    if (!user?.id || !user.username || !account?.id || !account.username || typeof token !== 'string' || !token) {
      throw new Error('Dados da conta incompletos.');
    }

    const data = read();
    const index = data.accounts.findIndex((item) => item.addedById === user.id && item.id === account.id);

    if (index === -1 && data.accounts.filter((item) => item.addedById === user.id).length >= MAX_ACCOUNTS) {
      return false;
    }

    const record = {
      ...(index === -1 ? {} : data.accounts[index]),
      token: seal(data, `${user.id}:${account.id}`, token),
      addedByUsername: user.username,
      addedById: user.id,
      username: account.username,
      id: account.id,
      addedAt: index === -1 ? new Date().toISOString() : data.accounts[index].addedAt,
    };

    if (index === -1) data.accounts.push(record);
    else data.accounts[index] = record;

    write(data);
    return true;
  }

  function getToken(userId, accountId) {
    const data = read();
    const account = data.accounts.find((item) => item.addedById === userId && item.id === accountId);

    if (!account) return null;

    return open(data, `${userId}:${accountId}`, account.token);
  }

  function remove(userId, accountId) {
    const data = read();
    const remaining = data.accounts.filter((account) => account.addedById !== userId || account.id !== accountId);

    if (remaining.length === data.accounts.length) return false;

    write({ ...data, accounts: remaining });
    return true;
  }

  function rename(accountId, username) {
    if (!username || typeof username !== 'string') return false;

    const data = read();
    let changed = false;

    for (const account of data.accounts) {
      if (account.id !== accountId || account.username === username) continue;

      account.username = username;
      changed = true;
    }

    if (!changed) return false;

    write(data);
    return true;
  }

  return { list, every, save, getToken, remove, rename };
}

module.exports = { MAX_ACCOUNTS, ...createStore(path.join(__dirname, '..', 'db')) };
