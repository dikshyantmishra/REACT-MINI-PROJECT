const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const libraryRoutes = require('./routes/library');

const app = express();

const allowed = (process.env.CLIENT_URL || '*').split(',').map((s) => s.trim());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowed.includes('*') || allowed.includes(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json());

app.get('/', (req, res) => res.json({ status: 'ok', service: 'Library System API' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/library', libraryRoutes);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// Central error handler: converts Mongoose errors into friendly JSON
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ message });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({ message: `Duplicate value for ${field}` });
  }
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid value supplied' });
  if (err.message && err.message.startsWith('Available copies')) return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

module.exports = app;
