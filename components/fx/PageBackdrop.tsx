/**
 * Lightweight backdrop for inner pages (pure CSS, no WebGL):
 * a fine film grain only — no colour clouds or grid lines behind the content.
 */
export default function PageBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="grain absolute inset-0" />
    </div>
  );
}
