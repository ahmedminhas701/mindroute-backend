const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../server');
const Course = require('../../models/Course');
const Teacher = require('../../models/Teacher');
const Student = require('../../models/Student');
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

test('GET /api/bootstrap returns 401 without token', async () => {
  const res = await request(app).get('/api/bootstrap');
  assert.equal(res.status, 401);
});

test('GET /api/bootstrap returns full bundle for admin', async () => {
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@test.pk',
    password: 'hashedpassword',
    role: 'admin',
  });

  await Course.create({ id: 1, title: 'Test Course', subject: 'Mathematics', batchId: 'B01' });
  await Teacher.create({ id: 'T001', name: 'Test Teacher', email: 'teacher@test.pk', phone: '03001234567', subjects: ['Mathematics'], status: 'active' });
  await Student.create({ id: 'S001', name: 'Test Student', email: 'student@test.pk', rollNo: 'MR-001', phone: '03001234567', feeStatus: 'Paid' });

  const adminToken = makeToken({ id: admin._id, email: 'admin@test.pk', role: 'admin', name: 'Admin' });
  const res = await request(app)
    .get('/api/bootstrap')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.courses));
  assert.equal(res.body.courses.length, 1);
  assert.equal(res.body.courses[0].title, 'Test Course');
  assert.ok(Array.isArray(res.body.teachers));
  assert.equal(res.body.teachers.length, 1);
  assert.ok(Array.isArray(res.body.students));
  assert.equal(res.body.students.length, 1);
  assert.ok(Array.isArray(res.body.thresholds));
  assert.ok(res.body.thresholds.length > 0);
  assert.equal(typeof res.body.thresholds[0].min, 'number');
  assert.equal(typeof res.body.thresholds[0].grade, 'string');
  assert.ok(Array.isArray(res.body.notifs));
  assert.ok(res.body.timestamp);
});
