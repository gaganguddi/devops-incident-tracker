const express = require('express');
const auth = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');
const { authLimiter } = require('../middleware/rateLimiters');
const { validateRegister, validateLogin } = require('../middleware/validators');

const router = express.Router();

router.post('/register', authLimiter, validateRegister, auth.register);
router.post('/login', authLimiter, validateLogin, auth.login);
router.get('/me', requireAuth, auth.me);

module.exports = router;
