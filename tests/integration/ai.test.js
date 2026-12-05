const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../server');
const User = require('../../models/User');
const { startTestDb, stopTestDb, clearTestDb, makeToken } = require('../test_helper');

test.before(async () => {
  await startTestDb();
});

test.after(async () => {
  await stopTestDb();
});

test.beforeEach(async () => {
  await clearTestDb();
});

test('GET /api/ai/status returns 401 without auth', async () => {
  const res = await request(app).get('/api/ai/status');
  assert.equal(res.status, 401);
});

test('GET /api/ai/status returns diagnostic payload when authenticated', async () => {
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@test.pk',
    password: 'hashedpassword',
    role: 'admin',
  });
  const token = makeToken({ id: admin._id, email: 'admin@test.pk', role: 'admin', name: 'Admin' });

  const res = await request(app)
    .get('/api/ai/status')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 200);
  assert.ok(res.body.activeProvider);
  assert.ok(res.body.activeModel);
  assert.ok(res.body.livePing);
  assert.equal(res.body.fallbackAvailable, true);
});
