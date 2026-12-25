'use strict';

(async () => {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  function renderNovelCards(container, items) {
    if (!items || !items.length) {
      container.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Novel tidak ditemukan.</div>';
      return;
    }
    container.innerHTML = items.map((item) => {
      const genres = (item.genres || []).slice(0, 2).join(' · ') || item.type || 'Novel';
      const detailUrl = `/detail.html?url=${encodeURIComponent(item.url)}`;
      return `
        <a class="novel-card" href="${detailUrl}">
          <img class="novel-cover" src="${esc(item.cover || '')}" alt="${esc(item.title)}" loading="lazy" />
          <div class="novel-card-body">
            <div class="novel-card-title">${esc(item.title)}</div>
            <div class="novel-card-meta">${esc(genres)}</div>
          </div>
        </a>
      `;
    }).join('');
  }

  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));
    document.getElementById(`tab-${tabName}`)?.classList.add('active');
    document.querySelector(`.nav-item[data-tab="${tabName}"]`)?.classList.add('active');
    if (tabName === 'library') renderLibrary(currentLibTab);
    if (tabName === 'profile') updateProfileStats();
  }

  // Bottom nav
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Resume reading
  function renderResume() {
    const history = window.NoveaStorage.getHistory();
    const section = document.getElementById('resumeSection');
    const list = document.getElementById('resumeList');
    if (!history.length) {
      section.style.display = 'none';
      return;
    }
    section.style.display = 'block';
    list.innerHTML = history.slice(0, 3).map((item) => {
      const readUrl = `/reader.html?url=${encodeURIComponent(item.chapterUrl)}&novelUrl=${encodeURIComponent(item.novelUrl)}&title=${encodeURIComponent(item.novelTitle || '')}&cover=${encodeURIComponent(item.cover || '')}`;
      return `
        <a class="resume-item" href="${readUrl}">
          <img src="${esc(item.cover || '')}" alt="${esc(item.novelTitle)}" loading="lazy" />
          <div class="resume-info">
            <div class="resume-title">${esc(item.novelTitle)}</div>
            <div class="resume-sub">${esc(item.chapterTitle || 'Lanjut membaca')}</div>
          </div>
          <span class="badge">Baca</span>
        </a>
      `;
    }).join('');
  }

  // Search
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');

  async function doSearch(query) {
    searchResults.innerHTML = '<div class="state-box" style="grid-column: 1 / -1;">Mencari novel...</div>';
    try {
      const data = await window.NoveaAPI.search(query);
      renderNovelCards(searchResults, data.results.filter((r) => r.type === 'novel'));
    } catch (err) {
      searchResults.innerHTML = `<div class="state-box error-text" style="grid-column: 1 / -1;">${esc(err.message)}</div>`;
    }
  }

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (q) doSearch(q);
  });

  // Home chips
  document.querySelectorAll('#homeChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.q;
      searchInput.value = q;
      switchTab('search');
      doSearch(q);
    });
  });

  // Library
  let currentLibTab = 'bookmarks';
  const libraryContent = document.getElementById('libraryContent');

  function renderLibrary(type) {
    currentLibTab = type;
    document.querySelectorAll('.sub-tab').forEach((b) => b.classList.toggle('active', b.dataset.lib === type));
    if (type === 'bookmarks') {
      const items = window.NoveaStorage.getBookmarks();
      if (!items.length) {
        libraryContent.innerHTML = '<div class="state-box">Belum ada bookmark. Buka detail novel lalu tekan simpan.</div>';
        return;
      }
      libraryContent.innerHTML = `<div class="novel-grid">${items.map((item) => `
        <a class="novel-card" href="/detail.html?url=${encodeURIComponent(item.url)}">
          <img class="novel-cover" src="${esc(item.cover || '')}" alt="${esc(item.title)}" loading="lazy" />
          <div class="novel-card-body">
            <div class="novel-card-title">${esc(item.title)}</div>
            <div class="novel-card-meta">${esc(item.author || 'Novel')}</div>
          </div>
        </a>
      `).join('')}</div>`;
    } else {
      const items = window.NoveaStorage.getHistory();
      if (!items.length) {
        libraryContent.innerHTML = '<div class="state-box">Belum ada riwayat baca.</div>';
        return;
      }
      libraryContent.innerHTML = `<div class="resume-list">${items.map((item) => `
        <a class="resume-item" href="/reader.html?url=${encodeURIComponent(item.chapterUrl)}&novelUrl=${encodeURIComponent(item.novelUrl)}&title=${encodeURIComponent(item.novelTitle || '')}&cover=${encodeURIComponent(item.cover || '')}">
          <img src="${esc(item.cover || '')}" alt="${esc(item.novelTitle)}" loading="lazy" />
          <div class="resume-info">
            <div class="resume-title">${esc(item.novelTitle)}</div>
            <div class="resume-sub">${esc(item.chapterTitle || 'Chapter terakhir')}</div>
          </div>
          <span class="badge">Lanjut</span>
        </a>
      `).join('')}</div>`;
    }
  }

  document.querySelectorAll('.sub-tab').forEach((btn) => {
    btn.addEventListener('click', () => renderLibrary(btn.dataset.lib));
  });

  // Profile & Auth
  function updateProfileStats() {
    document.getElementById('statBookmarks').textContent = window.NoveaStorage.getBookmarks().length;
    document.getElementById('statHistory').textContent = window.NoveaStorage.getHistory().length;
  }

  const authBtn = document.getElementById('authBtn');
  const authNote = document.getElementById('authNote');
  const authState = await window.NoveaAuth.init();

  if (authState.user) {
    const name = authState.user.user_metadata?.full_name || authState.user.email || 'Reader';
    const avatarUrl = authState.user.user_metadata?.avatar_url;
    document.getElementById('modeBadge').textContent = 'Google';
    document.getElementById('profileName').textContent = name;
    document.getElementById('profileSub').textContent = authState.user.email || 'Akun terhubung';
    if (avatarUrl) {
      document.getElementById('profileAvatar').innerHTML = `<img src="${esc(avatarUrl)}" alt="${esc(name)}" />`;
    } else {
      document.getElementById('profileAvatar').textContent = name[0].toUpperCase();
    }
    authBtn.textContent = 'Keluar';
    authBtn.classList.remove('btn-primary');
    authBtn.classList.add('btn-outline');
    authBtn.onclick = async () => {
      await window.NoveaAuth.signOut();
      window.location.reload();
    };
  } else if (!authState.configured) {
    authBtn.disabled = true;
    authBtn.style.opacity = '0.6';
    authNote.textContent = 'Isi SUPABASE_URL & SUPABASE_ANON_KEY di Vercel untuk mengaktifkan Login Google.';
  } else {
    authBtn.onclick = async () => {
      try {
        await window.NoveaAuth.signInWithGoogle();
      } catch (err) {
        authNote.textContent = err.message;
      }
    };
  }

  // Initial load
  renderResume();
  updateProfileStats();
  try {
    const homeData = await window.NoveaAPI.search('Romance');
    renderNovelCards(document.getElementById('homeGrid'), homeData.results.filter((r) => r.type === 'novel').slice(0, 8));
  } catch (err) {
    document.getElementById('homeGrid').innerHTML = `<div class="state-box error-text" style="grid-column: 1 / -1;">${esc(err.message)}</div>`;
  }
})();