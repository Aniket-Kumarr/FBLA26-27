/**
 * Placeholder with the same shape as a listing card, shown while the listings load. The pulse
 * stops with "Reduce motion" (see globals.css).
 */
export default function SkeletonCard() {
  return (
    <div aria-hidden="true" className="h-64 animate-pulse rounded-3xl border border-white/10 bg-[#fffdf9] p-5">
      <div className="flex gap-3">
        <div className="h-[92px] w-14 rounded bg-gray-800" />
        <div className="flex-1 pt-2">
          <div className="h-5 w-3/4 rounded bg-gray-800" />
          <div className="mt-3 h-3 w-1/3 rounded bg-gray-800" />
        </div>
      </div>
      <div className="mt-5 space-y-2.5">
        <div className="h-3 rounded bg-gray-800" />
        <div className="h-3 w-5/6 rounded bg-gray-800" />
        <div className="h-3 w-1/2 rounded bg-gray-800" />
      </div>
    </div>
  );
}
