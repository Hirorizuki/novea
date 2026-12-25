function parseCatalog(html, currentUrl) {
  const $ = cheerio.load(html);
  const parsedUrl = new URL(currentUrl);
  const page = Number(parsedUrl.searchParams.get('page')) || 1;

  const seen = new Set();
  const items = [];

  $('.genre-content a.genre-item-box, a.genre-item-box').each((_, el) => {
    const a = $(el);
    const href = a.attr('href');
    if (!href) return;

    let url;
    try {
      url = new URL(href, BASE);
    } catch {
      return;
    }

    if (seen.has(url.href)) return;

    const img = a.find('.genre-item-image img, img').first();
    const title = clean(a.find('.genre-item-title').first().text() || img.attr('alt'));
    if (!title) return;

    const genresRaw = clean(a.find('.genre-item-label').first().text());
    const genres = genresRaw ? genresRaw.split('|').map((g) => clean(g)).filter(Boolean) : [];
    const views = clean(a.find('.genre-item-num span').last().text()) || null;
    const isEnd = genres.some((g) => g.toLowerCase() === 'tamat');

    seen.add(url.href);
    items.push({
      id: url.searchParams.get('content_id') || url.pathname.match(/\/detail\/(\d+)/)?.[1] || null,
      title,
      cover: img.attr('data-src') || img.attr('src') || null,
      genres,
      views,
      badge: isEnd ? 'END' : null,
      url: url.href,
    });
  });

  // Ambil filter link genre/sort jika ada di DOM
  const seenFilters = new Set();
  const filters = [];
  $('a[href*="/genre/"]').each((_, el) => {
    const a = $(el);
    const label = clean(a.text());
    const href = a.attr('href');
    if (!label || !href || label.length > 28) return;
    try {
      const full = new URL(href, BASE).href;
      if (seenFilters.has(full)) return;
      seenFilters.add(full);
      filters.push({ label, url: full, active: full === currentUrl || a.hasClass('active') });
    } catch {
      // skip invalid url
    }
  });

  // Deteksi pagination dari link sebelumnya/selanjutnya
  let prevUrl = null;
  let nextUrl = null;
  $('a').each((_, el) => {
    const a = $(el);
    const text = clean(a.text()).toLowerCase();
    const href = a.attr('href');
    if (!href) return;
    try {
      if (text.includes('sebelumnya') || text.includes('prev')) {
        prevUrl = new URL(href, currentUrl).href;
      } else if (text.includes('selanjutnya') || text.includes('next')) {
        nextUrl = new URL(href, currentUrl).href;
      }
    } catch {
      // skip
    }
  });

  if (!items.length) {
    throw fail('Daftar katalog tidak ditemukan', 'Cek apakah URL katalog valid atau struktur halaman berubah.');
  }

  return {
    url: currentUrl,
    page,
    total: items.length,
    filters,
    items,
    pagination: {
      page,
      hasPrev: Boolean(prevUrl) || page > 1,
      hasNext: Boolean(nextUrl) || items.length >= 10,
      prevUrl,
      nextUrl,
    },
  };
}
