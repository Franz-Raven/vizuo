// Shown instantly while a page in the signed-in area loads, instead of a blank screen.
const SKELETON_HEIGHTS = ["h-64", "h-48", "h-72", "h-56", "h-60", "h-44", "h-72", "h-52", "h-64", "h-48"];

export default function AuthedLoading() {
  return (
    <div className="min-h-screen bg-background" aria-busy="true" aria-label="Loading">
      {/* Header placeholder */}
      <div className="fixed inset-x-0 top-0 z-40 h-16 border-b border-border bg-background/80" />

      <main className="mx-auto max-w-7xl px-6 pb-8 pt-24">
        <div className="mx-auto mb-8 h-12 max-w-3xl animate-pulse rounded-xl bg-muted" />

        <div className="columns-2 gap-6 md:columns-3 lg:columns-4 xl:columns-5">
          {SKELETON_HEIGHTS.map((height, i) => (
            <div
              key={i}
              className={`mb-6 break-inside-avoid animate-pulse rounded-xl bg-muted ${height}`}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
