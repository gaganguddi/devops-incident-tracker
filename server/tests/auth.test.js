const { app, request, useTestDatabase, createUser } = require('./helpers');
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/User');

useTestDatabase();

describe('POST /api/auth/register', () => {
  it('makes the first user an admin and later users members', async () => {
    const first = await createUser('Alice Admin');
    const second = await createUser('Bob Member');
    assert.equal(first.user.role, 'admin');
    assert.equal(second.user.role, 'member');
    assert.ok(first.token);
  });

  it('never returns or stores the plain password', async () => {
    const { user, email } = await createUser('Carol');
    assert.equal(user.password, undefined);

    const stored = await User.findOne({ email }).select('+password');
    assert.notEqual(stored.password, 'Password123');
    assert.match(stored.password, /^\$2[aby]\$/); // a bcrypt hash
  });

  it('rejects a duplicate email with 409', async () => {
    const { email } = await createUser('Dave');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dave Again', email: email.toUpperCase(), password: 'Password123' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.details.email, 'This email is already registered');
  });

  it('validates name, email and password', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'E', email: 'not-an-email', password: 'short' });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error.details).sort(), ['email', 'name', 'password']);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password', async () => {
    const { email } = await createUser('Erin');
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123' });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.name, 'Erin');
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const { email } = await createUser('Frank');
    const wrongPassword = await request(app).post('/api/auth/login').send({ email, password: 'WrongPass1' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'Password123' });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.error.message, unknownEmail.body.error.message);
  });
});

describe('Protected routes', () => {
  it('GET /api/auth/me returns the logged-in user', async () => {
    const { api } = await createUser('Grace');
    const res = await api.get('/api/auth/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, 'Grace');
  });

  it('reject requests without a token or with a bad token', async () => {
    assert.equal((await request(app).get('/api/incidents')).status, 401);
    assert.equal((await request(app).get('/api/users')).status, 401);

    const badToken = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.real.token');
    assert.equal(badToken.status, 401);
    assert.equal(badToken.body.error.message, 'Your session has expired. Please log in again');
  });

  it('reject a valid token whose user was deleted', async () => {
    const { user, api } = await createUser('Heidi');
    await User.findByIdAndDelete(user._id);
    assert.equal((await api.get('/api/auth/me')).status, 401);
  });

  it('GET /api/users lists team members without passwords', async () => {
    const { api } = await createUser('Ivan');
    await createUser('Judy');
    const res = await api.get('/api/users');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.map((u) => u.name), ['Ivan', 'Judy']);
    assert.ok(res.body.data.every((u) => u.password === undefined));
  });
});

describe('Security basics', () => {
  it('health check is public and sends security headers', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok', database: 'connected' });
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.message, 'Route not found: GET /api/does-not-exist');
  });

  it('malformed JSON returns 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Request body is not valid JSON');
  });
});
