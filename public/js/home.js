'use strict';

(function () {
  const SKIP_SECTIONS = new Set(['Audio', 'Telusuri novel di internet', 'Cerpen']);
  let bannerTimer = null;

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

  function getMoreQuery(sectionTitle) {
    const t = String(sectionTitle || '').toLowerCase();
    if (t.includes('terpopuler')) return 'Romance';
    if (t.includes('wajib baca')) return 'CEO';
    if (t.includes('chat story')) return 'Chat Story';
    if (t.includes('mungkin kamu sukai')) return 'Nikah';
    if (t.includes('tamat')) return 'Tamat';
    if (t.includes('genre')) return 'Action';
    return sectionTitle.replace(/[^\p{L}\p{N}\s]/gu, '').trim() || 'Romance';
  }

  function novelCardHtml(item, showMeta = false) {
    const meta = showMeta
      ? `<div class="novel-card-meta">${escapeHtml((item.genres || []).slice(0, 2).join(' · '))}</div>`
      : '';
    return `
      <a class="novel-card" href="${detailUrl(item.url)}">
        <img class="novel-cover" src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
        <div class="novel-card-body">
          <div class="novel-card-title">${escapeHtml(item.title)}</div>
          ${meta}
        </div>
      </a>
    `;
  }

  // ===== BANNER SLIDER (LIVE NOVELTOON) =====
  function renderSpotlight(banners) {
    const container = document.getElementById('spotlightContainer');
    if (!container || !Array.isArray(banners) || !banners.length) return;

    const slidesHtml = banners.map((item) => `
      <a class="banner-slide" href="${detailUrl(item.url)}">
        <img src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title || 'Rekomendasi')}" loading="lazy" />
      </a>
    `).join('');

    const dotsHtml = banners.length > 1
      ? `<div class="banner-dots" id="bannerDots">
          ${banners.map((_, i) => `<button type="button" class="banner-dot ${i === 0 ? 'active' : ''}" data-idx="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
        </div>`
      : '';

    container.innerHTML = `
      <div class="banner-slider-wrap">
        <div class="banner-slider" id="bannerSlider">${slidesHtml}</div>
        ${dotsHtml}
      </div>
    `;

    const slider = document.getElementById('bannerSlider');
    const dots = Array.from(document.querySelectorAll('#bannerDots .banner-dot'));
    if (!slider || banners.length <= 1) return;

    let currentIdx = 0;

    function updateDots(idx) {
      currentIdx = idx;
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    }

    function goToSlide(idx) {
      const target = (idx + banners.length) % banners.length;
      slider.scrollTo({ left: target * slider.clientWidth, behavior: 'smooth' });
      updateDots(target);
    }

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        goToSlide(Number(dot.dataset.idx) || 0);
      });
    });

    let scrollTick;
    slider.addEventListener('scroll', () => {
      clearTimeout(scrollTick);
      scrollTick = setTimeout(() => {
        const idx = Math.round(slider.scrollLeft / slider.clientWidth);
        updateDots(Math.max(0, Math.min(idx, banners.length - 1)));
      }, 60);
    }, { passive: true });

    if (bannerTimer) clearInterval(bannerTimer);
    bannerTimer = setInterval(() => {
      if (!document.getElementById('tab-home')?.classList.contains('active')) return;
      goToSlide(currentIdx + 1);
    }, 4500);
  }

  // ===== HOME FEED SECTIONS =====
  function renderHomeSections(sections) {
    const container = document.getElementById('homeFeedSections');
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
      const moreQ = getMoreQuery(sec.title);
      const moreBtnHtml = `<button type="button" class="btn-more" data-more-q="${escapeHtml(moreQ)}">Novel Lainnya</button>`;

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
        return `${titleHtml}<div class="novel-desc-list">${itemsHtml}</div>${moreBtnHtml}`;
      }

      // Biar grid 3 kolom rapi (nggak nyisain kartu jomblo di baris terakhir)
      const gridItems = sec.items.length >= 6 && sec.items.length % 3 !== 0
        ? sec.items.slice(0, Math.floor(sec.items.length / 3) * 3)
        : sec.items;

      const itemsHtml = gridItems.map((item) => novelCardHtml(item, false)).join('');
      return `${titleHtml}<div class="novel-grid-3">${itemsHtml}</div>${moreBtnHtml}`;
    }).join('');

    container.querySelectorAll('.btn-more').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.moreQ || 'Romance';
        switchTab('search');
        const searchInput = document.getElementById('searchInput');
        if (searchInput) searchInput.value = q;
        runSearch(q);
      });
    });
  }

  async function loadHomeFeed() {
    const feedContainer = document.getElementById('homeFeedSections');
    try {
      const data = await window.API.getHome('id');
      renderSpotlight(data.banners);
      renderHomeSections(data.sections);
    } catch (err) {
      if (feedContainer) {
        feedContainer.innerHTML = `<div class="state-box error-text">Gagal memuat beranda: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  // ===== GENRE: CAROUSEL & GRID =====
  async function loadGenreDiscovery(genre = 'Romance') {
    const carouselTitle = document.getElementById('carouselTitle');
    const carouselEl = document.getElementById('homeCarousel');
    const gridTitle = document.getElementById('gridTitle');
    const gridEl = document.getElementById('homeGrid');

    if (carouselTitle) carouselTitle.textContent = `Pilihan ${genre}`;
    if (gridTitle) gridTitle.textContent = `Populer di ${genre}`;
    if (carouselEl) carouselEl.innerHTML = '<div class="state-box">Memuat cerita...</div>';
    if (gridEl) gridEl.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Memuat rekomendasi...</div>';

    try {
      const data = await window.API.search(genre, 'id');
      const novels = (data.results || []).filter((r) => r.type === 'novel');

      if (!novels.length) {
        if (carouselEl) carouselEl.innerHTML = '<div class="state-box">Belum ada cerita.</div>';
        if (gridEl) gridEl.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Belum ada rekomendasi.</div>';
        return;
      }

      const carouselItems = novels.slice(0, 6);
      const gridItems = novels.length > 6 ? novels.slice(6, 12) : novels.slice(0, 6);

      if (carouselEl) {
        carouselEl.innerHTML = carouselItems.map((item) => novelCardHtml(item, false)).join('');
      }
      if (gridEl) {
        gridEl.innerHTML = gridItems.map((item) => novelCardHtml(item, true)).join('');
      }
    } catch (err) {
      const msg = `<div class="state-box error-text" style="grid-column: 1 / -1;">Gagal memuat ${escapeHtml(genre)}: ${escapeHtml(err.message)}</div>`;
      if (carouselEl) carouselEl.innerHTML = `<div class="state-box error-text">Gagal memuat cerita.</div>`;
      if (gridEl) gridEl.innerHTML = msg;
    }
  }

  // ===== SEARCH TAB =====
  async function runSearch(query) {
    const resultsEl = document.getElementById('searchResults');
    if (!resultsEl || !query.trim()) return;
    resultsEl.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Mencari...</div>';

    try {
      const data = await window.API.search(query.trim(), 'id');
      const items = (data.results || []).filter((r) => r.type === 'novel');
      if (!items.length) {
        resultsEl.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Novel tidak ditemukan.</div>';
        return;
      }
      resultsEl.innerHTML = items.map((item) => novelCardHtml(item, true)).join('');
    } catch (err) {
      resultsEl.innerHTML = `<div class="state-box error-text" style="grid-column: 1 / -1;">Error: ${escapeHtml(err.message)}</div>`;
    }
  }

  // ===== RESUME & LIBRARY =====
  function renderResume() {
    const section = document.getElementById('resumeSection');
    const list = document.getElementById('resumeList');
    if (!section || !list || !window.Storage?.getHistory) return;

    const history = window.Storage.getHistory() || [];
    if (!history.length) {
      section.style.display = 'none';
      return;
    }

    section.style.display = 'block';
    list.innerHTML = history.slice(0, 2).map((h) => `
      <a class="resume-item" href="${detailUrl(h.novelUrl || h.url || '')}">
        <img src="${escapeHtml(h.cover || '')}" alt="${escapeHtml(h.title)}" loading="lazy" />
        <div class="resume-info">
          <div class="resume-title">${escapeHtml(h.title)}</div>
          <div class="resume-sub">${escapeHtml(h.chapterTitle || 'Lanjutkan membaca')}</div>
        </div>
        <span class="badge">Baca</span>
      </a>
    `).join('');
  }

  function renderLibrary(tab = 'bookmarks') {
    const el = document.getElementById('libraryContent');
    if (!el || !window.Storage) return;

    const items = tab === 'bookmarks'
      ? (window.Storage.getBookmarks?.() || [])
      : (window.Storage.getHistory?.() || []);

    const statB = document.getElementById('statBookmarks');
    const statH = document.getElementById('statHistory');
    if (statB) statB.textContent = String((window.Storage.getBookmarks?.() || []).length);
    if (statH) statH.textContent = String((window.Storage.getHistory?.() || []).length);

    if (!items.length) {
      el.innerHTML = `<div class="state-box">${tab === 'bookmarks' ? 'Belum ada bookmark.' : 'Belum ada riwayat baca.'}</div>`;
      return;
    }

    el.innerHTML = `<div class="novel-grid">${items.map((item) => `
      <a class="novel-card" href="${detailUrl(item.novelUrl || item.url || '')}">
        <img class="novel-cover" src="${escapeHtml(item.cover || '')}" alt="${escapeHtml(item.title)}" loading="lazy" />
        <div class="novel-card-body">
          <div class="novel-card-title">${escapeHtml(item.title)}</div>
          <div class="novel-card-meta">${escapeHtml(item.chapterTitle || '')}</div>
        </div>
      </a>
    `).join('')}</div>`;
  }

  // ===== TAB NAVIGATION =====
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    if (tabName === 'library') {
      const activeSub = document.querySelector('.sub-tab.active')?.dataset.lib || 'bookmarks';
      renderLibrary(activeSub);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadHomeFeed();
    loadGenreDiscovery('Romance');
    renderResume();
    renderLibrary('bookmarks');

    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('quickSearchBtn')?.addEventListener('click', () => {
      switchTab('search');
      document.getElementById('searchInput')?.focus();
    });

    const homeChips = document.querySelectorAll('#homeChips .chip');
    homeChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        homeChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        loadGenreDiscovery(chip.dataset.q || chip.textContent.trim());
      });
    });

    const searchForm = document.getElementById('searchForm');
    const searchInput = document.getElementById('searchInput');
    searchForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch(searchInput?.value || '');
    });

    document.querySelectorAll('#searchChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const q = chip.dataset.q || chip.textContent.trim();
        if (searchInput) searchInput.value = q;
        runSearch(q);
      });
    });

    const subTabs = document.querySelectorAll('.sub-tab');
    subTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        subTabs.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderLibrary(btn.dataset.lib);
      });
    });
  });
})();
