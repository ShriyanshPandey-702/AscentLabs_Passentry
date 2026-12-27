export function EventCardSkeleton() {
  return (
    <div className="rounded-[22px] border border-black/8 bg-white overflow-hidden">
      <div className="aspect-[16/10] apple-skeleton" />
      <div className="p-6 space-y-3">
        <div className="h-3 w-20 apple-skeleton rounded-full" />
        <div className="h-5 w-3/4 apple-skeleton rounded-lg" />
        <div className="h-4 w-1/2 apple-skeleton rounded-lg" />
        <div className="h-4 w-1/3 apple-skeleton rounded-lg" />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="h-9 w-64 apple-skeleton rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <EventCardSkeleton />
        <EventCardSkeleton />
        <EventCardSkeleton />
      </div>
    </div>
  );
}
