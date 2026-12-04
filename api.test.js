// Integration tests: run against a real MongoDB (database `librarysystem_test`)
// Usage: MONGODB_URI=mongodb://localhost:27017/librarysystem_test npm test
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret';
process.env.ADMIN_EMAILS = 'admin@library.com';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../app');
const connectDB = require('../config/db');

let server, base, adminToken, memberToken, bookId;

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

before(async () => {
  await connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017/librarysystem_test');
  await mongoose.connection.dropDatabase();
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

test('TC01 database connection and collection name', async () => {
  assert.equal(mongoose.connection.readyState, 1);
  const LibraryData = require('../models/LibraryData');
  assert.equal(LibraryData.collection.collectionName, 'library_data');
});

test('TC02 register member (201) and admin via ADMIN_EMAILS', async () => {
  let r = await call('POST', '/api/auth/register', { name: 'Asha Das', email: 'asha@example.com', password: 'secret1' });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, 'member');
  assert.ok(r.data.token);
  memberToken = r.data.token;
  r = await call('POST', '/api/auth/register', { name: 'Library Admin', email: 'admin@library.com', password: 'admin123' });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, 'admin');
  adminToken = r.data.token;
});

test('TC03 duplicate email rejected (409)', async () => {
  const r = await call('POST', '/api/auth/register', { name: 'Asha Das', email: 'asha@example.com', password: 'secret1' });
  assert.equal(r.status, 409);
});

test('TC04 schema validation: short password and bad email (400)', async () => {
  let r = await call('POST', '/api/auth/register', { name: 'Bob', email: 'bob@example.com', password: '123' });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/auth/register', { name: 'Bob', email: 'not-an-email', password: '123456' });
  assert.equal(r.status, 400);
});

test('TC05 password is stored hashed', async () => {
  const User = require('../models/User');
  const u = await User.findOne({ email: 'asha@example.com' }).select('+password');
  assert.notEqual(u.password, 'secret1');
  assert.ok(u.password.startsWith('$2'));
});

test('TC06 login success and failure', async () => {
  let r = await call('POST', '/api/auth/login', { email: 'asha@example.com', password: 'secret1' });
  assert.equal(r.status, 200);
  assert.ok(r.data.token);
  r = await call('POST', '/api/auth/login', { email: 'asha@example.com', password: 'wrongpass' });
  assert.equal(r.status, 401);
});

test('TC07 protected routes need a valid token (401)', async () => {
  let r = await call('GET', '/api/library');
  assert.equal(r.status, 401);
  r = await call('GET', '/api/library', null, 'bad.token.value');
  assert.equal(r.status, 401);
});

test('TC08 member cannot insert a record (403)', async () => {
  const r = await call('POST', '/api/library', { title: 'X', author: 'Y', isbn: '1234567890', totalCopies: 1 }, memberToken);
  assert.equal(r.status, 403);
});

test('TC09 admin inserts a record (201) - insertion', async () => {
  const r = await call('POST', '/api/library', {
    title: 'Clean Code', author: 'Robert C. Martin', isbn: '978-0132350884', category: 'Programming', year: 2008, totalCopies: 2,
  }, adminToken);
  assert.equal(r.status, 201);
  assert.equal(r.data.availableCopies, 2);
  bookId = r.data._id;
});

test('TC10 invalid ISBN and duplicate ISBN rejected', async () => {
  let r = await call('POST', '/api/library', { title: 'A', author: 'B', isbn: 'abc', totalCopies: 1 }, adminToken);
  assert.equal(r.status, 400);
  r = await call('POST', '/api/library', { title: 'A', author: 'B', isbn: '978-0132350884', totalCopies: 1 }, adminToken);
  assert.equal(r.status, 409);
});

test('TC11 retrieve list, single record and search - retrieval', async () => {
  let r = await call('GET', '/api/library', null, memberToken);
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 1);
  r = await call('GET', `/api/library/${bookId}`, null, memberToken);
  assert.equal(r.data.title, 'Clean Code');
  r = await call('GET', '/api/library?q=martin', null, memberToken);
  assert.equal(r.data.length, 1);
  r = await call('GET', '/api/library?q=zzzz', null, memberToken);
  assert.equal(r.data.length, 0);
  r = await call('GET', '/api/library/12345', null, memberToken);
  assert.equal(r.status, 400);
});

test('TC12 borrow, duplicate borrow, stats and return', async () => {
  let r = await call('POST', `/api/library/${bookId}/borrow`, null, memberToken);
  assert.equal(r.status, 201);
  assert.equal(r.data.book.availableCopies, 1);
  r = await call('POST', `/api/library/${bookId}/borrow`, null, memberToken);
  assert.equal(r.status, 409);
  r = await call('GET', '/api/library/stats', null, memberToken);
  assert.deepEqual(r.data, { titles: 1, copies: 2, available: 1, borrowed: 1 });
  r = await call('GET', '/api/library/loans/mine', null, memberToken);
  assert.equal(r.data.length, 1);
  r = await call('POST', `/api/library/${bookId}/return`, null, memberToken);
  assert.equal(r.status, 200);
  assert.equal(r.data.book.availableCopies, 2);
  r = await call('POST', `/api/library/${bookId}/return`, null, memberToken);
  assert.equal(r.status, 404);
});

test('TC13 no copies available (409)', async () => {
  await call('POST', `/api/library/${bookId}/borrow`, null, adminToken);
  await call('POST', `/api/library/${bookId}/borrow`, null, memberToken);
  const reg = await call('POST', '/api/auth/register', { name: 'Third User', email: 'third@example.com', password: 'secret1' });
  const r = await call('POST', `/api/library/${bookId}/borrow`, null, reg.data.token);
  assert.equal(r.status, 409);
  assert.match(r.data.message, /No copies/);
  await call('POST', `/api/library/${bookId}/return`, null, adminToken);
  await call('POST', `/api/library/${bookId}/return`, null, memberToken);
});

test('TC14 admin updates a record', async () => {
  const r = await call('PUT', `/api/library/${bookId}`, { totalCopies: 5, category: 'Software' }, adminToken);
  assert.equal(r.status, 200);
  assert.equal(r.data.availableCopies, 5);
  assert.equal(r.data.category, 'Software');
});

test('TC15 delete blocked while borrowed, then allowed - deletion', async () => {
  await call('POST', `/api/library/${bookId}/borrow`, null, memberToken);
  let r = await call('DELETE', `/api/library/${bookId}`, null, adminToken);
  assert.equal(r.status, 409);
  await call('POST', `/api/library/${bookId}/return`, null, memberToken);
  r = await call('DELETE', `/api/library/${bookId}`, null, memberToken);
  assert.equal(r.status, 403);
  r = await call('DELETE', `/api/library/${bookId}`, null, adminToken);
  assert.equal(r.status, 200);
  r = await call('GET', `/api/library/${bookId}`, null, adminToken);
  assert.equal(r.status, 404);
});
