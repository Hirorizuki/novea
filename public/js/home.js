'use strict';

(function () {
  const SKIP_SECTIONS = new Set(['Audio', 'Telusuri novel di internet', 'Cerpen']);

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function detailUrl(url) {
    return `detail.html?url=${encodeURIComponent(url)}`;
  }

  function renderSpotlight(banners, container) {
    if (!container || !Array.isArray(banners) || !banners.length) return;
    const item = banners[0];
    container.innerHTML = `
      <a class="spotlight-card" href="${detailUrl(item.url)}">
        <img class="spotlight-cover" src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
        <div class="spotlight-info">
          <span class="spotlight-badge">Pilihan Editor</span>
          <div class="spotlight-title">${escapeHtml(item.title)}</div>
          <div class="spotlight-meta">Rekomendasi teratas minggu ini</div>
          <span class="spotlight-btn">Baca Sekarang</span>
        </div>
      </a>
    `;
  }

  function renderSections(sections, container) {
    if (!container) return;
    const validSections = (sections || []).filter(
      (sec) => sec && Array.isArray(sec.items) && sec.items.length > 0 && !SKIP_SECTIONS.has(sec.title)
    );

    if (!validSections.length) {
      container.innerHTML = '<div class="state-box">Belum ada daftar novel yang bisa ditampilkan.</div>';
      return;
    }

    container.innerHTML = validSections.map((sec) => {
      const titleHtml = `<h2 class="section-title">${escapeHtml(sec.title)}</h2>`;

      if (sec.layout === 'list') {
        const itemsHtml = sec.items.map((item) => `
          <a class="novel-desc-item" href="${detailUrl(item.url)}">
            <img src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <div class="novel-desc-body">
              <div class="novel-desc-title">${escapeHtml(item.title)}</div>
              <div class="novel-desc-text">${escapeHtml(item.description || '')}</div>
            </div>
          </a>
        `).join('');
        return `${titleHtml}<div class="novel-desc-list">${itemsHtml}</div>`;
      }

      const itemsHtml = sec.items.map((item) => `
        <a class="novel-card" href="${detailUrl(item.url)}">
          <img class="novel-cover" src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <div class="novel-card-body">
            <div class="novel-card-title">${escapeHtml(item.title)}</div>
          </div>
        </a>
      `).join('');
      return `${titleHtml}<div class="novel-grid-3">${itemsHtml}</div>`;
    }).join('');
  }

  async function loadHomeFeed() {
    const feedContainer = document.getElementById('homeFeedSections');
    const spotlightContainer = document.getElementById('homeSpotlight');

    try {
      const data = await window.API.getHome('id');
      if (spotlightContainer) {
        renderSpotlight(data.banners, spotlightContainer);
      }
      renderSections(data.sections, feedContainer);
    } catch (err) {
      if (feedContainer) {
        feedContainer.innerHTML = `<div class="state-box error-text">Gagal memuat beranda: ${escapeHtml(err.message)}</div>`;
      }
      if (spotlightContainer) {
        spotlightContainer.innerHTML = '';
      }
    }
  }

  async function loadGenreSection(genre = 'Romance') {
    const listEl = document.getElementById('genreResults');
    const titleEl = document.getElementById('genreSectionTitle');
    if (titleEl) titleEl.textContent = `Pilihan ${genre}`;
    if (!listEl) return;

    listEl.innerHTML = '<div class="state-box">Memuat cerita...</div>';
    try {
      const data = await window.API.search(genre, 'id');
      const items = (data.results || []).filter((r) => r.type === 'novel').slice(0, 6);
      if (!items.length) {
        listEl.innerHTML = '<div class="state-box">Tidak ada novel ditemukan.</div>';
        return;
      }
      listEl.innerHTML = items.map((item) => `
        <a class="novel-card" href="${detailUrl(item.url)}">
          <img class="novel-cover" src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <div class="novel-card-body">
            <div class="novel-card-title">${escapeHtml(item.title)}</div>
            <div class="novel-card-meta">${escapeHtml((item.genres || []).slice(0, 2).join(' · '))}</div>
          </div>
        </a>
      `).join('');
    } catch (err) {
      listEl.innerHTML = `<div class="state-box error-text">Gagal memuat ${escapeHtml(genre)}: ${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadHomeFeed();

    const genreChips = document.querySelectorAll('#genreChips .chip');
    genreChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        genreChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        loadGenreSection(chip.dataset.genre || chip.textContent.trim());
      });
    });

    if (document.getElementById('genreResults')) {
      loadGenreSection('Romance');
    }
  });
})();
