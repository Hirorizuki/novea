'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const cheerio = require('cheerio');

const BASE = 'https://noveltoon.mobi';
const UA = process.env.NOVELTOON_UA || 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Mobile Safari/537.36';
const settings = { cookie: process.env.NOVELTOON_COOKIE || '', delay: 3000, timeout: 30000, verbose: false };
let lastRequest = 0;
let queue = Promise.resolve();

const log = (m) => process.stderr.write(`[noveltoon] ${m}\n`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (message, hint) => Object.assign(new Error(message), { hint });
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function setAuth({ cookie } = {}) {
  if (cookie !== undefined) settings.cookie = cookie;
}

function mapHttpError(status) {
  if (status === 403) return 'Akses ditolak. Coba lagi nanti atau isi NOVELTOON_COOKIE dari browser sendiri.';
  if (status === 404) return 'Halaman tidak ada. Salin URL dari hasil search.';
  if (status === 429) return 'Terlalu sering. Tunggu lalu naikkan --delay.';
  if (status >= 500) return 'Server bermasalah. Coba lagi nanti.';
  return 'Cek URL dan koneksi.';
}

function checkUrl(input) {
  let url;
  try {
    url = new URL(input, BASE);
  } catch {
    throw fail('URL tidak valid', 'Contoh: https://noveltoon.mobi/id/judul?content_id=123');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'noveltoon.mobi') {
    throw fail('Hanya URL https://noveltoon.mobi', 'Domain lain belum terekam di trace.');
  }
  return url.href;
}

/** Semua request diantrekan supaya jedanya selalu terjaga. */
function getHtml(url) {
  const job = queue.then(() => fetchHtml(url));
  queue = job.catch(() => {});
  return job;
}

async function fetchHtml(url) {
  const headers = { 'user-agent': UA, accept: 'text/html', 'accept-language': 'id-ID,id;q=0.9,en;q=0.7', referer: `${BASE}/` };
  if (settings.cookie) headers.cookie = settings.cookie;

  for (let attempt = 0; ; attempt++) {
    await sleep(Math.max(0, lastRequest + settings.delay - Date.now()));
    lastRequest = Date.now();
    let res;
    let text;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(settings.timeout) });
      text = await res.text();
    } catch (err) {
      if (attempt < 3) {
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      throw fail(`Gagal jaringan: ${err.cause?.code || err.message}`, 'Cek koneksi atau naikkan --timeout.');
    }
    if (settings.verbose) log(`GET ${url} -> ${res.status}`);
    if (res.ok) return text;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      const after = Number(res.headers.get('retry-after'));
      await sleep(after > 0 ? Math.min(after, 60) * 1000 : 3000 * 2 ** attempt);
      continue;
    }
    throw fail(`HTTP ${res.status}`, mapHttpError(res.status));
  }
}

function parseHome(html) {
  const $ = cheerio.load(html);

  const normalizeItem = (el) => {
    const item = $(el);
    const linkEl = item.is('a') ? item : item.find('a').first();
    const href = linkEl.attr('href') || item.closest('a').attr('href');
    if (!href) return null;

    let url;
    try {
      url = new URL(href, BASE);
    } catch {
      return null;
    }

    const img = item.find('img').first();
    const title = clean(
      item.find('.content-title.list-module-content-title, .content-title, .short-story-title, .title').first().text() ||
      img.attr('alt') ||
      linkEl.attr('title')
    );
    if (!title) return null;

    const description = clean(item.find('.content-description').first().text()) || null;
    const badge = clean(item.find('.status, .label-item, .end, .up').first().text()) || null;

    return {
      id: url.searchParams.get('content_id') || null,
      title,
      cover: img.attr('data-src') || img.attr('src') || null,
      description,
      badge,
      url: url.href,
    };
  };

  const banners = $('.banner-wap a, .banner-images a').map((_, el) => {
    const a = $(el);
    const href = a.attr('href');
    const img = a.find('img').first();
    if (!href || !img.length) return null;
    try {
      const url = new URL(href, BASE);
      return {
        title: clean(img.attr('alt') || a.attr('title') || 'Rekomendasi'),
        cover: img.attr('data-src') || img.attr('src') || null,
        url: url.href,
      };
    } catch {
      return null;
    }
  }).get();

  const sections = [];
  $('.container-list').each((_, secEl) => {
    const sec = $(secEl);
    const title = clean(sec.find('.list-title, .list-title-2, .dec-title').first().text());
    if (!title) return;

    const isListWithDesc = sec.find('.list-module-content .list-module-item').length > 0;
    const rawItems = isListWithDesc
      ? sec.find('.list-module-item').toArray()
      : sec.find('.three-module-content a, .like-content-item, .new-content-item, .top-content-item, .short-story-item').toArray();

    const seen = new Set();
    const items = [];
    for (const raw of rawItems) {
      const parsed = normalizeItem(raw);
      if (parsed && !seen.has(parsed.url)) {
        seen.add(parsed.url);
        items.push(parsed);
      }
    }

    if (items.length) {
      sections.push({
        title,
        layout: isListWithDesc ? 'list' : 'grid',
        items,
      });
    }
  });

  if (!banners.length && !sections.length) {
    throw fail('Struktur beranda NovelToon tidak dikenali', 'Cek kembali URL https://noveltoon.mobi/id');
  }

  return { banners, sections };
}

function parseCatalog(html, currentUrl) {
  const $ = cheerio.load(html);
  const parsedUrl = new URL(currentUrl);
  const page = Number(parsedUrl.searchParams.get('page')) || 1;

  const normalizeCatalogItem = (el) => {
    const item = $(el);
    const linkEl = item.is('a') ? item : item.find('a').first();
    const href = linkEl.attr('href') || item.closest('a').attr('href');
    if (!href) return null;

    let url;
    try {
      url = new URL(href, BASE);
    } catch {
      return null;
    }

    if (!url.searchParams.get('content_id') && !/\/detail\/\d+/.test(url.pathname)) {
      return null;
    }

    const img = item.find('img').first();
    const title = clean(
      item.find('.recommend-comics-title, .content-title, .title, h3, h4').first().text() ||
      img.attr('alt') ||
      linkEl.attr('title')
    );
    if (!title) return null;

    const genresRaw = clean(item.find('.comics-type, .content-tag, .tags, .desc').first().text());
    const views = clean(item.find('.hot, .view, .views, .read-count, .hot-num').first().text()) || null;
    const badge = clean(item.find('.end, .up, .status, .label-item').first().text()) || null;

    return {
      id: url.searchParams.get('content_id') || url.pathname.match(/\/detail\/(\d+)/)?.[1] || null,
      title,
      cover: img.attr('data-src') || img.attr('src') || null,
      genres: genresRaw ? genresRaw.split(/[|\/]/).map((g) => clean(g)).filter(Boolean) : [],
      views,
      badge,
      url: url.href,
    };
  };

  const seen = new Set();
  const items = [];
  const candidates = $('.recommend-item, .list-module-item, .genre-item, .content-item, .novel-item, .comics-item').toArray();

  for (const el of candidates) {
    const parsed = normalizeCatalogItem(el);
    if (parsed && !seen.has(parsed.url)) {
      seen.add(parsed.url);
      items.push(parsed);
    }
  }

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

function parseSearch(html) {
  const $ = cheerio.load(html);
  if (!$('.search-content').length) throw fail('Struktur halaman pencarian tidak dikenali', 'Situs berubah atau halaman diblokir.');
  const pick = (selector, type) => $(`${selector} .recommend-item`).map((_, el) => {
    const item = $(el);
    const href = item.find('a').attr('href');
    if (!href) return null;
    const url = new URL(href, BASE);
    const img = item.find('img.cover');
    return {
      type,
      id: url.searchParams.get('content_id'),
      title: clean(item.find('.recommend-comics-title').text()),
      genres: clean(item.find('.comics-type').text()).split('/').filter(Boolean),
      cover: img.attr('data-src') || img.attr('src') || null,
      url: url.href,
    };
  }).get();
  return [...pick('.novel-result', 'novel'), ...pick('.audio-result', 'audio')];
}

/** Daftar episode tertanam di halaman sebagai: data = JSON.parse('...') */
function parseEpisodeData(html) {
  const match = html.match(/data = JSON\.parse\('((?:\\.|[^'\\])*)'\)/);
  if (!match) throw fail('Daftar episode tidak ditemukan', 'Pastikan URL halaman detail. Kalau benar, struktur situs berubah.');
  const unescaped = match[1].replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_, c) => {
    if (c.length > 1) return String.fromCharCode(parseInt(c.slice(1), 16));
    return { n: '\n', r: '\r', t: '\t' }[c] || c;
  });
  return JSON.parse(unescaped);
}

function parseInfo(html, url) {
  const $ = cheerio.load(html);
  const id = new URL(url).searchParams.get('content_id') || html.match(/\/watch\/(\d+)\//)?.[1];
  const base = `${new URL(url).pathname.split('/')[1]}/watch/${id}`;
  const episodes = parseEpisodeData(html).map((e) => ({
    id: e.id,
    number: e.weight,
    title: clean(e.title),
    locked: Boolean(e.is_fee),
    audio: e.is_fee ? null : e.audio?.file_url || null,
    url: `${BASE}/${base}/${e.id}`,
  })).sort((a, b) => a.number - b.number);
  return {
    id,
    title: clean($('h1.detail-title').text()),
    author: clean($('.detail-author.web-author').text()).replace(/^[^:]*:\s*/, ''),
    score: Number(clean($('.detail-score span').first().text())) || null,
    description: $('.detail-desc-info').text().trim(),
    genres: $('.detail-tag-item').map((_, el) => clean($(el).text())).get(),
    cover: $('meta[property="og:image"]').attr('content') || null,
    url,
    totalEpisodes: episodes.length,
    episodes,
  };
}

function parseChapter(html, url) {
  if (/let showLock\s*=\s*true/.test(html)) throw fail('Chapter terkunci', 'Baca lewat aplikasi/pembelian resmi.');
  const $ = cheerio.load(html);
  const paragraphs = $('.watch-chapter-detail p.watch-page-fiction-content')
    .map((_, el) => $(el).text().trim()).get().filter(Boolean);
  if (!paragraphs.length) throw fail('Isi chapter kosong', 'Mungkin terkunci, berupa komik, atau struktur situs berubah.');
  const ids = new URL(url).pathname.match(/\/watch\/(\d+)\/(\d+)/);
  return {
    contentId: ids?.[1] || null,
    episodeId: ids?.[2] || null,
    novel: clean($('.watch-nav-title.content-title').text()),
    title: clean($('h1.watch-chapter-title').text()),
    paragraphs,
    content: paragraphs.join('\n\n'),
    next: $('a.reader-next-episode').attr('href') || null,
    url,
  };
}

async function getHome({ lang = 'id' } = {}) {
  if (!/^[a-z]{2}$/.test(lang)) throw fail('Kode bahasa tidak valid', 'Hanya "id" yang terverifikasi.');
  const data = parseHome(await getHtml(`${BASE}/${lang}`));
  return { ok: true, ...data };
}

async function getCatalog(input) {
  const url = checkUrl(input || `${BASE}/id/genre/2/0/0`);
  const html = await getHtml(url);
  return { ok: true, ...parseCatalog(html, url) };
}

async function search(word, { lang = 'id' } = {}) {
  if (!clean(word)) throw fail('Kata kunci kosong', 'Contoh: search "Casino"');
  if (!/^[a-z]{2}$/.test(lang)) throw fail('Kode bahasa tidak valid', 'Hanya "id" yang terverifikasi.');
  const results = parseSearch(await getHtml(`${BASE}/${lang}/search?word=${encodeURIComponent(word)}`));
  return { ok: true, query: word, total: results.length, results };
}

async function getInfo(input) {
  const url = checkUrl(input);
  return { ok: true, ...parseInfo(await getHtml(url), url) };
}

async function getChapter(input) {
  const url = checkUrl(input);
  if (!/\/watch\/\d+\/\d+/.test(url)) throw fail('Bukan URL chapter', 'Format: /id/watch/<contentId>/<episodeId>');
  return { ok: true, ...parseChapter(await getHtml(url), url) };
}

async function download(input, { from = 1, to = Infinity, saveDir = './novel', format = 'txt' } = {}) {
  if (!['txt', 'json'].includes(format)) throw fail('Format harus txt atau json', 'Pakai --format txt');
  if (Number.isNaN(Number(from)) || Number.isNaN(Number(to))) throw fail('--from/--to harus angka', 'Contoh: --from 1 --to 10');
  const info = await getInfo(input);
  const slug = info.title.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '').slice(0, 60) || 'novel';
  const dir = path.join(saveDir, `${slug}_${info.id}`);
  await fs.mkdir(dir, { recursive: true });
  const results = [];
  for (const ep of info.episodes.filter((e) => e.number >= Number(from) && e.number <= Number(to))) {
    const file = path.join(dir, `${String(ep.number).padStart(4, '0')}_${ep.id}.${format}`);
    const base = { number: ep.number, title: ep.title };
    if (ep.locked) {
      results.push({ ...base, ok: false, skipped: true, error: 'Terkunci/berbayar' });
      continue;
    }
    try {
      if (await fs.access(file).then(() => true, () => false)) {
        results.push({ ...base, ok: true, file, cached: true });
        continue;
      }
      const chapter = await getChapter(ep.url);
      await fs.writeFile(file, format === 'json' ? JSON.stringify(chapter, null, 2) : `${chapter.title}\n\n${chapter.content}\n`);
      results.push({ ...base, ok: true, file });
      log(`${ep.number}/${info.totalEpisodes} ${ep.title}`);
    } catch (err) {
      results.push({ ...base, ok: false, error: err.message, hint: err.hint });
    }
  }
  const failed = results.filter((r) => !r.ok && !r.skipped).length;
  return {
    ok: failed === 0 && results.length > 0,
    title: info.title,
    folder: dir,
    total: results.length,
    successful: results.filter((r) => r.ok).length,
    skipped: results.filter((r) => r.skipped).length,
    failed,
    results,
  };
}

async function batch(inputs, task) {
  const results = [];
  for (const input of inputs) {
    try {
      results.push({ input, ...(await task(input)) });
    } catch (err) {
      results.push({ input, ok: false, error: err.message, hint: err.hint });
    }
  }
  const successful = results.filter((r) => r.ok).length;
  return { ok: successful === results.length, total: results.length, successful, failed: results.length - successful, results };
}

function parseInput(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

async function main(argv) {
  const [command, ...rest] = argv;
  const inputs = [];
  const opts = {};
  const flags = { '--lang': 'lang', '--from': 'from', '--to': 'to', '--save': 'saveDir', '--format': 'format', '--batch': 'batch', '--delay': 'delay', '--timeout': 'timeout', '-o': 'output' };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--verbose') settings.verbose = true;
    else if (flags[rest[i]]) {
      if (rest[i + 1] === undefined) throw fail(`Nilai ${rest[i]} kosong`, 'Lihat komentar di atas file.');
      opts[flags[rest[i]]] = rest[++i];
    } else if (rest[i].startsWith('-')) throw fail(`Opsi tidak dikenal: ${rest[i]}`, 'Lihat komentar di atas file.');
    else inputs.push(rest[i]);
  }
  if (opts.delay !== undefined) settings.delay = Math.max(1000, Number(opts.delay) || 3000);
  if (opts.timeout !== undefined) settings.timeout = Math.max(1000, Number(opts.timeout) || 30000);

  const tasks = {
    home: () => getHome(opts),
    catalog: (v) => getCatalog(v),
    search: (v) => search(v, opts),
    info: getInfo,
    chapter: getChapter,
    download: (v) => download(v, opts),
  };
  if (!Object.hasOwn(tasks, command || '')) throw fail('Perintah: home | catalog | search | info | chapter | download', 'Contoh: node noveltoon.js search "Casino"');
  if (command === 'home') {
    const result = await getHome(opts);
    const json = `${JSON.stringify(result, null, 2)}\n`;
    if (opts.output) await fs.writeFile(opts.output, json);
    process.stdout.write(json);
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (opts.batch) inputs.push(...parseInput(await fs.readFile(opts.batch, 'utf8')));
  if (!inputs.length && command !== 'catalog') throw fail('Input kosong', 'Berikan kata kunci atau URL.');

  const result = command === 'catalog'
    ? await getCatalog(inputs[0])
    : inputs.length === 1
      ? await tasks[command](inputs[0])
      : await batch(inputs, tasks[command]);
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (opts.output) await fs.writeFile(opts.output, json);
  process.stdout.write(json);
  if (!result.ok) process.exitCode = 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((err) => {
    process.stdout.write(`${JSON.stringify({ ok: false, error: err.message, hint: err.hint || 'Jalankan dengan --verbose.' })}\n`);
    process.exitCode = 1;
  });
}

module.exports = {
  getHome,
  getCatalog,
  search,
  getInfo,
  getChapter,
  download,
  batch,
  parseInput,
  parseHome,
  parseCatalog,
  parseSearch,
  parseInfo,
  parseChapter,
  mapHttpError,
  setAuth,
};
