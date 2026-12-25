/** Shown instantly while a page's data loads — the same rhythm as the real page, no spinner. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="pt-4">
      <div className="shimmer h-3 w-24 rounded" />
      <div className="shimmer mt-3 h-10 w-3/4 rounded-lg" />
      <div className="shimmer mt-6 h-14 rounded-2xl" />
      {[0, 1].map((s) => (
        <div key={s} className="mt-9">
          <div className="shimmer h-3 w-28 rounded" />
          {[0, 1, 2].map((r) => (
            <div key={r} className="mt-4 flex items-center gap-3">
              <div className="shimmer h-6 w-6 rounded-full" />
              <div className="flex-1">
                <div className="shimmer h-4 w-2/3 rounded" />
                <div className="shimmer mt-2 h-3 w-1/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
