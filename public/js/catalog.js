'use strict';

(function () {
  const DEFAULT_URL = 'https://noveltoon.mobi/id/genre/2/0/0';
  const SORT_LABELS = new Set(['terpopuler', 'terbaru', 'tamat', 'baru rilis']);
  const SKIP_TAGS = new Set([
    '18+',
    'cerita sex',
    'cerita dewasa',
    'selanjutnya',
    'sebelumnya',
    'next',
    'prev',
    'indonesia',
  ]);

  const params = new URLSearchParams(window.location.search);
  let currentUrl = params.get('url') || DEFAULT_URL;
  let activeGenreLabel = 'semua';
  let filtersRendered = false;
  const pageTitle = params.get('title') || 'Katalog Novel';

  const headerTitle = document.getElementById('catalogHeaderTitle');
  const genresEl = document.getElementById('catalogGenres');
  const sortsEl = document.getElementById('catalogSorts');
  const listEl = document.getElementById('catalogList');
  const paginationEl = document.getElementById('catalogPagination');
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');

  if (headerTitle) headerTitle.textContent = pageTitle;

  const esc = (str) => String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  function normalizePath(urlStr) {
    try {
      const u = new URL(urlStr);
      return u.pathname.replace(/\/+$/, '').toLowerCase();
    } catch {
      return String(urlStr || '').split('?')[0].replace(/\/+$/, '').toLowerCase();
    }
  }

  function parseGenreParts(urlStr) {
    try {
      const u = new URL(urlStr);
      const hasPage = u.searchParams.has('page');
      const match = u.pathname.match(/\/id\/genre\/(\d+)\/(\d+)\/(\d+)/);
      if (match) {
        return { isSpecial: false, type: match[1], genreId: match[2], sort: match[3], hasPage };
      }
      if (u.pathname.includes('/id/genre/special/')) {
        return { isSpecial: true, type: '2', genreId: null, sort: '0', hasPage };
      }
      return null;
    } catch {
      return null;
    }
  }

  function buildPageUrl(baseUrl, pageNum) {
    const u = new URL(baseUrl);
    u.searchParams.set('page', String(pageNum));
    return u.href;
  }

  function buildSortUrl(targetUrl, sortCode) {
    const parts = parseGenreParts(targetUrl);
    if (parts && !parts.isSpecial && parts.genreId !== null) {
      return `https://noveltoon.mobi/id/genre/${parts.type}/${parts.genreId}/${sortCode}`;
    }
    return `https://noveltoon.mobi/id/genre/2/0/${sortCode}`;
  }

  function isInvalidGenreLabel(label) {
    const lower = String(label || '').trim().toLowerCase();
    if (!lower) return true;
    if (SORT_LABELS.has(lower) || SKIP_TAGS.has(lower)) return true;
    if (lower.includes('selanjutnya') || lower.includes('sebelumnya')) return true;
    if (lower.includes('next') || lower.includes('prev')) return true;
    return false;
  }

  function syncActiveChipOnly() {
    if (!genresEl) return;
    const activePath = normalizePath(currentUrl);
    let matched = false;

    genresEl.querySelectorAll('.genre-chip').forEach((chip) => {
      const chipLabel = (chip.dataset.label || chip.textContent || '').trim().toLowerCase();
      const chipPath = normalizePath(chip.dataset.url);

      let isMatch = false;
      if (!matched) {
        if (activeGenreLabel) {
          isMatch = chipLabel === activeGenreLabel;
        } else {
          isMatch = chipPath === activePath;
        }
      }

      if (isMatch) matched = true;
      chip.classList.toggle('active', isMatch);
    });
  }

  function renderGenreFilters(filters, activeUrl) {
    if (!genresEl) return;

    // Jika filter sudah pernah dirender sekali, cukup sync state active-nya saja
    // supaya posisi scroll & DOM tombol tidak pernah loncat ulang.
    if (filtersRendered) {
      syncActiveChipOnly();
      return;
    }

    if (!Array.isArray(filters)) return;

    const activeParts = parseGenreParts(activeUrl);
    const seenLabels = new Set();
    const genreFilters = [];

    for (const f of filters) {
      if (isInvalidGenreLabel(f.label)) continue;
      const p = parseGenreParts(f.url);
      if (!p || p.type !== '2' || p.hasPage) continue;

      const labelLower = String(f.label || '').trim().toLowerCase();
      if (seenLabels.has(labelLower)) continue;
      seenLabels.add(labelLower);

      genreFilters.push({
        label: f.label.trim(),
        labelLower,
        url: f.url,
        parts: p,
      });
    }

    if (!genreFilters.length) return;

    if (!seenLabels.has('semua')) {
      genreFilters.unshift({
        label: 'Semua',
        labelLower: 'semua',
        url: `https://noveltoon.mobi/id/genre/2/0/${activeParts?.sort || '0'}`,
        parts: { isSpecial: false, type: '2', genreId: '0', sort: activeParts?.sort || '0', hasPage: false },
      });
    }

    genresEl.innerHTML = genreFilters.map((f) => {
      const targetUrl = f.parts && !f.parts.isSpecial && activeParts && !activeParts.isSpecial
        ? `https://noveltoon.mobi/id/genre/2/${f.parts.genreId}/${activeParts.sort}`
        : f.url;
      return `<button type="button" class="genre-chip" data-url="${esc(targetUrl)}" data-label="${esc(f.labelLower)}">${esc(f.label)}</button>`;
    }).join('');

    genresEl.querySelectorAll('.genre-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeGenreLabel = chip.dataset.label || '';
        const parts = parseGenreParts(currentUrl);
        const chipParts = parseGenreParts(chip.dataset.url);

        // Pertahankan sort aktif kalau genre yang diklik punya pola /id/genre/2/<id>/<sort>
        const nextUrl = chipParts && !chipParts.isSpecial && parts && !parts.isSpecial
          ? `https://noveltoon.mobi/id/genre/2/${chipParts.genreId}/${parts.sort}`
          : chip.dataset.url;

        syncActiveChipOnly();
        loadCatalog(nextUrl);
      });
    });

    filtersRendered = true;
    syncActiveChipOnly();
  }

  function syncSortButtons(activeUrl) {
    if (!sortsEl) return;
    const parts = parseGenreParts(activeUrl);
    const activeSort = parts && !parts.isSpecial ? parts.sort : '0';

    sortsEl.querySelectorAll('.sort-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sort === activeSort);
    });
  }

  if (sortsEl) {
    sortsEl.querySelectorAll('.sort-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextUrl = buildSortUrl(currentUrl, btn.dataset.sort);
        loadCatalog(nextUrl);
      });
    });
  }

  async function loadCatalog(targetUrl) {
    currentUrl = targetUrl;
    syncSortButtons(targetUrl);

    if (listEl) listEl.innerHTML = '<div class="state-box">Memuat katalog NovelToon...</div>';
    if (paginationEl) paginationEl.style.display = 'none';

    try {
      const data = await window.NoveaAPI.getCatalog(targetUrl);
      renderGenreFilters(data.filters, targetUrl);

      const items = data.items || [];
      if (!items.length) {
        listEl.innerHTML = '<div class="state-box">Tidak ada novel ditemukan.</div>';
        return;
      }

      listEl.innerHTML = items.map((item) => `
        <a class="catalog-item" href="/detail.html?url=${encodeURIComponent(item.url)}">
          <div class="catalog-cover-wrap">
            <img src="${esc(item.cover || '')}" alt="${esc(item.title)}" loading="lazy" />
            ${item.badge ? `<span class="catalog-badge">${esc(item.badge)}</span>` : ''}
          </div>
          <div class="catalog-info">
            <div class="catalog-title">${esc(item.title)}</div>
            <div class="catalog-genres">${esc((item.genres || []).join(' | '))}</div>
            ${item.views ? `<div class="catalog-views">🔥 ${esc(item.views)}</div>` : ''}
          </div>
        </a>
      `).join('');

      const p = data.pagination || { page: 1, hasPrev: false, hasNext: false };
      if (paginationEl) {
        paginationEl.style.display = 'flex';
        prevBtn.disabled = !p.hasPrev;
        nextBtn.disabled = !p.hasNext;

        prevBtn.onclick = () => {
          const prevTarget = p.prevUrl || buildPageUrl(currentUrl, Math.max(1, p.page - 1));
          loadCatalog(prevTarget);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        nextBtn.onclick = () => {
          const nextTarget = p.nextUrl || buildPageUrl(currentUrl, p.page + 1);
          loadCatalog(nextTarget);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      }
    } catch (err) {
      listEl.innerHTML = `<div class="state-box error-text">${esc(err.message)}${err.hint ? `<br><span class="muted">${esc(err.hint)}</span>` : ''}</div>`;
    }
  }

  loadCatalog(currentUrl);
})();
