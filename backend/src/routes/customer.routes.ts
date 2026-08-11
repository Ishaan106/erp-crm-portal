import { Router } from 'express';
import { body } from 'express-validator';
import {
  createCustomer,
  updateCustomer,
  listCustomers,
  getCustomer,
  addFollowUp,
} from '../controllers/customer.controller';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleCheck';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(authenticate); // every customer route requires login

const customerValidators = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('mobile').trim().notEmpty().withMessage('Mobile number is required'),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email'),
  body('customerType').optional().isIn(['RETAIL', 'WHOLESALE', 'DISTRIBUTOR']).withMessage('Invalid customer type'),
  body('status').optional().isIn(['LEAD', 'ACTIVE', 'INACTIVE']).withMessage('Invalid status'),
];

// Admin + Sales can manage customers. Warehouse/Accounts can view only.
router.post('/', requireRole('ADMIN', 'SALES'), customerValidators, validateRequest, createCustomer);
router.put('/:id', requireRole('ADMIN', 'SALES'), customerValidators, validateRequest, updateCustomer);
router.get('/', listCustomers);
router.get('/:id', getCustomer);
router.post(
  '/:id/follow-ups',
  requireRole('ADMIN', 'SALES'),
  [body('note').trim().notEmpty().withMessage('Note is required')],
  validateRequest,
  addFollowUp
);

export default router;
