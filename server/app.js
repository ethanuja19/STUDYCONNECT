const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { thumbnailDir } = require('./middleware/upload');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const subscriptionController = require('./controllers/subscriptionController');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const courseRoutes = require('./routes/courseRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const { progressRouter, reviewRouter, adminRouter } = require('./routes/miscRoutes');

const app = express();

const configuredClientOrigins = String(config.clientUrl || '')
  .split(',')
  .map((u) => u.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  ...configuredClientOrigins,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        (config.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

// Raw body needed only for Stripe webhook verification
app.post(
  '/api/subscriptions/webhook',
  express.raw({ type: 'application/json' }),
  (req, _res, next) => {
    req.rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
    next();
  },
  subscriptionController.handleStripeWebhook
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Root & Health Check
app.get('/', (_req, res) => {
  res.status(200).json({
    service: 'StudyConnect REST API Server',
    status: 'ok',
    clientUrl: config.clientUrl,
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'StudyConnect API' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/lessons', progressRouter);
app.use('/api/reviews', reviewRouter);
app.use('/api/admin', adminRouter);

// Public uploaded thumbnails only (lesson attachments stay protected behind API authorization)
app.use('/uploads/thumbnails', express.static(thumbnailDir));

// 404 for unknown API paths
app.use('/api', notFoundHandler);

app.use(errorHandler);

module.exports = app;
