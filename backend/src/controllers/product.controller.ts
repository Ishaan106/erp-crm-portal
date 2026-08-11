import { Request, Response } from 'express';
import prisma from '../config/db';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const { name, sku, category, unitPrice, currentStock, minStockAlert, location } = req.body;

  const existing = await prisma.product.findUnique({ where: { sku } });
  if (existing) throw ApiError.conflict('A product with this SKU already exists');

  const product = await prisma.product.create({
    data: {
      name,
      sku,
      category,
      unitPrice,
      currentStock: currentStock ?? 0,
      minStockAlert: minStockAlert ?? 0,
      location,
    },
  });

  // If created with opening stock, log it as an IN movement for audit trail.
  if (currentStock && currentStock > 0) {
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        quantity: currentStock,
        movementType: 'IN',
        reason: 'Opening stock',
        createdById: req.user!.userId,
      },
    });
  }

  res.status(201).json({ success: true, data: product });
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Product not found');

  const { name, category, unitPrice, minStockAlert, location } = req.body;
  // Note: currentStock is intentionally NOT editable directly here —
  // stock changes must go through the stock movement endpoint for a proper audit trail.

  const product = await prisma.product.update({
    where: { id },
    data: { name, category, unitPrice, minStockAlert, location },
  });

  res.status(200).json({ success: true, data: product });
});

// GET /products?search=&category=&lowStock=true&page=&limit=
export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const search = (req.query.search as string) || '';
  const category = req.query.category as string | undefined;
  const lowStock = req.query.lowStock === 'true';

  const where: any = {
    AND: [
      search ? { OR: [{ name: { contains: search } }, { sku: { contains: search } }] } : {},
      category ? { category } : {},
    ],
  };

  let products = await prisma.product.findMany({
    where,
    skip: (page - 1) * limit,
    take: limit,
    orderBy: { createdAt: 'desc' },
  });

  if (lowStock) {
    products = products.filter((p) => p.currentStock <= p.minStockAlert);
  }

  const total = await prisma.product.count({ where });

  res.status(200).json({
    success: true,
    data: products,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const product = await prisma.product.findUnique({
    where: { id },
    include: { stockMovements: { orderBy: { createdAt: 'desc' }, take: 50, include: { createdBy: { select: { name: true } } } } },
  });
  if (!product) throw ApiError.notFound('Product not found');
  res.status(200).json({ success: true, data: product });
});

// POST /products/:id/stock-movements  { quantity, movementType, reason }
export const addStockMovement = asyncHandler(async (req: Request, res: Response) => {
  const productId = Number(req.params.id);
  const { quantity, movementType, reason } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw ApiError.notFound('Product not found');

  if (movementType === 'OUT' && product.currentStock < quantity) {
    throw ApiError.badRequest(
      `Insufficient stock. Available: ${product.currentStock}, requested: ${quantity}`
    );
  }

  const newStock = movementType === 'IN' ? product.currentStock + quantity : product.currentStock - quantity;

  const [movement] = await prisma.$transaction([
    prisma.stockMovement.create({
      data: { productId, quantity, movementType, reason, createdById: req.user!.userId },
    }),
    prisma.product.update({ where: { id: productId }, data: { currentStock: newStock } }),
  ]);

  res.status(201).json({ success: true, data: movement, currentStock: newStock });
});
