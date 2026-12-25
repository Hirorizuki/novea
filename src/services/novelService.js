'use strict';

const scraper = require('../scrapers/noveltoon');
const cache = require('./cacheService');

const TTL = {
  HOME: 15 * 60 * 1000,    // 15 menit
  SEARCH: 5 * 60 * 1000,   // 5 menit
  INFO: 30 * 60 * 1000,    // 30 menit
  CHAPTER: 60 * 60 * 1000, // 1 jam
};

async function getHomeFeed(lang = 'id') {
  const key = `home:${lang}`;
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  const data = await scraper.getHome({ lang });
  cache.set(key, data, TTL.HOME);
  return data;
}

async function searchNovels(query, lang = 'id') {
  const key = `search:${lang}:${query.trim().toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  const data = await scraper.search(query, { lang });
  cache.set(key, data, TTL.SEARCH);
  return data;
}

async function getNovelInfo(url) {
  const key = `info:${url.trim()}`;
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  const data = await scraper.getInfo(url);
  cache.set(key, data, TTL.INFO);
  return data;
}

async function getNovelChapter(url) {
  const key = `chapter:${url.trim()}`;
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  const data = await scraper.getChapter(url);
  cache.set(key, data, TTL.CHAPTER);
  return data;
}

module.exports = {
  getHomeFeed,
  searchNovels,
  getNovelInfo,
  getNovelChapter,
};
