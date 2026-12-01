import test from 'node:test';
import assert from 'node:assert/strict';
import { Kirimwa, KirimwaError } from '../index.js';

/** A fetch stub that records the last call and returns a canned response. */
function stubFetch({ status = 200, body = {} } = {}) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return {
      status,
      async text() {
        return typeof body === 'string' ? body : JSON.stringify(body);
      },
    };
  };
  fn.calls = calls;
  fn.last = () => calls[calls.length - 1];
  return fn;
}

test('requires an apiKey', () => {
  assert.throws(() => new Kirimwa({}), /apiKey is required/);
});

test('throws when no fetch is available', () => {
  assert.throws(() => new Kirimwa({ apiKey: 'kirimwa_x', fetch: null }), /no fetch/);
});

test('send() posts to /api/v1/otp with the bearer key and returns the body', async () => {
  const fetchStub = stubFetch({ status: 202, body: { success: true, data: { id: 'abc', status: 'queued' } } });
  const client = new Kirimwa({ apiKey: 'kirimwa_x', fetch: fetchStub });

  const res = await client.send({ phone: '6281234567890', otp: '482913' });

  const { url, init } = fetchStub.last();
  assert.equal(url, 'https://kirimwa.cloud/api/v1/otp');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Bearer kirimwa_x');
  assert.equal(init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(init.body), { phone: '6281234567890', otp: '482913' });
  assert.equal(res.data.id, 'abc');
});

test('send() includes a custom message when given, and omits it otherwise', async () => {
  const withMsg = stubFetch({ status: 202, body: { success: true } });
  await new Kirimwa({ apiKey: 'k', fetch: withMsg }).send({ phone: '6281', otp: '1', message: 'Halo' });
  assert.deepEqual(JSON.parse(withMsg.last().init.body), { phone: '6281', otp: '1', message: 'Halo' });

  const without = stubFetch({ status: 202, body: { success: true } });
  await new Kirimwa({ apiKey: 'k', fetch: without }).send({ phone: '6281', otp: '1' });
  assert.deepEqual(JSON.parse(without.last().init.body), { phone: '6281', otp: '1' });
});

test('a 402 maps to a KirimwaError carrying the code and quota details', async () => {
  const fetchStub = stubFetch({
    status: 402,
    body: { success: false, code: 'QUOTA_EXCEEDED', message: 'Kuota habis', details: { plan: 'free', limit: 1000 } },
  });
  const client = new Kirimwa({ apiKey: 'k', fetch: fetchStub });

  await assert.rejects(
    () => client.send({ phone: '6281', otp: '1' }),
    (err) => {
      assert.ok(err instanceof KirimwaError);
      assert.equal(err.status, 402);
      assert.equal(err.code, 'QUOTA_EXCEEDED');
      assert.equal(err.details.limit, 1000);
      return true;
    }
  );
});

test('a 429 has no code, so the error carries the status only', async () => {
  const fetchStub = stubFetch({ status: 429, body: { success: false, message: 'Too many requests' } });
  await assert.rejects(
    () => new Kirimwa({ apiKey: 'k', fetch: fetchStub }).send({ phone: '6281', otp: '1' }),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(err.code, undefined);
      return true;
    }
  );
});

test('a network failure becomes a NETWORK_ERROR', async () => {
  const boom = async () => {
    throw new Error('ECONNREFUSED');
  };
  await assert.rejects(
    () => new Kirimwa({ apiKey: 'k', fetch: boom }).status(),
    (err) => err instanceof KirimwaError && err.code === 'NETWORK_ERROR'
  );
});

test('status() and messages() issue GETs to the right paths', async () => {
  const fetchStub = stubFetch({ status: 200, body: { success: true, data: { state: 'CONNECTED' } } });
  const client = new Kirimwa({ apiKey: 'k', fetch: fetchStub });

  await client.status();
  assert.equal(fetchStub.last().url, 'https://kirimwa.cloud/api/v1/status');
  assert.equal(fetchStub.last().init.method, 'GET');
  assert.equal(fetchStub.last().init.body, undefined);

  await client.messages();
  assert.equal(fetchStub.last().url, 'https://kirimwa.cloud/api/v1/otp/messages');
});

test('a non-JSON body does not crash the client', async () => {
  const fetchStub = stubFetch({ status: 200, body: '<html>oops</html>' });
  const res = await new Kirimwa({ apiKey: 'k', fetch: fetchStub }).status();
  assert.equal(res.raw, '<html>oops</html>');
});

test('baseUrl trailing slashes are trimmed and a custom baseUrl is honoured', async () => {
  const fetchStub = stubFetch({ status: 200, body: { success: true } });
  const client = new Kirimwa({ apiKey: 'k', baseUrl: 'http://localhost:3000/', fetch: fetchStub });
  await client.status();
  assert.equal(fetchStub.last().url, 'http://localhost:3000/api/v1/status');
});
