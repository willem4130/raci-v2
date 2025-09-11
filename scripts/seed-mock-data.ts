#!/usr/bin/env tsx

/**
 * Seed script to create mock user and organization data
 * for development and testing purposes
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedMockData() {
  console.log('🌱 Seeding mock data...');

  try {
    // Create mock organization
    const mockOrg = await prisma.organization.upsert({
      where: { id: 'mock-organization-id' },
      update: {},
      create: {
        id: 'mock-organization-id',
        name: 'Mock Organization',
        slug: 'mock-org',
        description: 'Development organization for testing',
        domain: 'example.com',
      },
    });
    console.log('✅ Created mock organization:', mockOrg.name);

    // Create mock user
    const mockUser = await prisma.user.upsert({
      where: { id: 'mock-user-id' },
      update: {},
      create: {
        id: 'mock-user-id',
        email: 'user@example.com',
        name: 'Mock User',
        role: 'admin',
        organizationId: 'mock-organization-id',
      },
    });
    console.log('✅ Created mock user:', mockUser.name);

    console.log('🎉 Mock data seeding completed!');
  } catch (error) {
    console.error('❌ Error seeding mock data:', error);
    throw error;
  }
}

// Run the seed function
if (require.main === module) {
  seedMockData()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

export { seedMockData };