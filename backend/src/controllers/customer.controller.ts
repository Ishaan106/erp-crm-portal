import { Request, Response } from 'express';
import prisma from '../config/db';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const { name, mobile, email, businessName, gstNumber, customerType, address, status, followUpDate, notes } = req.body;

  const customer = await prisma.customer.create({
    data: {
      name,
      mobile,
      email,
      businessName,
      gstNumber,
      customerType,
      address,
      status,
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      notes,
    },
  });

  res.status(201).json({ success: true, data: customer });
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Customer not found');

  const { name, mobile, email, businessName, gstNumber, customerType, address, status, followUpDate, notes } = req.body;

  const customer = await prisma.customer.update({
    where: { id },
    data: {
      name,
      mobile,
      email,
      businessName,
      gstNumber,
      customerType,
      address,
      status,
      followUpDate: followUpDate ? new Date(followUpDate) : undefined,
      notes,
    },
  });

  res.status(200).json({ success: true, data: customer });
});

// GET /customers?search=&status=&customerType=&page=&limit=
export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const search = (req.query.search as string) || '';
  const status = req.query.status as string | undefined;
  const customerType = req.query.customerType as string | undefined;

  const where: any = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search } },
              { mobile: { contains: search } },
              { businessName: { contains: search } },
              { email: { contains: search } },
            ],
          }
        : {},
      status ? { status } : {},
      customerType ? { customerType } : {},
    ],
  };

  const [total, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  res.status(200).json({
    success: true,
    data: customers,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      followUps: { orderBy: { createdAt: 'desc' }, include: { createdBy: { select: { name: true } } } },
      challans: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!customer) throw ApiError.notFound('Customer not found');
  res.status(200).json({ success: true, data: customer });
});

export const addFollowUp = asyncHandler(async (req: Request, res: Response) => {
  const customerId = Number(req.params.id);
  const { note, followUpAt } = req.body;

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw ApiError.notFound('Customer not found');

  const followUp = await prisma.followUp.create({
    data: {
      customerId,
      note,
      followUpAt: followUpAt ? new Date(followUpAt) : null,
      createdById: req.user!.userId,
    },
  });

  // Keep the customer's headline follow-up date in sync, if provided.
  if (followUpAt) {
    await prisma.customer.update({ where: { id: customerId }, data: { followUpDate: new Date(followUpAt) } });
  }

  res.status(201).json({ success: true, data: followUp });
});
