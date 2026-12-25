'use strict';

function mapStatusCode(err) {
  const msg = String(err.message || '');
  if (/kosong|tidak valid|harus|bukan url|hanya url/i.test(msg)) return 400;
  if (/terkunci/i.test(msg)) return 403;
  if (/HTTP 403/i.test(msg)) return 403;
  if (/HTTP 404|tidak ditemukan/i.test(msg)) return 404;
  if (/HTTP 429/i.test(msg)) return 429;
  if (/HTTP 5\d\d/i.test(msg)) return 502;
  return err.statusCode || 500;
}

function errorHandler(err, _req, res, _next) {
  const status = mapStatusCode(err);
  res.status(status).json({
    ok: false,
    error: err.message || 'Terjadi kesalahan pada server',
    hint: err.hint || null,
  });
}

module.exports = errorHandler;