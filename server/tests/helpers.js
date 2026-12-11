// Shared test setup. Must be required first in every test file.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret';

const { before, after, afterEach } = require('node:test');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

// Each test file gets a fresh in-memory MongoDB, never the real Atlas database.
function useTestDatabase() {
  let mongo;

  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  afterEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

// Requests that carry a user's login token.
function as(token) {
  const withAuth = (req) => req.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => withAuth(request(app).get(url)),
    post: (url, body) => withAuth(request(app).post(url)).send(body),
    patch: (url, body) => withAuth(request(app).patch(url)).send(body),
    delete: (url) => withAuth(request(app).delete(url)),
  };
}

let userCounter = 0;

// Registers a user and returns { user, token, api }. The first user in a test is the admin.
async function createUser(name = `User ${++userCounter}`) {
  const email = `${name.toLowerCase().replace(/\s+/g, '.')}.${Date.now()}${userCounter}@test.com`;
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'Password123' });
  if (res.status !== 201) throw new Error(`Could not register test user: ${JSON.stringify(res.body)}`);
  const { user, token } = res.body.data;
  return { user, token, email, api: as(token) };
}

module.exports = { app, request, useTestDatabase, as, createUser };
