'use strict';

(async () => {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const params = new URLSearchParams(window.location.search);
  const novelUrl = params.get('url');
  const container = document.getElementById('detailContent');

  if (!novelUrl) {
    container.innerHTML = '<div class="state-box error-text">URL novel tidak ditemukan.</div>';
    return;
  }

  try {
    const info = await window.NoveaAPI.getInfo(novelUrl);
    document.title = `${info.title} — Novea`;

    const firstFree = info.episodes.find((e) => !e.locked);
    const saved = window.NoveaStorage.isBookmarked(info.url);

    const chaptersHtml = info.episodes.map((ep) => {
      if (ep.locked) {
        return `
          <div class="chapter-item locked">
            <span>Ch. ${ep.number} — ${esc(ep.title)}</span>
            <span class="badge">Terkunci</span>
          </div>
        `;
      }
      const readUrl = `/reader.html?url=${encodeURIComponent(ep.url)}&novelUrl=${encodeURIComponent(info.url)}&title=${encodeURIComponent(info.title)}&cover=${encodeURIComponent(info.cover || '')}`;
      return `
        <a class="chapter-item" href="${readUrl}">
          <span>Ch. ${ep.number} — ${esc(ep.title)}</span>
          <span class="badge">Baca</span>
        </a>
      `;
    }).join('');

    container.innerHTML = `
      <div class="detail-hero">
        <img class="detail-cover" src="${esc(info.cover || '')}" alt="${esc(info.title)}" />
        <div class="detail-meta">
          <h1>${esc(info.title)}</h1>
          <p class="muted" style="margin-bottom: 6px;">${esc(info.author || 'Anonim')}</p>
          <p class="muted">${info.score ? `⭐ ${info.score} · ` : ''}${info.totalEpisodes} chapter</p>
          <div class="chips" style="margin-top: 8px; margin-bottom: 0;">
            ${(info.genres || []).slice(0, 4).map((g) => `<span class="chip">${esc(g)}</span>`).join('')}
          </div>
        </div>
      </div>

      <div class="detail-actions">
        ${firstFree
          ? `<a class="btn btn-primary" href="/reader.html?url=${encodeURIComponent(firstFree.url)}&novelUrl=${encodeURIComponent(info.url)}&title=${encodeURIComponent(info.title)}&cover=${encodeURIComponent(info.cover || '')}">Mulai Baca</a>`
          : `<button class="btn btn-outline" disabled>Belum ada chapter gratis</button>`}
        <button class="btn btn-outline" id="bookmarkBtn">${saved ? 'Tersimpan' : 'Bookmark'}</button>
      </div>

      ${info.description ? `<div class="desc-box">${esc(info.description)}</div>` : ''}

      <div class="section-title">Daftar Chapter</div>
      <div class="chapter-list">${chaptersHtml}</div>
    `;

    document.getElementById('bookmarkBtn').addEventListener('click', (e) => {
      const added = window.NoveaStorage.toggleBookmark(info);
      e.target.textContent = added ? 'Tersimpan' : 'Bookmark';
    });
  } catch (err) {
    container.innerHTML = `<div class="state-box error-text">${esc(err.message)}${err.hint ? `<br><span class="muted">${esc(err.hint)}</span>` : ''}</div>`;
  }
})();