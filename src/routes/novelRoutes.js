'use strict';

const express = require('express');
const scraper = require('../scrapers/noveltoon');

const router = express.Router();

router.get('/home', async (req, res, next) => {
  try {
    const lang = req.query.lang || 'id';
    const data = await scraper.getHome({ lang });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/catalog', async (req, res, next) => {
  try {
    const url = req.query.url || 'https://noveltoon.mobi/id/genre/2/0/0';
    const data = await scraper.getCatalog(url);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q || req.query.word || '';
    const lang = req.query.lang || 'id';
    const data = await scraper.search(q, { lang });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/info', async (req, res, next) => {
  try {
    const url = req.query.url || '';
    const data = await scraper.getInfo(url);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/chapter', async (req, res, next) => {
  try {
    const url = req.query.url || '';
    const data = await scraper.getChapter(url);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
