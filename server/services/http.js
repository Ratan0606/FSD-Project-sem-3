const { HttpError } = require('../errors');

async function requestJson(url, { method = 'GET', headers = {}, body } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000)
    });
  } catch (err) {
    console.error('Gateway request failed:', url, err.message);
    throw new HttpError(502, 'Payment gateway is unreachable. Please try again.');
  }
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (_) { /* leave empty */ }
  if (!res.ok) {
    console.error('Gateway error', res.status, url, text.slice(0, 500));
    throw new HttpError(502, 'Payment gateway rejected the request. Please try again.');
  }
  return data;
}

module.exports = { requestJson };
