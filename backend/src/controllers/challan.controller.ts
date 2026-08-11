import { Request, Response } from 'express';
import prisma from '../config/db';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { generateChallanNumber } from '../utils/generateChallanNumber';

interface ChallanItemInput {
  productId: number;
  quantity: number;
}

// POST /challans  { customerId, items: [{productId, quantity}], status? }
// status can be DRAFT (default) or CONFIRMED at creation time.
export const createChallan = asyncHandler(async (req: Request, res: Response) => {
  const { customerId, items, status } = req.body as { customerId: number; items: ChallanItemInput[]; status?: 'DRAFT' | 'CONFIRMED' };

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw ApiError.notFound('Customer not found');

  if (!items || items.length === 0) {
    throw ApiError.badRequest('At least one product line item is required');
  }

  const productIds = items.map((i) => i.productId);
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });

  if (products.length !== productIds.length) {
    throw ApiError.badRequest('One or more products in the challan could not be found');
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const wantsConfirm = status === 'CONFIRMED';

  // If confirming immediately, validate stock availability BEFORE writing anything.
  if (wantsConfirm) {
    for (const item of items) {
      const product = productMap.get(item.productId)!;
      if (product.currentStock < item.quantity) {
        throw ApiError.badRequest(
          `Insufficient stock for '${product.name}' (SKU: ${product.sku}). Available: ${product.currentStock}, requested: ${item.quantity}`
        );
      }
    }
  }

  const challanNumber = await generateChallanNumber();
  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);

  const result = await prisma.$transaction(async (tx) => {
    const challan = await tx.salesChallan.create({
      data: {
        challanNumber,
        customerId,
        totalQuantity,
        status: wantsConfirm ? 'CONFIRMED' : 'DRAFT',
        createdById: req.user!.userId,
        items: {
          create: items.map((item) => {
            const product = productMap.get(item.productId)!;
            return {
              productId: product.id,
              // Snapshot product data at time of challan - historical accuracy
              // even if the product is later renamed/repriced.
              productNameSnap: product.name,
              productSkuSnap: product.sku,
              unitPriceSnap: product.unitPrice,
              quantity: item.quantity,
            };
          }),
        },
      },
      include: { items: true, customer: true },
    });

    // Only reduce stock + log movements if confirmed immediately.
    if (wantsConfirm) {
      for (const item of items) {
        const product = productMap.get(item.productId)!;
        await tx.product.update({
          where: { id: product.id },
          data: { currentStock: { decrement: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            quantity: item.quantity,
            movementType: 'OUT',
            reason: `Sales challan ${challanNumber}`,
            createdById: req.user!.userId,
          },
        });
      }
    }

    return challan;
  });

  res.status(201).json({ success: true, data: result });
});

// PATCH /challans/:id/confirm - moves a DRAFT challan to CONFIRMED and deducts stock.
export const confirmChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  const challan = await prisma.salesChallan.findUnique({ where: { id }, include: { items: true } });
  if (!challan) throw ApiError.notFound('Challan not found');
  if (challan.status !== 'DRAFT') {
    throw ApiError.badRequest(`Only DRAFT challans can be confirmed. Current status: ${challan.status}`);
  }

  // Re-check current stock (may have changed since the draft was created).
  const productIds = challan.items.map((i) => i.productId);
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });
  const productMap = new Map(products.map((p) => [p.id, p]));

  for (const item of challan.items) {
    const product = productMap.get(item.productId);
    if (!product) throw ApiError.badRequest(`Product ${item.productSkuSnap} no longer exists`);
    if (product.currentStock < item.quantity) {
      throw ApiError.badRequest(
        `Insufficient stock for '${product.name}'. Available: ${product.currentStock}, requested: ${item.quantity}`
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    for (const item of challan.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { currentStock: { decrement: item.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          quantity: item.quantity,
          movementType: 'OUT',
          reason: `Sales challan ${challan.challanNumber}`,
          createdById: req.user!.userId,
        },
      });
    }
    return tx.salesChallan.update({
      where: { id },
      data: { status: 'CONFIRMED' },
      include: { items: true, customer: true },
    });
  });

  res.status(200).json({ success: true, data: updated });
});

// PATCH /challans/:id/cancel - cancels a challan. If it was CONFIRMED, restocks items.
export const cancelChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const challan = await prisma.salesChallan.findUnique({ where: { id }, include: { items: true } });
  if (!challan) throw ApiError.notFound('Challan not found');
  if (challan.status === 'CANCELLED') throw ApiError.badRequest('Challan is already cancelled');

  const wasConfirmed = challan.status === 'CONFIRMED';

  const updated = await prisma.$transaction(async (tx) => {
    if (wasConfirmed) {
      for (const item of challan.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { increment: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            quantity: item.quantity,
            movementType: 'IN',
            reason: `Cancelled challan ${challan.challanNumber} - stock reversed`,
            createdById: req.user!.userId,
          },
        });
      }
    }
    return tx.salesChallan.update({ where: { id }, data: { status: 'CANCELLED' }, include: { items: true } });
  });

  res.status(200).json({ success: true, data: updated });
});

export const listChallans = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const status = req.query.status as string | undefined;
  const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;

  const where: any = { AND: [status ? { status } : {}, customerId ? { customerId } : {}] };

  const [total, challans] = await Promise.all([
    prisma.salesChallan.count({ where }),
    prisma.salesChallan.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true, mobile: true } }, items: true },
    }),
  ]);

  res.status(200).json({
    success: true,
    data: challans,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const challan = await prisma.salesChallan.findUnique({
    where: { id },
    include: { customer: true, items: true, createdBy: { select: { name: true, email: true } } },
  });
  if (!challan) throw ApiError.notFound('Challan not found');
  res.status(200).json({ success: true, data: challan });
});
