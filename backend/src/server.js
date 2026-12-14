require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { ZodError } = require('zod');
const prisma = require('./lib/prisma');
const apiRoutes = require('./routes/api');
const { AccountingError } = require('./services/accountingEngine');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

/* ============================================================================
   GLOBAL MIDDLEWARE
   ============================================================================ */
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));

// Lightweight request logger
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  }
  next();
});

/* ============================================================================
   HEALTH CHECK & ROOT METADATA
   ============================================================================ */
app.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      service: 'KOSTNARA Financial Intelligence Backend API',
      version: '1.0.0',
      database: 'SQLite (Connected)',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api', apiRoutes);

/* ============================================================================
   404 NOT FOUND HANDLER
   ============================================================================ */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    },
  });
});

/* ============================================================================
   GLOBAL STRUCTURED ERROR HANDLER
   ============================================================================ */
app.use((err, _req, res, _next) => {
  // 1. Validasi Input Zod
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data input tidak valid. Periksa kembali field yang dikirim.',
        details: err.errors.map((e) => ({
          field: e.path.join('.') || 'body',
          message: e.message,
        })),
      },
    });
  }

  // 2. Domain Error Akuntansi & Bisnis
  if (err instanceof AccountingError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details || undefined,
      },
    });
  }

  // 3. Invalid JSON Body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Format JSON pada request body tidak valid.',
      },
    });
  }

  // 4. Prisma Known Errors (Unique Constraint, Foreign Key, Record Not Found)
  if (err.code === 'P2002') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'Data duplikat melanggar aturan unik database.',
        details: err.meta,
      },
    });
  }

  if (err.code === 'P2003') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Referensi relasi data (Room/Tenant/Account) tidak ditemukan.',
        details: err.meta,
      },
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      success: false,
      error: {
        code: 'RECORD_NOT_FOUND',
        message: 'Data yang diminta tidak ditemukan di database.',
      },
    });
  }

  // 5. Fallback Internal Server Error
  console.error('[KOSTNARA ERROR]', err);
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        process.env.NODE_ENV === 'production'
          ? 'Terjadi kesalahan internal pada server.'
          : err.message || 'Internal Server Error',
    },
  });
});

/* ============================================================================
   SERVER STARTUP & GRACEFUL SHUTDOWN
   ============================================================================ */
let server;

if (require.main === module) {
  server = app.listen(PORT, () => {
    console.log(`🚀 KOSTNARA Backend API berjalan di http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
  });

  const gracefulShutdown = async (signal) => {
    console.log(`\nMenerima sinyal ${signal}. Menutup koneksi server & database...`);
    if (server) {
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    } else {
      await prisma.$disconnect();
      process.exit(0);
    }
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

module.exports = app;
