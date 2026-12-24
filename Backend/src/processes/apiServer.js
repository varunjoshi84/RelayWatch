const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const { initSocketServer } = require('../realtime/socketServer');
const errorHandler = require('../middleware/errorHandler');
const authJwt = require('../middleware/authJwt');
const requireRole = require('../middleware/requireRole');

const authRoutes = require('../routes/authRoutes');
const apiKeyRoutes = require('../routes/apiKeyRoutes');
const ingestRoutes = require('../routes/ingestRoutes');
const endpointRoutes = require('../routes/endpointRoutes');
const eventRoutes = require('../routes/eventRoutes');
const dlqRoutes = require('../routes/dlqRoutes');
const workerRoutes = require('../routes/workerRoutes');
const analyticsRoutes = require('../routes/analyticsRoutes');
const settingsRoutes = require('../routes/settingsRoutes');

function createApp() {
  const app = express();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return callback(null, true);
        }
        const allowed = env.corsOrigin.split(',').map((s) => s.trim());
        return callback(null, allowed.includes(origin));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'Idempotency-Key'],
    })
  );
  app.use(helmet());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'relaywatch-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/api-keys', apiKeyRoutes);
  app.use('/api/ingest', ingestRoutes);
  app.use('/api/endpoints', authJwt, endpointRoutes);
  app.use('/api/events', authJwt, eventRoutes);
  app.use('/api/dlq', authJwt, dlqRoutes);
  app.use('/api/workers', authJwt, workerRoutes);
  app.use('/api/analytics', authJwt, analyticsRoutes);
  app.use('/api/settings', authJwt, (req, res, next) => {
    if (req.method === 'PUT') return requireRole('admin')(req, res, next);
    return next();
  }, settingsRoutes);

  app.use(errorHandler);
  return app;
}

async function startApiServer() {
  await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);

  await new Promise((resolve) => {
    server.listen(env.port, () => {
      console.log(`[API] RelayWatch server listening on http://localhost:${env.port}`);
      resolve();
    });
  });

  return server;
}

if (require.main === module) {
  startApiServer().catch((err) => {
    console.error('[API] Failed to start:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startApiServer };
