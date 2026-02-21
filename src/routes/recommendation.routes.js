const express = require('express');
const recommendationController = require('../controllers/recommendationController');
const { authOptional } = require('../middlewares/auth');

const router = express.Router();

router.get('/', authOptional, recommendationController.getRecommendations);

module.exports = router;
