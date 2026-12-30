const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const chatRoutes        = require('./routes/chat');
const inquiriesRoutes   = require('./routes/inquiries');
const conversationRoutes = require('./routes/conversation');
const adminRoutes       = require('./routes/admin');
const webhookRoutes     = require('./routes/webhooks');
const healthRoutes      = require('./routes/health');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { authenticate }  = require('./auth/rbac');
const logger = require('./utils/logger');

const app = express();

// Security & middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('[:method] :url :status :response-time ms'));
}

// Attach user (from Supabase JWT) to every request if present
app.use(authenticate);

// Routes
app.use('/health',              healthRoutes);
app.use('/webhooks',            webhookRoutes);
app.use('/api/v1/chat',         chatRoutes);
app.use('/api/v1/inquiries',    inquiriesRoutes);
app.use('/api/v1/conversation', conversationRoutes);
app.use('/api/v1/admin',        adminRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
