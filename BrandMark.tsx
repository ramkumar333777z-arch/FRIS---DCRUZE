/** FRIS mark: a shield containing a firmware chip. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role="img"
      aria-label="FRIS"
    >
      <path
        d="M16 2.6 27 7.1v9.2c0 6.3-4.4 11.2-11 13.4C9.4 27.5 5 22.6 5 16.3V7.1L16 2.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="11.5"
        y="11.5"
        width="9"
        height="9"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M16 8.4v3.1M16 20.5v3.1M8.4 16h3.1M20.5 16h3.1"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
