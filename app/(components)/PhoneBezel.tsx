const CORNER_PATH = 'M5.50871e-06 0C-0.00788227 37.3001 8.99616 50.0116 50 50H5.50871e-06V0Z'

/**
 * Decorative phone-frame border around the auth + landing pages.
 *
 * Visible on every viewport — both mobile and desktop. The white
 * frame is part of the design language regardless of form factor.
 * (An earlier iteration hid it on mobile to save vertical space; the
 * design choice now is consistency over a few px of viewport.)
 */
export function PhoneBezel() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]">
      {/* Straight border edges */}
      <div className="fixed top-0 left-0 right-0 h-3 bg-white" />
      <div className="fixed bottom-0 left-0 right-0 h-3 bg-white" />
      <div className="fixed top-0 left-0 bottom-0 w-3 bg-white" />
      <div className="fixed top-0 right-0 bottom-0 w-3 bg-white" />

      <BezelCorner className="bottom-3 left-3" />
      <BezelCorner className="bottom-3 right-3 -scale-x-100" />
      <BezelCorner className="top-3 left-3 -scale-y-100" />
      <BezelCorner className="top-3 right-3 -scale-x-100 -scale-y-100" />
    </div>
  )
}

/**
 * One white inner corner of the frame, drawn for the bottom left; flip it
 * with `-scale-x-100` / `-scale-y-100` for the others.
 */
export function BezelCorner({ className }: { className: string }) {
  return (
    <svg
      className={`absolute ${className}`}
      width="50"
      height="50"
      viewBox="0 0 50 50"
      fill="none"
      aria-hidden="true"
    >
      <path d={CORNER_PATH} fill="white" />
    </svg>
  )
}
