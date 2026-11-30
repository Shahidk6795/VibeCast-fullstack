import dotenv from 'dotenv';
dotenv.config();

const REQUIRED_ENV = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET', 'GOOGLE_CLIENT_ID'];
const missingEnv = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnv.join(', ')}`);
  process.exit(1);
}

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import pool from './db.js';
import * as saavn from './utils/saavnNative.js';

import createAuthRouter from './routes/auth.js';
import artistRoutes from './routes/artistRoutes.js';
import trackRoutes from './routes/trackRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';
import likesRoutes from './routes/likesRoutes.js';
import moodsRoutes from './routes/moodsRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import albumRoutes from './routes/albumRoutes.js';

const app = express();

app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const isProd = process.env.NODE_ENV === 'production';

const allowedOrigins = new Set([
  'https://vibe-cast-fullstack.vercel.app',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.replace(/\/$/, '')] : []),
  ...(!isProd ? ['http://localhost:5173', 'http://localhost:4173'] : [])
]);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser health checks / curl (no Origin header)
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Cap JSON body size to prevent payload flooding
app.use(express.json({ limit: '100kb' }));

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' }
});

const searchLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 min
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many search requests. Please slow down.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health & Uptime endpoints (exempt from rate limits)
app.get('/', (_req, res) => res.status(200).send("VibeCast API is awake!"));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', db: 'Connected to MySQL!' });
  } catch (err) {
    console.error("Health check DB error:", err.message);
    res.status(500).json({ error: 'Database failed' });
  }
});

// Native Search API
app.get('/api/search', searchLimiter, async (req, res) => {
  try {
    const q = String(req.query.query || '').trim().slice(0, 100);
    if (!q) {
      return res.json({ success: true, data: { results: [], albums: [] } });
    }

    const [songs, albums] = await Promise.all([
      saavn.searchSongs(q, 20).catch(() => []),
      saavn.searchAlbums(q, 12).catch(() => [])
    ]);

    res.json({
      success: true,
      data: { results: songs, albums }
    });
  } catch (error) {
    console.error("Search Error:", error.message);
    res.status(500).json({ error: "Search failed" });
  }
});

app.use('/api/auth', authLimiter, createAuthRouter(pool));
app.use('/api', apiLimiter);

app.use('/api/artists', artistRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/likes', likesRoutes);
app.use('/api/moods', moodsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/albums', albumRoutes);

// 404 JSON fallback for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Global JSON error handler (catches malformed JSON, Multer, CORS, etc.)
app.use((err, _req, res, _next) => {
  console.error('Unhandled Error:', err.message);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File too large. Maximum size is 5 MB.' });
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  if (err.message?.includes('Only JPG, PNG, and WEBP')) {
    return res.status(400).json({ error: err.message });
  }

  return res.status(err.status || 500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => console.log(`🚀 Server running on ${PORT}!`));

let isShuttingDown = false;
const shutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Closing HTTP server and DB pool...`);

  const forceExit = setTimeout(() => {
    console.error('Shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000);
  forceExit.unref();

  server.close(async () => {
    try {
      await pool.end();
      console.log('MySQL pool closed cleanly.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing MySQL pool:', err.message);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));