import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('Password@123', 10);

  const users = [
    { name: 'Admin User', email: 'admin@erp.test', role: 'ADMIN' as const },
    { name: 'Sales User', email: 'sales@erp.test', role: 'SALES' as const },
    { name: 'Warehouse User', email: 'warehouse@erp.test', role: 'WAREHOUSE' as const },
    { name: 'Accounts User', email: 'accounts@erp.test', role: 'ACCOUNTS' as const },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash: password },
    });
  }

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@erp.test' } });

  // Sample products
  const productData = [
    { name: 'Steel Pipe 2 inch', sku: 'SKU-001', category: 'Pipes', unitPrice: 350.0, currentStock: 200, minStockAlert: 20, location: 'Warehouse A' },
    { name: 'PVC Fitting Elbow', sku: 'SKU-002', category: 'Fittings', unitPrice: 45.5, currentStock: 500, minStockAlert: 50, location: 'Warehouse A' },
    { name: 'Copper Wire 1.5mm', sku: 'SKU-003', category: 'Electrical', unitPrice: 1200.0, currentStock: 15, minStockAlert: 20, location: 'Warehouse B' },
  ];

  for (const p of productData) {
    await prisma.product.upsert({ where: { sku: p.sku }, update: {}, create: p });
  }

  // Sample customer
  await prisma.customer.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Ramesh Traders',
      mobile: '9876543210',
      email: 'ramesh@traders.test',
      businessName: 'Ramesh Traders Pvt Ltd',
      customerType: 'DISTRIBUTOR',
      address: 'Bhuj, Gujarat',
      status: 'ACTIVE',
      notes: 'Long-term distributor, monthly bulk orders',
      createdAt: new Date(),
    },
  }).catch(() => {
    // upsert on non-unique id may fail on some DBs; ignore if already seeded
  });

  console.log('Seed complete. Test users (password: Password@123):');
  users.forEach((u) => console.log(`  ${u.role.padEnd(10)} -> ${u.email}`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
