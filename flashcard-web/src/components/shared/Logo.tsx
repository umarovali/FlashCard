export default function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 30) / 38} viewBox="0 0 220 160" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <rect x="0" y="0" width="180" height="130" rx="12" fill="#4A3FA0" />
      <rect x="18" y="16" width="180" height="130" rx="12" fill="#7B6FD4" />
      <rect x="36" y="32" width="180" height="130" rx="12" fill="#EAE8F8" />
      <text x="126" y="112" fontSize="60" fontWeight="400" fill="#4A3FA0" textAnchor="middle" fontFamily="system-ui, sans-serif">
        Fc
      </text>
    </svg>
  )
}
