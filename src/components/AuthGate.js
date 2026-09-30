'use client';

import { useSelector } from 'react-redux';

export default function AuthGate({ children }) {
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);

  if (!authHydrationDone) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center justify-center">
          <div className="w-14 h-14 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin mb-4" />
          <p className="text-white/75">Loading...</p>
        </div>
      </main>
    );
  }

  return children;
}

