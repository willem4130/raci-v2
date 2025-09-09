import { PrismaClient } from '@prisma/client'

// Type for transaction client
export type TransactionClient = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>

declare global {
  var __prismaClient: PrismaClient | undefined
}

// Create a single instance of PrismaClient for the entire application
const prismaClient = globalThis.__prismaClient || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
})

// In development, save the instance to prevent hot reload issues
if (process.env.NODE_ENV === 'development') {
  globalThis.__prismaClient = prismaClient
}

// Custom error classes for better error handling
export class DatabaseError extends Error {
  constructor(
    message: string,
    public readonly operation: string,
    public readonly originalError?: unknown
  ) {
    super(message)
    this.name = 'DatabaseError'
  }
}

export class NotFoundError extends DatabaseError {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'READ')
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends DatabaseError {
  constructor(message: string, operation = 'CREATE') {
    super(message, operation)
    this.name = 'ConflictError'
  }
}

// Transaction wrapper with proper error handling
export async function withTransaction<T>(
  callback: (tx: TransactionClient) => Promise<T>
): Promise<T> {
  try {
    return await prismaClient.$transaction(async (tx) => {
      return await callback(tx)
    })
  } catch (error) {
    throw new DatabaseError(
      'Transaction failed',
      'TRANSACTION',
      error
    )
  }
}

// Helper function to handle Prisma errors
export function handlePrismaError(error: unknown, operation: string): never {
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as { code: string; message: string }
    
    switch (prismaError.code) {
      case 'P2002':
        throw new ConflictError('Unique constraint violation', operation)
      case 'P2025':
        throw new NotFoundError('Record', 'unknown')
      case 'P2003':
        throw new DatabaseError('Foreign key constraint violation', operation, error)
      case 'P2024':
        throw new DatabaseError('Connection timeout', operation, error)
      default:
        throw new DatabaseError(prismaError.message, operation, error)
    }
  }
  
  throw new DatabaseError('Unknown database error', operation, error)
}

export { prismaClient }
export default prismaClient