'use strict';

(async () => {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const params = new URLSearchParams(window.location.search);
  const chapterUrl = params.get('url');
  const novelUrl = params.get('novelUrl') || '';
  const novelTitleParam = params.get('title') || '';
  const coverParam = params.get('cover') || '';

  const contentEl = document.getElementById('readerContent');
  const novelTitleEl = document.getElementById('readerNovelTitle');
  const chapterTitleEl = document.getElementById('readerChapterTitle');
  const backDetailBtn = document.getElementById('backDetailBtn');
  const nextBtn = document.getElementById('nextChapterBtn');

  if (novelUrl) {
    backDetailBtn.href = `/detail.html?url=${encodeURIComponent(novelUrl)}`;
  }

  // Apply reader settings
  let settings = window.NoveaStorage.getSettings();
  function applySettings() {
    document.body.className = `reader-page theme-${settings.theme}`;
    contentEl.className = `reader-content font-${settings.font}`;
    contentEl.style.fontSize = `${settings.size}px`;
    document.getElementById('sizeLabel').textContent = settings.size;
    document.querySelectorAll('#themeGroup .pill').forEach((b) => b.classList.toggle('active', b.dataset.theme === settings.theme));
    document.querySelectorAll('#fontGroup .pill').forEach((b) => b.classList.toggle('active', b.dataset.font === settings.font));
  }
  applySettings();

  const settingsPanel = document.getElementById('settingsPanel');
  document.getElementById('settingsToggle').addEventListener('click', () => {
    settingsPanel.classList.toggle('open');
  });

  document.querySelectorAll('#themeGroup .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings = window.NoveaStorage.saveSettings({ theme: btn.dataset.theme });
      applySettings();
    });
  });

  document.querySelectorAll('#fontGroup .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings = window.NoveaStorage.saveSettings({ font: btn.dataset.font });
      applySettings();
    });
  });

  document.getElementById('sizeDec').addEventListener('click', () => {
    settings = window.NoveaStorage.saveSettings({ size: Math.max(14, settings.size - 1) });
    applySettings();
  });

  document.getElementById('sizeInc').addEventListener('click', () => {
    settings = window.NoveaStorage.saveSettings({ size: Math.min(28, settings.size + 1) });
    applySettings();
  });

  if (!chapterUrl) {
    contentEl.innerHTML = '<div class="state-box error-text">URL chapter tidak ditemukan.</div>';
    return;
  }

  try {
    const ch = await window.NoveaAPI.getChapter(chapterUrl);
    const displayNovel = ch.novel || novelTitleParam || 'Novea';
    novelTitleEl.textContent = displayNovel;
    chapterTitleEl.textContent = ch.title || 'Chapter';
    document.title = `${ch.title} — ${displayNovel}`;

    contentEl.innerHTML = ch.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');

    // Simpan ke riwayat baca Guest
    if (novelUrl) {
      window.NoveaStorage.saveHistory({
        novelUrl,
        novelTitle: displayNovel,
        cover: coverParam,
        chapterUrl,
        chapterTitle: ch.title,
      });
    }

    // Tombol Next Chapter
    if (ch.next) {
      const nextUrl = ch.next.startsWith('http') ? ch.next : `https://noveltoon.mobi${ch.next}`;
      nextBtn.href = `/reader.html?url=${encodeURIComponent(nextUrl)}&novelUrl=${encodeURIComponent(novelUrl)}&title=${encodeURIComponent(displayNovel)}&cover=${encodeURIComponent(coverParam)}`;
      nextBtn.style.display = 'inline-flex';
    }
  } catch (err) {
    contentEl.innerHTML = `<div class="state-box error-text">${esc(err.message)}${err.hint ? `<br><span class="muted">${esc(err.hint)}</span>` : ''}</div>`;
  }
})();