#!/usr/bin/env tsx

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkDatabase() {
  console.log('🔍 Checking database records...');

  try {
    const organizations = await prisma.organization.findMany();
    console.log('📊 Organizations:', organizations);

    const users = await prisma.user.findMany();
    console.log('👥 Users:', users);

    const projects = await prisma.project.findMany();
    console.log('📋 Projects:', projects);

  } catch (error) {
    console.error('❌ Error checking database:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();