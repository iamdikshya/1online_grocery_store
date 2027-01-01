const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config({ quiet: true });
const { app } = require('../server');

test('HTTP API exposes health and rejects unauthenticated account actions', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).service, 'grocery-store-api');

  const missingLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(missingLogin.status, 400);

  const protectedCart = await fetch(`${baseUrl}/api/cart`);
  assert.equal(protectedCart.status, 401);

  const protectedOrder = await fetch(`${baseUrl}/api/orders`, { method: 'POST' });
  assert.equal(protectedOrder.status, 401);
});
