// Fills the database with demo users, incidents and timelines.
// Usage: npm run seed      WARNING: deletes all existing users, incidents and activity first.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');
const Activity = require('../src/models/Activity');

const HOUR = 3_600_000;
const DEMO_PASSWORD = 'Demo@12345';

const users = [
  { key: 'admin', name: 'Admin User', email: 'admin@demo.com', role: 'admin' },
  { key: 'priya', name: 'Priya Sharma', email: 'priya@demo.com' },
  { key: 'rahul', name: 'Rahul Verma', email: 'rahul@demo.com' },
  { key: 'anita', name: 'Anita Rao', email: 'anita@demo.com' },
  { key: 'vikram', name: 'Vikram Singh', email: 'vikram@demo.com' },
];

// startedAfter / resolvedAfter: hours after creation when work started / it was resolved.
const incidents = [
  { title: 'Kubernetes node NotReady', service: 'k8s-cluster-prod', severity: 'Critical', status: 'Open', assignee: 'priya', reportedBy: 'rahul', description: 'node-pool-b-3 stopped reporting. Pods are being rescheduled.', ageHours: 1 },
  { title: 'Checkout API returning 502 errors', service: 'payments-api', severity: 'Critical', status: 'In Progress', assignee: 'priya', reportedBy: 'anita', description: 'Spike in 502s from the load balancer since the 14:05 deploy.', ageHours: 2, startedAfter: 0.2, comments: [['priya', 'Rolling back the 14:05 deploy now.']] },
  { title: 'Primary database CPU at 95%', service: 'postgres-primary', severity: 'High', status: 'Open', assignee: 'rahul', reportedBy: 'admin', description: 'Slow queries on the orders table. Possible missing index.', ageHours: 5 },
  { title: 'Email notifications delayed', service: 'notification-worker', severity: 'Low', status: 'In Progress', assignee: 'anita', reportedBy: 'vikram', description: 'Queue backlog of about 4k messages.', ageHours: 8, startedAfter: 1 },
  { title: 'SSL certificate expires in 7 days', service: 'api-gateway', severity: 'Medium', status: 'Open', assignee: null, reportedBy: 'admin', description: 'Auto-renewal failed. Renew manually or fix the cert-manager job.', ageHours: 20 },
  { title: 'Nightly backup job failed', service: 'backup-cron', severity: 'High', status: 'Resolved', assignee: 'anita', reportedBy: 'admin', description: 'S3 credentials were rotated. Updated the secret and re-ran the job.', ageHours: 30, startedAfter: 0.5, resolvedAfter: 3, comments: [['anita', 'Root cause: the backup role still used the old S3 key.'], ['admin', 'Thanks. Adding key rotation to the runbook.']] },
  { title: 'Login page slow in EU region', service: 'auth-service', severity: 'Medium', status: 'Resolved', assignee: 'vikram', reportedBy: 'priya', description: 'CDN cache was purged by mistake; warmed it again.', ageHours: 48, startedAfter: 1, resolvedAfter: 6 },
  { title: 'Disk usage at 85% on log server', service: 'log-aggregator', severity: 'Low', status: 'Open', assignee: null, reportedBy: 'rahul', description: 'Reduce log retention from 30 to 14 days.', ageHours: 72 },
];

async function seed() {
  await connectDB(process.env.MONGODB_URI);
  await Promise.all([User.deleteMany({}), Incident.deleteMany({}), Activity.deleteMany({})]);

  // create() (not insertMany) so the password-hashing hook runs.
  const userDocs = {};
  for (const { key, ...fields } of users) {
    userDocs[key] = await User.create({ role: 'member', ...fields, password: DEMO_PASSWORD });
  }

  const now = Date.now();
  const activity = [];

  for (const item of incidents) {
    const { ageHours, startedAfter, resolvedAfter, comments = [], assignee, reportedBy, ...fields } = item;
    const createdAt = new Date(now - ageHours * HOUR);
    const at = (hours) => new Date(createdAt.getTime() + hours * HOUR);
    const reporter = userDocs[reportedBy];
    const owner = assignee ? userDocs[assignee] : null;

    // insertMany skips the save hook, so resolvedAt is set here by hand;
    // timestamps: false keeps the back-dated createdAt values.
    const [incident] = await Incident.insertMany(
      [{
        ...fields,
        assignee: owner?._id ?? null,
        reportedBy: reporter._id,
        createdAt,
        updatedAt: resolvedAfter ? at(resolvedAfter) : createdAt,
        resolvedAt: resolvedAfter ? at(resolvedAfter) : null,
      }],
      { timestamps: false }
    );

    const entry = (hours, actor, rest) => ({ incident: incident._id, actor: actor._id, createdAt: at(hours), ...rest });
    activity.push(entry(0, reporter, { type: 'created', to: 'Open' }));
    if (owner) activity.push(entry(0.05, reporter, { type: 'assigned', from: 'Unassigned', to: owner.name }));
    if (startedAfter) activity.push(entry(startedAfter, owner ?? reporter, { type: 'status_changed', from: 'Open', to: 'In Progress' }));
    comments.forEach(([author, message], index) => {
      activity.push(entry((startedAfter ?? 0.1) + 0.1 * (index + 1), userDocs[author], { type: 'comment', message }));
    });
    if (resolvedAfter) activity.push(entry(resolvedAfter, owner ?? reporter, { type: 'status_changed', from: 'In Progress', to: 'Resolved' }));
  }

  await Activity.insertMany(activity, { timestamps: false });

  console.log(`Seeded ${users.length} users, ${incidents.length} incidents, ${activity.length} timeline entries.`);
  console.log(`Demo login: admin@demo.com / ${DEMO_PASSWORD} (admin), or priya@demo.com / ${DEMO_PASSWORD} (member)`);
}

seed()
  .catch((error) => {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
