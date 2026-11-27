import { createContext, useContext, useEffect, useState } from 'react';

const NoticeContext = createContext<(message: string) => void>(() => undefined);
export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  return (
    <NoticeContext.Provider value={(message) => setNotice({ message })}>
      {children}
      {notice && (
        <div className="notice pointer-events-none" role="status">
          <p>{notice.message}</p>
        </div>
      )}
    </NoticeContext.Provider>
  );
}
export function useNotice() {
  return useContext(NoticeContext);
}
