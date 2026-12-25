'use strict';

window.NoveaStorage = (() => {
  const KEYS = {
    bookmarks: 'novea_bookmarks',
    history: 'novea_history',
    settings: 'novea_reader_settings',
  };

  const DEFAULT_SETTINGS = {
    theme: 'light', // light | sepia | dark
    font: 'serif',  // serif | sans
    size: 18,
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Abaikan jika storage penuh
    }
  }

  function getBookmarks() {
    return read(KEYS.bookmarks, []);
  }

  function isBookmarked(novelUrl) {
    return getBookmarks().some((item) => item.url === novelUrl);
  }

  function toggleBookmark(novel) {
    const list = getBookmarks();
    const idx = list.findIndex((item) => item.url === novel.url);
    let added = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift({
        id: novel.id || null,
        title: novel.title || 'Tanpa Judul',
        cover: novel.cover || null,
        author: novel.author || '',
        url: novel.url,
        savedAt: Date.now(),
      });
      added = true;
    }
    write(KEYS.bookmarks, list);
    return added;
  }

  function getHistory() {
    return read(KEYS.history, []);
  }

  function saveHistory(entry) {
    const list = getHistory().filter((item) => item.novelUrl !== entry.novelUrl);
    list.unshift({
      ...entry,
      updatedAt: Date.now(),
    });
    write(KEYS.history, list.slice(0, 50));
  }

  function getSettings() {
    return { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
  }

  function saveSettings(partial) {
    const next = { ...getSettings(), ...partial };
    write(KEYS.settings, next);
    return next;
  }

  return {
    getBookmarks,
    isBookmarked,
    toggleBookmark,
    getHistory,
    saveHistory,
    getSettings,
    saveSettings,
  };
})();