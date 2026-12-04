import type { ItemLine } from '../../types/board';

export function SpiritStoneSvg({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none shrink-0 select-none ${className}`}
    >
      <path
        d="M12 2.5L19.5 8.5L16.5 20.5H7.5L4.5 8.5L12 2.5Z"
        fill="#7ACCE5"
        stroke="#4A3525"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M12 2.5L15.5 9L12 20.5L8.5 9L12 2.5Z"
        fill="#C8F1FA"
        stroke="#4A3525"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M4.5 8.5H19.5" stroke="#4A3525" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function BountyTagSvg({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none shrink-0 select-none ${className}`}
    >
      <circle cx="12" cy="12" r="9" fill="#F4B942" stroke="#4A3525" strokeWidth="2" />
      <circle cx="12" cy="12" r="5.5" fill="#FFF3C4" stroke="#4A3525" strokeWidth="1.4" />
      <path
        d="M12 8.5V15.5M9.5 12H14.5"
        stroke="#B83A2A"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InfusedSparkSvg({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none shrink-0 select-none ${className}`}
    >
      <path
        d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7L12 2.5Z"
        fill="#F4B942"
        stroke="#4A3525"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LineIconSvg({
  line,
  className = 'h-3.5 w-3.5',
}: {
  line: ItemLine;
  className?: string;
}) {
  if (line === 'alchemy') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none shrink-0 select-none ${className}`}
      >
        <path
          d="M7 10H17L18.5 17.5C18.5 19.2 15.6 20.5 12 20.5C8.4 20.5 5.5 19.2 5.5 17.5L7 10Z"
          fill="#E8915C"
          stroke="#4A3525"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 7.5C8.5 5.8 10 4.5 12 4.5C14 4.5 15.5 5.8 15.5 7.5"
          stroke="#B83A2A"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect x="6" y="9" width="12" height="2.5" rx="1.2" fill="#FFF3C4" stroke="#4A3525" strokeWidth="1.5" />
      </svg>
    );
  }

  if (line === 'dark_cuisine') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none shrink-0 select-none ${className}`}
      >
        <path
          d="M9.5 4H14.5V8L18.5 14.5C19.5 16.5 18.2 19.5 15.8 19.5H8.2C5.8 19.5 4.5 16.5 5.5 14.5L9.5 8V4Z"
          fill="#C7A4E0"
          stroke="#4A3525"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M8.5 4H15.5" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
        <circle cx="10" cy="14" r="1.2" fill="#4A3525" />
        <circle cx="14" cy="14" r="1.2" fill="#4A3525" />
      </svg>
    );
  }

  // tea / spawner default: teapot
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none shrink-0 select-none ${className}`}
    >
      <path
        d="M7 10.5C7 8.5 9.2 7.5 12 7.5C14.8 7.5 17 8.5 17 10.5V16.5C17 18.5 14.8 19.5 12 19.5C9.2 19.5 7 18.5 7 16.5V10.5Z"
        fill="#A8D48A"
        stroke="#4A3525"
        strokeWidth="1.8"
      />
      <path
        d="M7 12L4 10.5M17 11C19 11 20 12.2 20 13.8C20 15.4 19 16.5 17 16.5"
        stroke="#4A3525"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="12" cy="6" r="1.5" fill="#FFF3C4" stroke="#4A3525" strokeWidth="1.5" />
    </svg>
  );
}
