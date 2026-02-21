const express = require('express');
const legalController = require('../controllers/legalController');

const router = express.Router();
router.get('/', legalController.get);

module.exports = router;
