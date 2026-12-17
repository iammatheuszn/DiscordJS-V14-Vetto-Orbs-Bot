'use strict';

const API = 'https://discord.com/api/v10';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function api(token, endpoint, { method = 'GET', body, timeout = 20000 } = {}) {
  let response;

  try {
    response = await fetch(`${API}${endpoint}`, {
      method,
      headers: {
        authorization: token,
        'user-agent': USER_AGENT,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    return { status: 0, ok: false, data: null, text: '' };
  }

  const text = await response.text().catch(() => '');
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  return { status: response.status, ok: response.ok, data, text };
}

function describe(status, data) {
  if (status === 0) return 'Não foi possível falar com a Discord agora. Tente novamente em instantes.';
  if (status === 401) return 'O token desta conta foi recusado. Remova a conta e adicione um token novo.';
  if (status === 403) return 'A conta não tem permissão para esta ação.';
  if (status === 404) return 'A Discord não encontrou este recurso (talvez ele não exista mais).';
  if (status === 429) {
    const seconds = Math.max(1, Math.ceil(Number(data?.retry_after) || 5));

    return `A Discord limitou as requisições. Tente de novo em ${seconds} segundo(s).`;
  }

  return `A Discord recusou a ação (HTTP ${status}).`;
}

module.exports = { api, describe };
