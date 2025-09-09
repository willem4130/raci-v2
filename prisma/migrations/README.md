# Database Migrations

This directory contains Prisma database migrations for the RACI Matrix Pro application.

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Set Database URL**
   Update the `DATABASE_URL` in your `.env.local` file:
   ```bash
   # For local development
   DATABASE_URL="postgresql://username:password@localhost:5432/raci_matrix_dev"
   
   # For production
   DATABASE_URL="postgresql://user:pass@host:port/database?sslmode=require"
   ```

3. **Create Database** (if using local PostgreSQL)
   ```sql
   CREATE DATABASE raci_matrix_dev;
   ```

4. **Run Migration**
   ```bash
   npm run db:migrate
   ```

5. **Seed Database**
   ```bash
   npm run db:seed
   ```

## Database Schema Overview

### Core Entities
- **organizations**: Multi-tenant organization support
- **users**: User accounts and authentication
- **projects**: RACI matrix containers
- **stakeholders**: People/roles in projects
- **tasks**: Project activities/deliverables
- **raci_assignments**: Core matrix assignments (R/A/C/I)

### Supporting Entities  
- **templates**: Pre-built RACI templates
- **comments**: Contextual notes on assignments
- **audit_logs**: Complete change history

### Key Features
- **Normalized Schema**: Proper relationships and constraints
- **Performance Indexes**: Optimized for matrix queries
- **RACI Constraints**: Unique task+stakeholder combinations
- **Audit Trail**: Complete change tracking
- **Multi-tenant**: Organization-based isolation

## Available Scripts

- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema changes (dev)
- `npm run db:migrate` - Create and run migrations
- `npm run db:seed` - Populate with sample data
- `npm run db:studio` - Open Prisma Studio GUI
- `npm run db:reset` - Reset DB and re-seed