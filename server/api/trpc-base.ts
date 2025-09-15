/**
 * Base tRPC Setup for RACI Matrix Pro
 * 
 * Contains the core tRPC initialization, context, and procedure definitions
 * without any router imports to avoid circular dependencies.
 */

import { initTRPC, TRPCError } from '@trpc/server';
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';
import { z } from 'zod';
import superjson from 'superjson';
import { PrismaClient } from '@prisma/client';

// ============================================================================
// Context Creation
// ============================================================================

// Initialize Prisma client
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query', 'error', 'warn'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export const createTRPCContext = async (opts: FetchCreateContextFnOptions) => {
  const { req, info } = opts;

  // Mock user context - in real app, extract from JWT/session
  const getUserFromHeader = () => {
    const authHeader = req.headers.get('authorization');
    // TODO: Implement real authentication
    // Using the actual user ID from the database for now
    return {
      id: 'cmfi6756o0001rzzn4hf9z12b',
      email: 'admin@example.com',
      name: 'System Admin',
      organizationId: 'cmfkv09p10000v87d2xtqrfuq', // Updated to SCEX organization ID
    };
  };

  return {
    req,
    info,
    user: getUserFromHeader(),
    db: prisma,
  };
};

export type Context = Awaited<ReturnType<typeof createTRPCContext>>;

// ============================================================================
// tRPC Initialization
// ============================================================================

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof z.ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

// ============================================================================
// Middleware
// ============================================================================

/**
 * Authentication middleware
 * Ensures user is authenticated before accessing protected routes
 */
const enforceUserIsAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'User must be authenticated',
    });
  }
  return next({
    ctx: {
      // infers the `user` as non-nullable
      user: ctx.user,
    },
  });
});

/**
 * Protected procedure that requires authentication
 */
export const protectedProcedure = t.procedure.use(enforceUserIsAuthed);

/**
 * Rate limiting middleware
 */
const rateLimitMiddleware = t.middleware(async ({ ctx, next }) => {
  // TODO: Implement rate limiting logic
  // Could use Redis or in-memory store to track request counts
  return next();
});

/**
 * Audit logging middleware
 */
const auditMiddleware = t.middleware(async ({ ctx, path, type, next }) => {
  const start = Date.now();
  const result = await next();
  const duration = Date.now() - start;

  // Log basic request information
  console.log(`${type} ${path} - ${duration}ms`, {
    userId: ctx.user?.id,
    success: result.ok,
  });

  return result;
});