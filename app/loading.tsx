export default function Loading() {
  const items = Array.from({ length: 12 });

  return (
    <div className="flex h-full flex-1 flex-col gap-8">
      <header className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-8 sm:px-8 sm:py-10">
        <div className="h-4 w-28 animate-pulse rounded-full bg-ink/10" />
        <div className="mt-4 h-10 w-72 max-w-full animate-pulse rounded-2xl bg-ink/10 sm:h-12 sm:w-[28rem]" />
        <div className="mt-3 h-4 w-56 max-w-full animate-pulse rounded-full bg-ink/5 sm:w-80" />
      </header>

      <div className="h-12 w-full animate-pulse rounded-2xl bg-ink/5" />

      <section className="flex-1 pb-6">
        <div className="mb-3 h-5 w-32 animate-pulse rounded-full bg-ink/10" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-x-4">
          {items.map((_, index) => (
            <div key={index} className="flex min-h-11 items-center gap-2 px-1.5">
              <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-ink/10" />
              <div className="h-3 w-40 animate-pulse rounded-full bg-ink/10" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
