import { Router } from 'express';
import { body } from 'express-validator';
import { login, register, me } from '../controllers/auth.controller';
import { validateRequest } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleCheck';

const router = Router();

router.post(
  '/login',
  [body('email').isEmail().withMessage('Valid email required'), body('password').notEmpty().withMessage('Password required')],
  validateRequest,
  login
);

// Only an existing Admin can create new user accounts.
router.post(
  '/register',
  authenticate,
  requireRole('ADMIN'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['ADMIN', 'SALES', 'WAREHOUSE', 'ACCOUNTS']).withMessage('Invalid role'),
  ],
  validateRequest,
  register
);

router.get('/me', authenticate, me);

export default router;
