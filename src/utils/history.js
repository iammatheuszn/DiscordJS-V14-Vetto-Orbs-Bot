'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'db', 'history.json');
const LIMIT = 120;

function read() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));

    if (data && typeof data === 'object' && data.accounts && typeof data.accounts === 'object') return data;
  } catch {}

  return { accounts: {} };
}

function write(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
}

function entry(accountId) {
  const current = read().accounts[accountId];

  return {
    attempts: Math.max(0, Number(current?.attempts) || 0),
    completed: Math.max(0, Number(current?.completed) || 0),
    failed: Math.max(0, Number(current?.failed) || 0),
    orbs: Math.max(0, Number(current?.orbs) || 0),
    seconds: Math.max(0, Number(current?.seconds) || 0),
    entries: Array.isArray(current?.entries) ? current.entries : [],
  };
}

function attempt(accountId) {
  const data = read();
  const current = entry(accountId);

  current.attempts += 1;
  data.accounts[accountId] = { ...current, updatedAt: new Date().toISOString() };
  write(data);
}

function record(accountId, result) {
  const data = read();
  const current = entry(accountId);
  const status = result.status === 'done' ? 'completed' : result.status === 'failed' ? 'failed' : null;
  const duration = Math.max(0, Number(result.durationMs) || 0);
  const orbs = Math.max(0, Number(result.orbs) || 0);

  if (status === 'completed') {
    current.completed += 1;
    current.orbs += orbs;
  }

  if (status === 'failed') current.failed += 1;

  current.seconds += Math.round(duration / 1000);
  current.entries.push({
    id: result.id,
    name: result.name,
    status: result.status === 'done' ? 'completed' : result.status,
    reward: result.reward ?? null,
    orbs,
    durationMs: duration,
    error: result.error ?? null,
    at: new Date().toISOString(),
  });
  current.entries = current.entries.slice(-LIMIT);
  data.accounts[accountId] = { ...current, updatedAt: new Date().toISOString() };
  write(data);
}

function stats(accountId) {
  const current = entry(accountId);

  return {
    attempts: current.attempts,
    completed: current.completed,
    failed: current.failed,
    orbs: current.orbs,
    seconds: current.seconds,
    entries: [...current.entries].reverse(),
  };
}

module.exports = { attempt, record, stats };
