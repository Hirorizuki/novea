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
  ]);

  const params = new URLSearchParams(window.location.search);
  let currentUrl = params.get('url') || DEFAULT_URL;
  let activeGenreLabel = '';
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

  function renderGenreFilters(filters, activeUrl) {
    if (!genresEl || !Array.isArray(filters)) return;

    const activeParts = parseGenreParts(activeUrl);
    const activePath = normalizePath(activeUrl);

    const genreFilters = filters.filter((f) => {
      if (isInvalidGenreLabel(f.label)) return false;
      const p = parseGenreParts(f.url);
      return Boolean(p && p.type === '2' && !p.hasPage);
    });

    // Kalau halaman tujuan (mis. Novel Pendek) tidak mengembalikan daftar filter, jangan timpa UI yang sudah ada
    if (!genreFilters.length) {
      genresEl.querySelectorAll('.genre-chip').forEach((chip) => {
        const chipPath = normalizePath(chip.dataset.url);
        const chipLabel = chip.textContent.trim().toLowerCase();
        const isMatch = chipPath === activePath || (activeGenreLabel && chipLabel === activeGenreLabel);
        chip.classList.toggle('active', Boolean(isMatch));
      });
      return;
    }

    const hasSemua = genreFilters.some((f) => f.label.toLowerCase() === 'semua');
    if (!hasSemua) {
      genreFilters.unshift({
        label: 'Semua',
        url: `https://noveltoon.mobi/id/genre/2/0/${activeParts?.sort || '0'}`,
      });
    }

    const savedScrollLeft = genresEl.scrollLeft;

    genresEl.innerHTML = genreFilters.map((f) => {
      const p = parseGenreParts(f.url);
      const labelLower = String(f.label || '').trim().toLowerCase();
      let isActive = false;
      let targetUrl = f.url;

      if (p && !p.isSpecial && activeParts && !activeParts.isSpecial) {
        isActive = p.genreId === activeParts.genreId;
        targetUrl = `https://noveltoon.mobi/id/genre/2/${p.genreId}/${activeParts.sort}`;
      } else {
        isActive = normalizePath(f.url) === activePath || (activeGenreLabel && labelLower === activeGenreLabel);
      }

      return `<button type="button" class="genre-chip ${isActive ? 'active' : ''}" data-url="${esc(targetUrl)}" data-label="${esc(labelLower)}">${esc(f.label)}</button>`;
    }).join('');

    // Pertahankan posisi scroll agar tidak loncat ke pojok kiri
    genresEl.scrollLeft = savedScrollLeft;

    genresEl.querySelectorAll('.genre-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeGenreLabel = chip.dataset.label || '';
        genresEl.querySelectorAll('.genre-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        loadCatalog(chip.dataset.url);
      });
    });

    const activeChip = genresEl.querySelector('.genre-chip.active');
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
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
