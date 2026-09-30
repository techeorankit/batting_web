import Link from 'next/link';
import { projectName } from '@/util/config';

export default function NotFound() {
  return (
    <section className="min-h-full w-full px-4 py-8 md:px-8 md:py-12 flex items-center justify-center">
      <div className="w-full max-w-2xl glass rounded-3xl border border-card-border p-6 md:p-10 text-center shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs md:text-sm text-foreground-secondary">
          Error 404
        </span>

        <h1 className="mt-4 md:mt-5 text-3xl md:text-5xl font-bold text-white">
          Page not found
        </h1>
        <p className="mt-3 text-sm md:text-base text-foreground-muted max-w-xl mx-auto">
          The page you are looking for does not exist or may have been moved. You can return to
          {` ${projectName || 'our app'}`} and continue exploring.
        </p>

        <div className="mt-7 md:mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-semibold text-white gradient-purple hover:opacity-90 transition-opacity"
          >
            Go to Home
          </Link>
          <Link
            href="/hosts"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-semibold text-white border border-white/15 bg-white/5 hover:bg-white/10 transition-colors"
          >
            Discover Hosts
          </Link>
        </div>
      </div>
    </section>
  );
}
