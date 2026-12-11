const express = require('express');
const users = require('../controllers/userController');

// Mounted at /api/users behind requireAuth (see app.js).
const router = express.Router();

router.get('/', users.listUsers);

module.exports = router;
