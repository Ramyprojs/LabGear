import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { bootstrapDatabase, DEFAULT_DB_PATH } from './repositories/dbBootstrap.js';
import { createSqliteRepository } from './repositories/sqliteRepository.js';
import { createLabGearService } from './services/labGearService.js';
import { attachSession, requireStaff, verifyCsrfIfCookie } from './middleware/auth.js';
import { securityHeaders } from './middleware/security.js';
import { createAuthController } from './controllers/authController.js';
import { createEquipmentController } from './controllers/equipmentController.js';
import { createLoanController } from './controllers/loanController.js';
import { AppError } from './utils/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../public');

export function createApp({ dbPath = process.env.LABGEAR_DB_PATH || DEFAULT_DB_PATH, getToday } = {}) {
  const dbClient = bootstrapDatabase(dbPath);
  const repository = createSqliteRepository(dbClient);
  const service = createLabGearService(repository, { getToday });

  const authController = createAuthController(service);
  const equipmentController = createEquipmentController(service);
  const loanController = createLoanController(service);

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(express.json({ limit: '100kb' }));

  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'INVALID_JSON',
      });
    }
    return next(err);
  });

  app.use(attachSession(service));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'LabGear Hub',
      driver: repository.driver,
    });
  });

  // Auth routes
  app.get('/api/auth/session', authController.getSession);
  app.post('/api/auth/login', authController.login);
  app.post('/api/auth/logout', verifyCsrfIfCookie, authController.logout);

  // J1 & Staff Inventory Equipment routes
  app.get('/api/equipment', equipmentController.list);
  app.get('/api/equipment/:id', equipmentController.getById);
  app.post('/api/equipment', requireStaff, equipmentController.create);
  app.patch('/api/equipment/:id', requireStaff, equipmentController.update);
  app.delete('/api/equipment/:id', requireStaff, equipmentController.remove);

  // J2 & J3 Loan routes
  app.get('/api/loans', loanController.list);
  app.get('/api/loans/:id', loanController.getById);
  app.post('/api/loans', loanController.create);
  app.patch('/api/loans/:id/status', requireStaff, loanController.updateStatus);
  app.delete('/api/loans/:id', requireStaff, loanController.remove);

  // API 404 fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  // Static frontend
  app.use(express.static(PUBLIC_DIR));

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        details: err.details,
      });
    }
    console.error('[LabGear Server Error]', err);
    return res.status(500).json({
      error: 'Internal server error.',
      code: 'INTERNAL_ERROR',
    });
  });

  return { app, dbClient, repository, service };
}
