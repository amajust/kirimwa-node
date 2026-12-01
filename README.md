# kirimwa (Node.js)

Official Node.js client for the [KirimWA](https://kirimwa.cloud) WhatsApp Gateway & OTP API.
Send WhatsApp OTP codes and transactional notifications from your backend with one call — zero runtime dependencies, built on native `fetch` (Node.js 18+).

- Website & free tier (1,000 text messages/month): **https://kirimwa.cloud**
- Node.js guide: **https://kirimwa.cloud/tutorial/nodejs**
- Next.js guide: **https://kirimwa.cloud/tutorial/nextjs**
- API reference: **https://kirimwa.cloud/docs**
- Pricing: **https://kirimwa.cloud/pricing**
- Limitations & terms (text-only, unofficial QR client, no delivery guarantee): **https://kirimwa.cloud/legal/terms**

## Install

```bash
npm install kirimwa
```

## Quickstart

```js
import { Kirimwa } from 'kirimwa';

const kirimwa = new Kirimwa({ apiKey: process.env.KIRIMWA_API_KEY });

const res = await kirimwa.send({ phone: '6281234567890', otp: '482913' });
console.log(res.data.id, res.data.status); // queued
```

Prefer positional arguments? `kirimwa.sendOtp('6281234567890', '482913')`.

## Notifications

The send endpoint requires `otp` even for free-form text — pass a reference value (an order ID, for example) and put the text in `message`:

```js
await kirimwa.send({
  phone: '6281234567890',
  otp: '1023',
  message: 'Pesanan #1023 sudah dikirim. Lacak di https://toko.example.com/lacak/1023',
});
```

## Methods

| Method | HTTP | Returns |
| --- | --- | --- |
| `send({ phone, otp, message? })` | `POST /api/v1/otp` | parsed response body (`202`, `status: "queued"`) |
| `sendOtp(phone, otp, message?)` | alias for `send` | same |
| `status()` | `GET /api/v1/status` | connection state (`CONNECTED`, `UNPAIRED`, …) |
| `messages()` | `GET /api/v1/otp/messages` | recent messages and delivery state |

## Errors

Any non-2xx response rejects with a `KirimwaError`:

```js
import { KirimwaError } from 'kirimwa';

try {
  await kirimwa.send({ phone, otp });
} catch (err) {
  if (err instanceof KirimwaError) {
    console.error(err.status, err.code, err.message, err.details);
    // 402 QUOTA_EXCEEDED { plan, limit, used, remaining, period }
    // 401 UNAUTHORIZED, 503 SERVICE_UNAVAILABLE, 400 BAD_REQUEST, 500 INTERNAL_ERROR
    // 429 has NO code — check err.status instead
  }
}
```

A transport failure rejects with `err.code === 'NETWORK_ERROR'` and `err.status === 0`.

## Options

```js
new Kirimwa({
  apiKey: process.env.KIRIMWA_API_KEY, // required
  baseUrl: 'https://kirimwa.cloud',    // default
  timeout: 30000,                      // per-request ms
  fetch: customFetch,                  // optional, for tests / polyfills
});
```

## Testing

```bash
npm test
```

## License

MIT
