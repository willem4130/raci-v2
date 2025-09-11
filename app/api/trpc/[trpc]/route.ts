/**
 * tRPC API Route Handler for RACI Matrix Pro
 * 
 * Next.js App Router API route that handles all tRPC requests
 * including audit trail endpoints with proper error handling.
 */

import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { type NextRequest } from 'next/server';

import { appRouter, createTRPCContext } from '@/server/api/trpc';

const handler = (req: NextRequest) => {
  const handlerOptions: any = {
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: () => createTRPCContext({
      req: req as any,
      info: {} as any,
      resHeaders: new Headers(),
    }),
  };

  // Only add onError in development
  if (process.env.NODE_ENV === 'development') {
    handlerOptions.onError = ({ path, error }: any) => {
      console.error(
        `❌ tRPC failed on ${path ?? '<no-path>'}: ${error.message}`,
      );
    };
  }

  return fetchRequestHandler(handlerOptions);
};

export { handler as GET, handler as POST };