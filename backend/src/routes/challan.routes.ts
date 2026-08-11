import { Router } from 'express';
import { body } from 'express-validator';
import {
  createChallan,
  confirmChallan,
  cancelChallan,
  listChallans,
  getChallan,
} from '../controllers/challan.controller';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleCheck';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(authenticate);

// Sales + Admin create/confirm/cancel challans. Warehouse/Accounts can view (for fulfilment/billing).
router.post(
  '/',
  requireRole('ADMIN', 'SALES'),
  [
    body('customerId').isInt().withMessage('customerId is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*.productId').isInt().withMessage('Each item needs a valid productId'),
    body('items.*.quantity').isInt({ gt: 0 }).withMessage('Each item needs a positive quantity'),
    body('status').optional().isIn(['DRAFT', 'CONFIRMED']).withMessage('Invalid status'),
  ],
  validateRequest,
  createChallan
);

router.patch('/:id/confirm', requireRole('ADMIN', 'SALES'), confirmChallan);
router.patch('/:id/cancel', requireRole('ADMIN', 'SALES', 'WAREHOUSE'), cancelChallan);
router.get('/', listChallans);
router.get('/:id', getChallan);

export default router;
