// Node.js client for the KirimWA WhatsApp OTP & notification API.
// https://kirimwa.cloud/docs

const DEFAULT_BASE_URL = 'https://kirimwa.cloud';

/**
 * Thrown for any non-2xx response or a transport failure. `status` is the HTTP
 * status (0 for a network error), `code` the API error code where the API sends
 * one, and `details` the extra payload a 402 quota error carries.
 */
export class KirimwaError extends Error {
  constructor(message, { status = 0, code = undefined, details = undefined } = {}) {
    super(message);
    this.name = 'KirimwaError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class Kirimwa {
  /**
   * @param {object} options
   * @param {string} options.apiKey   API key from the console (`kirimwa_…`).
   * @param {string} [options.baseUrl] Defaults to https://kirimwa.cloud.
   * @param {number} [options.timeout] Per-request timeout in ms (default 30000).
   * @param {typeof fetch} [options.fetch] Injectable fetch, mainly for tests.
   */
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, timeout = 30000, fetch: fetchImpl = globalThis.fetch } = {}) {
    if (!apiKey) throw new Error('apiKey is required');
    if (typeof fetchImpl !== 'function') {
      throw new Error('no fetch available; use Node.js 18+ or pass options.fetch');
    }
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeout = timeout;
    this.fetch = fetchImpl;
  }

  /**
   * Send one text message. `otp` is required even for a free-form notification —
   * pass a reference (e.g. an order id) and put the text in `message`.
   * @returns {Promise<object>} the parsed response body
   */
  send({ phone, otp, message } = {}) {
    return this.#request('POST', '/api/v1/otp', message ? { phone, otp, message } : { phone, otp });
  }

  /** Alias for `send` with positional arguments. */
  sendOtp(phone, otp, message) {
    return this.send({ phone, otp, message });
  }

  /** Connection state of the paired number (200 CONNECTED, 202 otherwise). */
  status() {
    return this.#request('GET', '/api/v1/status');
  }

  /** Recent messages and their delivery state. */
  messages() {
    return this.#request('GET', '/api/v1/otp/messages');
  }

  async #request(method, path, body) {
    const url = this.baseUrl + path;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    let res;
    try {
      res = await this.fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      throw new KirimwaError(`Request to ${path} failed: ${err.message}`, { code: 'NETWORK_ERROR' });
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }

    if (res.status >= 200 && res.status < 300) return data;

    throw new KirimwaError(data.message || `Request failed with status ${res.status}`, {
      status: res.status,
      code: data.code,
      details: data.details,
    });
  }
}

export default Kirimwa;
