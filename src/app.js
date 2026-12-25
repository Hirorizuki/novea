'use strict';

const path = require('node:path');
const express = require('express');
const cors = require('cors');
const novelRoutes = require('./routes/novelRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Static frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Novea', status: 'up', timestamp: new Date().toISOString() });
});

// Expose config publik Supabase ke frontend (aman karena hanya ANON key)
app.get('/api/config', (_req, res) => {
  res.json({
    ok: true,
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  });
});

app.use('/api', novelRoutes);

// 404 khusus API
app.use('/api/*', (_req, res) => {
  res.status(404).json({ ok: false, error: 'Endpoint tidak ditemukan' });
});

// Fallback ke index.html
app.use((_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.use(errorHandler);

module.exports = app;