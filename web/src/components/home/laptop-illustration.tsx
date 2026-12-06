/** Decorative laptop drawing for the hero plan card (no product photo is implied). */
export function LaptopIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 160" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="qt-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#312E81" />
          <stop offset="0.55" stopColor="#4F46E5" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      {/* lid */}
      <rect x="34" y="12" width="172" height="112" rx="8" fill="#14132B" />
      <rect x="40" y="18" width="160" height="100" rx="3" fill="url(#qt-screen)" />
      {/* soft waves on the screen */}
      <path d="M40 92 C 80 70, 120 110, 200 74 L200 118 L40 118 Z" fill="#FFFFFF" opacity="0.14" />
      <path d="M40 104 C 90 88, 140 120, 200 96 L200 118 L40 118 Z" fill="#FFFFFF" opacity="0.12" />
      {/* base */}
      <path d="M14 126 H226 L216 140 C214 143 211 144 208 144 H32 C29 144 26 143 24 140 Z" fill="#C9C8D9" />
      <rect x="100" y="126" width="40" height="5" rx="2.5" fill="#A5A4C0" />
    </svg>
  );
}
