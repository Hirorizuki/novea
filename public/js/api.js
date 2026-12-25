'use strict';

(() => {
  async function request(url) {
    const res = await fetch(url);
    const data = await res.json().catch(() => ({ ok: false, error: 'Respons server bukan JSON valid' }));
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.hint = data.hint;
      throw err;
    }
    return data;
  }

  const api = {
    getHome: (lang = 'id') => request(`/api/home?lang=${encodeURIComponent(lang)}`),
    getCatalog: (url) => request(`/api/catalog?url=${encodeURIComponent(url)}`),
    search: (q, lang = 'id') => request(`/api/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`),
    getInfo: (url) => request(`/api/info?url=${encodeURIComponent(url)}`),
    getChapter: (url) => request(`/api/chapter?url=${encodeURIComponent(url)}`),
    getConfig: () => request('/api/config'),
  };

  window.API = api;
  window.NoveaAPI = api;
})();
