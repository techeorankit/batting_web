'use client';

/**
 * Branded loading UI while auth is hydrating.
 * Use inside ProtectedRoute or layout for a seamless loading → content transition.
 */
export default function AuthLoadingFallback() {
  return (
    <div className="min-h-[200px] flex flex-col items-center justify-center gap-4 p-6">
      <div className="w-12 h-12 rounded-xl gradient-purple animate-pulse" />
      <div className="h-4 w-32 rounded-full bg-white/10 animate-pulse" />
      <p className="text-sm text-foreground-muted">Loading...</p>
    </div>
  );
}
