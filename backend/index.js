import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDatabaseMode, getPool, searchItems } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const basePort = Number(process.env.PORT || 4000);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: clientOrigin,
  }),
);
app.use(express.json());

app.get('/api/health', async (_request, response) => {
  try {
    const pool = await getPool();
    if (pool) {
      await pool.query('SELECT 1');
    }

    response.json({ status: 'ok', mode: getDatabaseMode() });
  } catch (error) {
    response.json({ status: 'ok', mode: 'fallback' });
  }
});

app.get('/api/search', async (request, response) => {
  const query = String(request.query.query || '').trim();

  if (!query) {
    response.json({ query, results: [] });
    return;
  }

  try {
    const results = await searchItems(query);
    response.json({ query, results });
  } catch (error) {
    console.error('Search request failed:', error);
    response.status(500).json({ message: 'Search failed. Please try again.' });
  }
});

async function startServer(port) {
  try {
    await new Promise((resolve, reject) => {
      const server = app.listen(port, resolve);

      server.on('error', reject);
    });

    try {
      await getPool();
      console.log(`Server running on http://localhost:${port}`);
    } catch (error) {
      console.error('Database bootstrap warning:', error.message);
      console.log(`Server running on http://localhost:${port}`);
    }

    console.log(`Open the app in your browser: http://localhost:${port}`);
    console.log(`Backend API: http://localhost:${port}/api/search?query=react`);
    return;
  } catch (error) {
    if (error.code === 'EADDRINUSE' && port < basePort + 10) {
      console.warn(`Port ${port} is in use, trying ${port + 1}...`);
      await startServer(port + 1);
      return;
    }

    throw error;
  }
}

if (process.env.NODE_ENV === 'production') {
  const clientDistPath = path.join(__dirname, '..', 'frontend', 'dist');
  app.use(express.static(clientDistPath));
  app.get('*', (_request, response) => {
    response.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

startServer(basePort).catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});