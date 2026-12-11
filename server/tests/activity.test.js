const { useTestDatabase, createUser } = require('./helpers');
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Activity = require('../src/models/Activity');

useTestDatabase();

const validIncident = { title: 'Database down', service: 'postgres', severity: 'High' };

async function createIncident(api) {
  const res = await api.post('/api/incidents', validIncident);
  assert.equal(res.status, 201);
  return res.body.data;
}

async function timeline(api, id) {
  const res = await api.get(`/api/incidents/${id}/activity`);
  assert.equal(res.status, 200);
  return res.body.data;
}

describe('Incident timeline', () => {
  it('records "created" with the reporter as actor', async () => {
    const { api } = await createUser('Priya');
    const incident = await createIncident(api);

    const entries = await timeline(api, incident._id);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].type, 'created');
    assert.equal(entries[0].actor.name, 'Priya');
  });

  it('records status, severity, assignee and text changes, oldest first', async () => {
    const { api } = await createUser('Priya');
    const { user: rahul } = await createUser('Rahul');
    const incident = await createIncident(api);
    const url = `/api/incidents/${incident._id}`;

    await api.patch(url, { status: 'In Progress' });
    await api.patch(url, { severity: 'Critical', assignee: rahul._id });
    await api.patch(url, { title: 'Database fully down', description: 'All replicas' });
    await api.patch(url, { severity: 'Critical' }); // no real change -> no entry

    const entries = await timeline(api, incident._id);
    const summary = entries.map(({ type, from, to, message }) => ({ type, from, to, message }));
    assert.deepEqual(summary, [
      { type: 'created', from: null, to: 'Open', message: '' },
      { type: 'status_changed', from: 'Open', to: 'In Progress', message: '' },
      { type: 'severity_changed', from: 'High', to: 'Critical', message: '' },
      { type: 'assigned', from: 'Unassigned', to: 'Rahul', message: '' },
      { type: 'edited', from: null, to: null, message: 'Updated title, description' },
    ]);
  });

  it('adds comments from any team member and validates them', async () => {
    const { api } = await createUser('Priya');
    const anita = await createUser('Anita');
    const incident = await createIncident(api);
    const url = `/api/incidents/${incident._id}/comments`;

    const res = await anita.api.post(url, { message: '  Restarting the primary now.  ' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.message, 'Restarting the primary now.');
    assert.equal(res.body.data.actor.name, 'Anita');

    assert.equal((await api.post(url, { message: '   ' })).status, 400);
    assert.equal((await api.post(url, { message: 'x'.repeat(1001) })).status, 400);

    const entries = await timeline(api, incident._id);
    assert.deepEqual(entries.map((e) => e.type), ['created', 'comment']);
  });

  it('returns 404 for the timeline of an unknown incident', async () => {
    const { api } = await createUser();
    const unknownId = new mongoose.Types.ObjectId();
    assert.equal((await api.get(`/api/incidents/${unknownId}/activity`)).status, 404);
    assert.equal((await api.post(`/api/incidents/${unknownId}/comments`, { message: 'hi' })).status, 404);
  });

  it('deletes the timeline together with the incident', async () => {
    const { api } = await createUser();
    const incident = await createIncident(api);
    await api.post(`/api/incidents/${incident._id}/comments`, { message: 'Looking into it' });
    assert.equal(await Activity.countDocuments(), 2);

    assert.equal((await api.delete(`/api/incidents/${incident._id}`)).status, 204);
    assert.equal(await Activity.countDocuments(), 0);
  });
});
