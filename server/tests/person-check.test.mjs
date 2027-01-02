import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_person_${process.pid}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = 'test-key';

const { app } = await import('../index.mjs');
const { getRawSqliteConnection } = await import('../data/store.mjs');

const realFetch = globalThis.fetch;
let server;
let baseUrl;
let calls;
let checkAnswer;

const googleReply = (part) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [part] } }] });
const people = (count) => () => googleReply({ text: JSON.stringify({ people: count }) });
// Every photo is new, because the count for a photo is remembered
const newPhoto = () => `data:image/jpeg;base64,${crypto.randomBytes(900).toString('base64')}`;

async function tryOn(personImage, productIds = ['prod-01']) {
  const res = await realFetch(`${baseUrl}/api/ai/photo-tryon`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ personImage, productIds, quality: 'gemini' }),
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  globalThis.fetch = async (url, options) => {
    if (!String(url).includes('generativelanguage')) return realFetch(url, options);
    const isImageModel = /image|banana/.test(String(url));
    calls.push(isImageModel ? 'image' : 'check');
    return isImageModel ? googleReply({ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } }) : checkAnswer();
  };
});

beforeEach(() => { calls = []; });

after(async () => {
  globalThis.fetch = realFetch;
  await new Promise((resolve) => server.close(resolve));
  getRawSqliteConnection().close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

test('a photo without a person is refused before the paid image model, and asked about once', async () => {
  checkAnswer = people(0);
  const photo = newPhoto();
  for (const product of ['prod-01', 'prod-02']) {
    const { status, body } = await tryOn(photo, [product]);
    assert.equal(status, 422);
    assert.equal(body.code, 'NO_PERSON');
    assert.match(body.error, /chưa thấy người/);
  }
  assert.deepEqual(calls, ['check']);
});

test('a photo of several people is refused', async () => {
  checkAnswer = people(3);
  const { status, body } = await tryOn(newPhoto());
  assert.equal(status, 422);
  assert.equal(body.code, 'MANY_PEOPLE');
  assert.deepEqual(calls, ['check']);
});

test('a photo of one person is tried on', async () => {
  checkAnswer = people(1);
  const { status, body } = await tryOn(newPhoto());
  assert.equal(status, 200);
  assert.match(body.imageDataUrl, /^data:image/);
  assert.deepEqual(calls, ['check', 'image']);
});

test('a shop model photo is not checked', async () => {
  checkAnswer = people(0);
  assert.equal((await tryOn('/images/model-studio-male-full.jpg')).status, 200);
  assert.deepEqual(calls, ['image']);
});

test('the try-on still runs when the check fails or answers nonsense', async () => {
  for (const answer of [() => new Response('{}', { status: 500 }), () => googleReply({ text: '{"people":"cat"}' }), () => { throw new Error('offline'); }]) {
    calls = [];
    checkAnswer = answer;
    assert.equal((await tryOn(newPhoto())).status, 200);
    assert.deepEqual(calls, ['check', 'image']);
  }
});
