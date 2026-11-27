import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { shouldRetryRead } from '../shared/api/client';
import { NoticeProvider } from '../shared/ui/NoticeProvider';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryRead, staleTime: 0, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}
const queryClient = createQueryClient();
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <NoticeProvider>{children}</NoticeProvider>
    </QueryClientProvider>
  );
}
