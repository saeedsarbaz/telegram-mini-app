const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

// Set environment variables directly (no .env file dependency)
process.env.NODE_ENV = 'production';
process.env.PORT = '3002';
process.env.JWT_SECRET = 'pinar-super-secret-jwt-key-for-production';
process.env.KAVENEGAR_API_KEY = '4B36554C5130495377764B7A374842563552486D434E6C702F31496B424A6E624A454E677755692B645A733D';
process.env.KAVENEGAR_TEMPLATE = 'Verify'; // Template name as shown in working example
process.env.KAVENEGAR_SENDER = '10004346'; // Valid Kavenegar sender number
process.env.DATABASE_PATH = './data/pinar.db';

// Set proxy environment variables for external API calls
process.env.HTTP_PROXY = 'http://citswmic:epihmza9ixz7@204.9.38.239:6560';
process.env.HTTPS_PROXY = 'http://citswmic:epihmza9ixz7@204.9.38.239:6560';
process.env.http_proxy = 'http://citswmic:epihmza9ixz7@204.9.38.239:6560';
process.env.https_proxy = 'http://citswmic:epihmza9ixz7@204.9.38.239:6560';

// Environment configured successfully

const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const biginRoutes = require('./routes/bigin');
const { initializeDatabase } = require('./models/database');
const { startOrderSyncScheduler } = require('./services/orderSyncScheduler');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

// Set trust proxy for proper IP detection behind nginx
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// Security & Performance Middleware
app.use(helmet());
app.use(compression());

// CORS Configuration
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5173'],
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Rate Limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: Math.ceil(parseInt(process.env.RATE_LIMIT_WINDOW_MS) / 1000)
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Body Parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/bigin', biginRoutes);

// 404 Handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.originalUrl}`,
    availableRoutes: [
      'GET /health',
      'POST /api/auth/send-code',
      'POST /api/auth/verify-code',
      'GET /api/orders',
      'GET /api/orders/:orderId',
      'POST /api/bigin/sync'
    ]
  });
});

// Error Handler
app.use(errorHandler);

// Initialize Database and Start Server
async function startServer() {
  try {
    await initializeDatabase();
    startOrderSyncScheduler();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT} (${process.env.NODE_ENV})`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful Shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received, shutting down gracefully');
  process.exit(0);
});

startServer();

module.exports = app;
