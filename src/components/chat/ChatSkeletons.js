'use client';

/** Sidebar: placeholder rows while the conversation list loads. */
export function ChatListSkeleton({ rows = 8 }) {
  return (
    <ul className="animate-pulse" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="w-full p-4 flex items-center gap-3 md:gap-4 border-b border-card-border">
          <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-white/10 shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex justify-between gap-2">
              <div className="h-4 bg-white/10 rounded-md w-32" />
              <div className="h-3 bg-white/10 rounded-md w-10 shrink-0" />
            </div>
            <div className="h-3 bg-white/10 rounded-md w-[70%] max-w-[220px]" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Sidebar: small pulse when paginating older conversations. */
export function ChatListLoadMoreSkeleton() {
  return (
    <div className="p-3 flex justify-center" aria-hidden>
      <div className="h-3 w-28 rounded-full bg-white/10 animate-pulse" />
    </div>
  );
}

/** Thread: placeholder bubbles while initial history loads. */
export function ChatAreaHistorySkeleton() {
  return (
    <ul className="space-y-2 animate-pulse" aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <li key={i} className={`flex ${i % 2 === 1 ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[75%] rounded-2xl px-3 md:px-4 py-2.5 md:py-3 border border-card-border/60 ${
              i % 2 === 1 ? 'rounded-tr-lg bg-white/5' : 'rounded-tl-lg bg-white/5'
            }`}
          >
            <div className="h-10 w-44 md:w-52 bg-white/10 rounded-lg" />
            <div className="h-2.5 w-12 bg-white/10 rounded mt-2" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Thread: top strip while older messages load. */
export function ChatOlderMessagesSkeleton() {
  return (
    <div className="flex justify-center py-2" aria-hidden>
      <div className="h-3 w-40 rounded-full bg-white/10 animate-pulse" />
    </div>
  );
}
