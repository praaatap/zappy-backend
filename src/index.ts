import express from 'express';
import client from 'prom-client';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import connectDB from './core/config/db';
import http from 'http';
import { config } from './core/config/environment';
import { globalRateLimiter } from './api/middlewares/rateLimiter';
import { errorHandler, logger } from './api/middlewares/errorHandler';
import { morganStream } from './core/utils/logger';
import { startZapWorker, stopZapWorker } from './workers/zapWorker';
import { startScheduler, stopScheduler, startSchedulerWorker } from './core/config/scheduler';
import { startSystemWorker, stopSystemWorker } from './workers/systemWorker';
import { scheduleSystemJobs } from './core/queues/systemQueue';
import { initSocket } from './core/utils/socket';

// Route Imports
import authRoutes from './api/routes/auth';
import workflowRoutes from './api/routes/workflows';
import webhookRoutes from './api/routes/webhooks';
import executionRoutes from './api/routes/executions';
import zapRoutes from './api/routes/zap';
import statsRoutes from './api/routes/stats';
import templateRoutes from './api/routes/templates';
import integrationRoutes from './api/routes/integrations';
import apiKeyRoutes from './api/routes/apiKeys';
import auditLogRoutes from './api/routes/auditLogs';
import queueRoutes from './api/routes/bullboard';
import builderRoutes from './api/routes/builder';
import aiRoutes from './api/routes/ai';
import webhookLogsRoutes from './api/routes/webhookLogs';
import { setupSwagger } from './api/swagger';

// ─────────────────────────────────────────────
// App & Server Setup
// ─────────────────────────────────────────────
const app = express();
// Documentation setup
setupSwagger(app as any);
const server = http.createServer(app);
initSocket(server);

// ─────────────────────────────────────────────
// Prometheus Metrics
// ─────────────────────────────────────────────
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'zappy_api_' });

const httpRequestsTotal = new client.Counter({
  name: 'zappy_api_http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

const httpRequestDuration = new client.Histogram({
  name: 'zappy_api_http_request_duration_ms',
  help: 'Duration of HTTP requests in milliseconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000],
});

app.use((req, res, next) => {
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    httpRequestsTotal.inc({ method: req.method, route, status: res.statusCode });
    end({ method: req.method, route, status: res.statusCode });
  });
  next();
});

// ─────────────────────────────────────────────
// Core Middleware
// ─────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: config.ALLOWED_ORIGINS,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined', { stream: morganStream }));
app.use(globalRateLimiter);

// ─────────────────────────────────────────────
// Database Connection
// ─────────────────────────────────────────────
connectDB();

// ─────────────────────────────────────────────
// API Routes — all versioned under /api/v1
// ─────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/workflows', workflowRoutes);
app.use('/api/v1/webhooks', webhookRoutes);
app.use('/api/v1/executions', executionRoutes);
app.use('/api/v1/zap', zapRoutes);
app.use('/api/v1/stats', statsRoutes);
app.use('/api/v1/templates', templateRoutes);
app.use('/api/v1/integrations', integrationRoutes);
app.use('/api/v1/apikeys', apiKeyRoutes);
app.use('/api/v1/auditlogs', auditLogRoutes);
app.use('/api/v1/builder', builderRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/webhooklogs', webhookLogsRoutes);
app.use('/admin/queues', queueRoutes);

// ─────────────────────────────────────────────
// System Endpoints
// ─────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'Zappy Core API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// ─────────────────────────────────────────────
// 404 Handler
// ─────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ─────────────────────────────────────────────
// Global Error Handler
// ─────────────────────────────────────────────
app.use(errorHandler);

// ─────────────────────────────────────────────
// Server Startup
// ─────────────────────────────────────────────
const PORT = config.PORT;

if (process.env.NODE_ENV !== 'test') {
  const serviceType = process.env.SERVICE_TYPE || 'all';

  if (serviceType === 'api' || serviceType === 'all') {
    server.listen(PORT, () => {
      logger.info(`🚀 Zappy API running on port ${PORT} | mode: ${serviceType}`);
      if (serviceType === 'all') {
        startZapWorker();
        startSystemWorker();
        startSchedulerWorker();
        startScheduler().then(() => scheduleSystemJobs());
      }
    });
  }

  if (serviceType === 'worker') {
    logger.info('🏗️ Starting Zappy Workers Only');
    startZapWorker();
    startSystemWorker();
  }

  if (serviceType === 'scheduler') {
    logger.info('⏰ Starting Zappy Scheduler Only');
    startSchedulerWorker();
    startScheduler().then(() => scheduleSystemJobs());
  }
}

export default app;

// ─────────────────────────────────────────────
// Graceful Shutdown
// ─────────────────────────────────────────────
const shutdown = async (signal: string) => {
  logger.warn(`Received ${signal} — shutting down gracefully...`);
  await stopZapWorker();
  await stopSystemWorker();
  stopScheduler();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
  // Fallback hard exit after 10s
  setTimeout(() => process.exit(0), 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', { reason });
});
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error });
  shutdown('uncaughtException');
});
