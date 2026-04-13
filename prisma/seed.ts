import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const tenantSlug = 'demo-rentals';
  const adminEmail = 'admin@gigarental.local';
  const adminPassword = 'Admin123!';

  const tenant = await prisma.tenant.upsert({
    where: { slug: tenantSlug },
    update: {
      name: 'Demo Rentals',
      isActive: true,
    },
    create: {
      name: 'Demo Rentals',
      slug: tenantSlug,
      domain: null,
      plan: 'starter',
      isActive: true,
      settings: {
        timezone: 'UTC',
        locale: 'en-US',
      },
    },
  });

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: {
      email_tenantId: {
        email: adminEmail,
        tenantId: tenant.id,
      },
    },
    update: {
      firstName: 'System',
      lastName: 'Admin',
      role: 'admin',
      isActive: true,
      password: passwordHash,
    },
    create: {
      email: adminEmail,
      password: passwordHash,
      firstName: 'System',
      lastName: 'Admin',
      role: 'admin',
      isActive: true,
      tenantId: tenant.id,
    },
  });

  console.log(`Seed complete for tenant: ${tenant.slug}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
