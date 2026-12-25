'use strict';

window.NoveaAPI = (() => {
  async function request(path) {
    const res = await fetch(path);
    const data = await res.json().catch(() => ({ ok: false, error: 'Response server tidak valid' }));
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.hint = data.hint || null;
      throw err;
    }
    return data;
  }

  return {
    getConfig: () => request('/api/config'),
    getHome: (lang = 'id') => request(`/api/home?lang=${encodeURIComponent(lang)}`),
    search: (q, lang = 'id') => request(`/api/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`),
    getInfo: (url) => request(`/api/info?url=${encodeURIComponent(url)}`),
    getChapter: (url) => request(`/api/chapter?url=${encodeURIComponent(url)}`),
  };
})();
