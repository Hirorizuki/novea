'use strict';

const novelService = require('../services/novelService');

async function home(req, res, next) {
  try {
    const lang = String(req.query.lang || 'id').trim();
    const data = await novelService.getHomeFeed(lang);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function search(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const lang = String(req.query.lang || 'id').trim();
    if (!q) {
      return res.status(400).json({ ok: false, error: 'Parameter q wajib diisi', hint: 'Contoh: /api/search?q=Casino' });
    }
    const data = await novelService.searchNovels(q, lang);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function info(req, res, next) {
  try {
    const url = String(req.query.url || '').trim();
    if (!url) {
      return res.status(400).json({ ok: false, error: 'Parameter url wajib diisi' });
    }
    const data = await novelService.getNovelInfo(url);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function chapter(req, res, next) {
  try {
    const url = String(req.query.url || '').trim();
    if (!url) {
      return res.status(400).json({ ok: false, error: 'Parameter url wajib diisi' });
    }
    const data = await novelService.getNovelChapter(url);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { home, search, info, chapter };
