'use client';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-gray-100/90 ${className}`}
    />
  );
}

/**
 * Matches the exact geometry of the storefront vertical product card (`min-h-[156px]` + `w-28 h-28` thumbnail)
 * to guarantee zero Cumulative Layout Shift (CLS = 0) when Firestore products resolve.
 */
export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-white border border-gray-100 rounded-3xl p-5 flex justify-between gap-4 min-h-[156px] shadow-sm"
    >
      <div className="flex-1 flex flex-col justify-between py-0.5 space-y-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4 rounded-lg" />
          <Skeleton className="h-3 w-full rounded-lg" />
          <Skeleton className="h-3 w-2/3 rounded-lg" />
        </div>
        <div className="space-y-1">
          <Skeleton className="h-2.5 w-16 rounded" />
          <Skeleton className="h-5 w-24 rounded-lg" />
        </div>
      </div>
      <Skeleton className="w-28 h-28 rounded-2xl shrink-0 self-center" />
    </div>
  );
}

/**
 * Full catalog skeleton with horizontal highlight cards + 2-column category grid.
 */
export function CatalogSectionSkeleton() {
  return (
    <div role="status" aria-label="Carregando cardápio" className="space-y-12">
      {/* Horizontal Promo Strip Skeleton */}
      <div className="space-y-4">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-gray-100 rounded-3xl p-4 space-y-3 shadow-sm"
            >
              <Skeleton className="w-full h-36 rounded-2xl" />
              <Skeleton className="h-4 w-3/4 rounded-lg" />
              <Skeleton className="h-3 w-1/2 rounded-lg" />
              <Skeleton className="h-5 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </div>

      {/* Category Grid Skeleton */}
      <div className="space-y-4">
        <Skeleton className="h-6 w-44 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * 3-column KDS board skeleton to prevent layout shift on `/admin/kds` and `/admin/dashboard`.
 */
export function KdsBoardSkeleton() {
  return (
    <div role="status" aria-label="Carregando painel KDS" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {[0, 1, 2].map((colIdx) => (
        <div key={colIdx} className="bg-white rounded-3xl border border-gray-100 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-32 rounded-lg" />
              <Skeleton className="h-3 w-44 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-8 rounded-full" />
          </div>
          {[0, 1].map((cardIdx) => (
            <div key={cardIdx} className="rounded-2xl border border-gray-100 p-5 space-y-4">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-4 w-14 rounded" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-3 w-4/5 rounded" />
              </div>
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
