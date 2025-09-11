/**
 * tRPC Provider Component for RACI Matrix Pro
 * 
 * React Query and tRPC provider that wraps the application
 * to enable type-safe API calls throughout the component tree.
 */

'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState, type PropsWithChildren } from 'react';

import { trpc, trpcClient } from './client';

export function TRPCProvider({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => 
    new QueryClient({
      defaultOptions: {
        queries: {
          // Stale time of 5 minutes for audit data
          staleTime: 5 * 60 * 1000,
          // Garbage collection time of 10 minutes
          gcTime: 10 * 60 * 1000,
          // Retry failed requests up to 3 times
          retry: 3,
          // Don't refetch on window focus for audit data
          refetchOnWindowFocus: false,
        },
        mutations: {
          // Retry mutations once on failure
          retry: 1,
          onError: (error) => {
            console.error('Mutation error:', error);
          },
        },
      },
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
        {process.env.NODE_ENV === 'development' && (
          <ReactQueryDevtools initialIsOpen={false} />
        )}
      </QueryClientProvider>
    </trpc.Provider>
  );
}