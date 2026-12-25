export default function PalmMark({ className = 'brand-mark' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M31 62c.4-8 1-18 1.4-26"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M28.2 44h6.2M28.6 50h5.4M29 56h4.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.45"
      />
      <g fill="currentColor">
        <path d="M33 36c-1.2-11-9-19-22-21 9 2.2 16 8.4 19.6 16.6 1 2.2 1.8 3.6 2.4 4.4Z" />
        <path d="M33 36c1.4-12 10-19.2 24-19-9.2 2.6-16 9.2-20.2 17.2-1.1 2.1-2.4 2.6-3.8 1.8Z" />
        <path d="M33 35c-8-7.2-18.4-9.2-30-5.2 9.4.2 18.2 3.6 24.6 9.2 1.8 1.6 3.4.6 5.4-4Z" />
        <path d="M33 35c9-6.4 20-7.2 32-2.2-10.2.4-19.6 3.2-26.2 9-1.8 1.6-3.6.4-5.8-6.8Z" />
        <path d="M33 34c-.4-8-1-16 .6-26 1.2 8.4 1.2 16.8-.6 26Z" />
        <path d="M33 35c-4-9-4.6-16-2.2-24 3.2 7.2 4.4 14.6 2.2 24Z" opacity="0.82" />
      </g>
      <circle cx="37.5" cy="39" r="3.1" fill="#e07a2f" />
      <circle cx="34.2" cy="41.2" r="2.3" fill="#c45c1a" />
      <circle cx="39.6" cy="42" r="1.8" fill="#f0a15a" />
    </svg>
  )
}
