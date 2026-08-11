import { Router } from 'express';
import { body } from 'express-validator';
import {
  createProduct,
  updateProduct,
  listProducts,
  getProduct,
  addStockMovement,
} from '../controllers/product.controller';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleCheck';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.use(authenticate);

const productValidators = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('unitPrice').isFloat({ min: 0 }).withMessage('Unit price must be a positive number'),
];

// Admin + Warehouse manage products/stock. Everyone authenticated can view.
router.post('/', requireRole('ADMIN', 'WAREHOUSE'), productValidators, validateRequest, createProduct);
router.put(
  '/:id',
  requireRole('ADMIN', 'WAREHOUSE'),
  [body('unitPrice').optional().isFloat({ min: 0 }).withMessage('Unit price must be positive')],
  validateRequest,
  updateProduct
);
router.get('/', listProducts);
router.get('/:id', getProduct);

router.post(
  '/:id/stock-movements',
  requireRole('ADMIN', 'WAREHOUSE'),
  [
    body('quantity').isInt({ gt: 0 }).withMessage('Quantity must be a positive integer'),
    body('movementType').isIn(['IN', 'OUT']).withMessage('movementType must be IN or OUT'),
    body('reason').trim().notEmpty().withMessage('Reason is required'),
  ],
  validateRequest,
  addStockMovement
);

export default router;
