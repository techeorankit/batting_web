'use client';

export default function HostCardSkeleton() {
  return (
    <div className="group relative rounded-2xl overflow-hidden">
      <div className="relative block aspect-3/4 w-full overflow-hidden bg-[#140820]">
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-purple-950/35 to-transparent" />
        <div className="absolute inset-0 animate-pulse bg-linear-to-br from-white/[0.06] via-transparent to-violet-500/[0.04]" />

        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="h-4 max-w-[200px] w-[72%] animate-pulse rounded-lg bg-white/18" />
              <div className="h-3 max-w-[120px] w-[48%] animate-pulse rounded-lg bg-white/12" />
            </div>
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-white/14" />
          </div>
        </div>
      </div>
    </div>
  );
}
