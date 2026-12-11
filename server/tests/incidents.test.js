const { useTestDatabase, createUser } = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Incident = require('../src/models/Incident');

useTestDatabase();

const validIncident = {
  title: 'Checkout API returning 502 errors',
  service: 'payments-api',
  severity: 'Critical',
};

async function createIncident(api, overrides = {}) {
  const res = await api.post('/api/incidents', { ...validIncident, ...overrides });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

const titles = (res) => res.body.data.map((incident) => incident.title);

describe('POST /api/incidents', () => {
  it('creates an incident: trims input, status Open, reporter = logged-in user', async () => {
    const { user, api } = await createUser('Reporter');
    const res = await api.post('/api/incidents', { ...validIncident, title: '  Padded title  ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.title, 'Padded title');
    assert.equal(res.body.data.status, 'Open');
    assert.equal(res.body.data.resolvedAt, null);
    assert.equal(res.body.data.assignee, null);
    assert.equal(res.body.data.reportedBy.name, user.name); // populated
    assert.equal(await Incident.countDocuments(), 1);
  });

  it('assigns a team member and returns their name', async () => {
    const { api } = await createUser('Lead');
    const { user: engineer } = await createUser('Engineer');
    const incident = await createIncident(api, { assignee: engineer._id });
    assert.equal(incident.assignee.name, 'Engineer');
  });

  it('rejects missing fields, bad values, unknown fields and a client-set reporter', async () => {
    const { api } = await createUser();
    const missing = await api.post('/api/incidents', {});
    assert.equal(missing.status, 400);
    assert.deepEqual(Object.keys(missing.body.error.details).sort(), ['service', 'severity', 'title']);

    const bad = await api.post('/api/incidents', { ...validIncident, title: 'DB', severity: 'Urgent', reportedBy: 'x' });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.details.title, 'Title must be at least 3 characters');
    assert.match(bad.body.error.details.severity, /Severity must be one of/);
    assert.equal(bad.body.error.details.reportedBy, 'Unknown field "reportedBy"');
    assert.equal(await Incident.countDocuments(), 0);
  });

  it('rejects an assignee who does not exist', async () => {
    const { api } = await createUser();
    const res = await api.post('/api/incidents', { ...validIncident, assignee: new mongoose.Types.ObjectId().toString() });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.details.assignee, 'This team member does not exist');

    const malformed = await api.post('/api/incidents', { ...validIncident, assignee: 'abc' });
    assert.equal(malformed.status, 400);
  });
});

describe('GET /api/incidents', () => {
  let me;
  let teammate;

  beforeEach(async () => {
    me = await createUser('Me Myself');
    teammate = await createUser('Anita Rao');
    await createIncident(me.api, { title: 'Database down', service: 'postgres', severity: 'Critical', assignee: me.user._id });
    await createIncident(me.api, { title: 'Slow login page', service: 'auth-service', severity: 'Low', assignee: teammate.user._id });
    await createIncident(me.api, { title: 'Disk almost full', service: 'log-server', severity: 'Medium' });
  });

  it('lists newest first with pagination info and populated users', async () => {
    const res = await me.api.get('/api/incidents');
    assert.equal(res.status, 200);
    assert.deepEqual(titles(res), ['Disk almost full', 'Slow login page', 'Database down']);
    assert.deepEqual(res.body.pagination, { page: 1, limit: 10, total: 3, totalPages: 1 });
    assert.equal(res.body.data[1].assignee.name, 'Anita Rao');
  });

  it('filters by severity and by assignee (me / unassigned / user id)', async () => {
    assert.deepEqual(titles(await me.api.get('/api/incidents?severity=Critical')), ['Database down']);
    assert.deepEqual(titles(await me.api.get('/api/incidents?assignee=me')), ['Database down']);
    assert.deepEqual(titles(await me.api.get('/api/incidents?assignee=unassigned')), ['Disk almost full']);
    assert.deepEqual(titles(await me.api.get(`/api/incidents?assignee=${teammate.user._id}`)), ['Slow login page']);
  });

  it('searches title, service and assignee name, case-insensitive', async () => {
    assert.deepEqual(titles(await me.api.get('/api/incidents?search=anita')), ['Slow login page']);
    assert.deepEqual(titles(await me.api.get('/api/incidents?search=POSTGRES')), ['Database down']);
  });

  it('treats regex characters in search as plain text', async () => {
    const res = await me.api.get('/api/incidents?search=.*');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 0);
  });

  it('paginates and rejects invalid query values', async () => {
    const res = await me.api.get('/api/incidents?limit=2&page=2');
    assert.equal(res.body.data.length, 1);
    assert.deepEqual(res.body.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });

    for (const query of ['status=Closed', 'page=0', 'sort=random', 'assignee=nobody']) {
      assert.equal((await me.api.get(`/api/incidents?${query}`)).status, 400, query);
    }
  });
});

describe('GET /api/incidents/:id', () => {
  it('returns one incident, 400 for a malformed id, 404 for an unknown one', async () => {
    const { api } = await createUser();
    const created = await createIncident(api);

    const res = await api.get(`/api/incidents/${created._id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.title, validIncident.title);

    assert.equal((await api.get('/api/incidents/not-an-id')).status, 400);
    const unknown = await api.get(`/api/incidents/${new mongoose.Types.ObjectId()}`);
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error.message, 'Incident not found');
  });
});

describe('PATCH /api/incidents/:id (status workflow)', () => {
  it('moves Open -> In Progress -> Resolved -> Open and keeps resolvedAt in step', async () => {
    const { api } = await createUser();
    const { _id } = await createIncident(api);

    const started = await api.patch(`/api/incidents/${_id}`, { status: 'In Progress' });
    assert.equal(started.status, 200);
    assert.equal(started.body.data.resolvedAt, null);

    const resolved = await api.patch(`/api/incidents/${_id}`, { status: 'Resolved' });
    assert.equal(resolved.body.data.status, 'Resolved');
    assert.notEqual(resolved.body.data.resolvedAt, null);

    const reopened = await api.patch(`/api/incidents/${_id}`, { status: 'Open' });
    assert.equal(reopened.body.data.resolvedAt, null);
  });

  it('blocks a status change that is not allowed with 409', async () => {
    const { api } = await createUser();
    const { _id } = await createIncident(api);
    await api.patch(`/api/incidents/${_id}`, { status: 'Resolved' });

    const res = await api.patch(`/api/incidents/${_id}`, { status: 'In Progress' });
    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /Cannot change status from "Resolved" to "In Progress"/);
  });

  it('updates and unassigns, and validates fields', async () => {
    const { api } = await createUser();
    const { user: engineer } = await createUser('Engineer');
    const { _id } = await createIncident(api);

    const assigned = await api.patch(`/api/incidents/${_id}`, { assignee: engineer._id });
    assert.equal(assigned.body.data.assignee.name, 'Engineer');

    const unassigned = await api.patch(`/api/incidents/${_id}`, { assignee: null });
    assert.equal(unassigned.body.data.assignee, null);

    assert.equal((await api.patch(`/api/incidents/${_id}`, { severity: 'Huge' })).status, 400);
    assert.equal((await api.patch(`/api/incidents/${_id}`, {})).status, 400);
  });
});

describe('DELETE /api/incidents/:id (permissions)', () => {
  it('lets the reporter delete their own incident', async () => {
    await createUser('Admin'); // first user = admin
    const reporter = await createUser('Reporter');
    const { _id } = await createIncident(reporter.api);

    assert.equal((await reporter.api.delete(`/api/incidents/${_id}`)).status, 204);
    assert.equal(await Incident.countDocuments(), 0);
    assert.equal((await reporter.api.delete(`/api/incidents/${_id}`)).status, 404);
  });

  it('forbids other members (403) but allows an admin', async () => {
    const admin = await createUser('Admin');
    const reporter = await createUser('Reporter');
    const otherMember = await createUser('Other');
    const { _id } = await createIncident(reporter.api);

    const forbidden = await otherMember.api.delete(`/api/incidents/${_id}`);
    assert.equal(forbidden.status, 403);
    assert.equal(await Incident.countDocuments(), 1);

    assert.equal((await admin.api.delete(`/api/incidents/${_id}`)).status, 204);
  });
});

describe('GET /api/incidents/stats', () => {
  it('returns zeros when there are no incidents', async () => {
    const { api } = await createUser();
    const res = await api.get('/api/incidents/stats');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, {
      total: 0,
      byStatus: { Open: 0, 'In Progress': 0, Resolved: 0 },
      bySeverity: { Low: 0, Medium: 0, High: 0, Critical: 0 },
      activeCritical: 0,
      assignedToMe: 0,
      avgResolutionHours: null,
    });
  });

  it('counts by status, severity, active critical and open incidents assigned to me', async () => {
    const { user, api } = await createUser();
    const critical = await createIncident(api, { severity: 'Critical', assignee: user._id });
    await createIncident(api, { severity: 'Critical', assignee: user._id });
    await createIncident(api, { severity: 'Low' });
    await api.patch(`/api/incidents/${critical._id}`, { status: 'Resolved' });

    const { data } = (await api.get('/api/incidents/stats')).body;
    assert.equal(data.total, 3);
    assert.deepEqual(data.byStatus, { Open: 2, 'In Progress': 0, Resolved: 1 });
    assert.deepEqual(data.bySeverity, { Low: 1, Medium: 0, High: 0, Critical: 2 });
    assert.equal(data.activeCritical, 1);
    assert.equal(data.assignedToMe, 1);
    assert.equal(typeof data.avgResolutionHours, 'number');
  });
});
