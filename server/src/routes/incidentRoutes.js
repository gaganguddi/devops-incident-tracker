const express = require('express');
const incidents = require('../controllers/incidentController');
const activity = require('../controllers/activityController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateIncidentCreate, validateIncidentUpdate, validateComment } = require('../middleware/validators');

// Mounted at /api/incidents behind requireAuth (see app.js).
const router = express.Router();

// Every route with :id checks the id format first.
router.param('id', validateObjectId);

router.get('/', incidents.listIncidents);
router.get('/stats', incidents.getStats); // must come before '/:id'
router.post('/', validateIncidentCreate, incidents.createIncident);
router.get('/:id', incidents.getIncident);
router.patch('/:id', validateIncidentUpdate, incidents.updateIncident);
router.delete('/:id', incidents.deleteIncident);

router.get('/:id/activity', activity.listActivity);
router.post('/:id/comments', validateComment, activity.addComment);

module.exports = router;
