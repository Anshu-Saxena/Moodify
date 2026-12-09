export function PageSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-6">
      <span className="sr-only">{label}</span>
      <div className="h-10 w-2/3 max-w-sm rounded-lg bg-muted" />
      <div className="h-5 w-1/3 max-w-xs rounded-lg bg-muted" />
      <div className="grid grid-cols-5 gap-3 pt-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-28 rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-40 rounded-xl bg-muted" />
    </div>
  )
}
