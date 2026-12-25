'use strict';

const express = require('express');
const novelController = require('../controllers/novelController');

const router = express.Router();

router.get('/home', novelController.home);
router.get('/search', novelController.search);
router.get('/info', novelController.info);
router.get('/chapter', novelController.chapter);

module.exports = router;
