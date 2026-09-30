import Link from 'next/link';

export const metadata = {
  title: `Offline | ${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
};

export default function OfflinePage() {
  return (
    <section className="min-h-screen w-full px-4 py-8 md:px-8 md:py-12 flex items-center justify-center bg-[#1A0033] bg-linear-to-b from-[#1a0033] via-[#2d1055] to-[#0f001f]">
      <div className="w-full max-w-md glass rounded-3xl border border-card-border p-6 md:p-8 text-center shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs md:text-sm text-foreground-secondary">
          Offline
        </span>
        <h1 className="mt-4 text-2xl md:text-3xl font-bold text-white">You are offline</h1>
        <p className="mt-3 text-sm md:text-base text-foreground-muted">
          {process.env.NEXT_PUBLIC_PROJECT_NAME} needs a connection for secure account and live features. Once your internet is back,
          reload or return home.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-semibold text-white gradient-purple hover:opacity-90 transition-opacity"
          >
            Retry Connection
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-semibold text-white border border-white/15 bg-white/5 hover:bg-white/10 transition-colors"
          >
            Go to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
