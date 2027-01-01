require('./dns-config.cjs');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'grocery-store-api',
    database: require('mongoose').connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/cart', require('./routes/cartRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

app.use((error, req, res, next) => {
  console.error(error);

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: Object.values(error.errors).map((item) => item.message),
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: 'A record with that value already exists' });
  }

  if (error.name === 'CastError' || error.name === 'BSONError') {
    return res.status(400).json({ success: false, message: 'Invalid identifier or value' });
  }

  res.status(error.status || 500).json({
    success: false,
    message: error.status && error.status < 500 ? error.message : 'Internal server error',
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 ||
    process.env.JWT_SECRET.toLowerCase().includes('replace-with')) {
    throw new Error('JWT_SECRET must be a unique random value at least 32 characters long');
  }
  const { connectDatabase } = require('./config/database');
  await connectDatabase();

  return app.listen(PORT, () => {
    console.log(`Grocery API listening on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    const safeConfigError = error.message?.startsWith('JWT_SECRET');
    console.error(safeConfigError
      ? error.message
      : `Failed to start Grocery API (${error.name || 'startup error'}); check backend environment configuration`);
    process.exit(1);
  });
}

module.exports = { app, startServer };
