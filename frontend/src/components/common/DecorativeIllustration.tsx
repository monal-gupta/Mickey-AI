export function BotanicalSprig({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 50C24 38 34 26 48 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M27 37C21 34 18 28 20 22C26 23 30 29 27 37Z"
        fill="#DDEBE2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M36 27C43 26 48 30 47 36C40 37 35 33 36 27Z"
        fill="#E8DDF7"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M42 19C39 14 40 9 46 8C48 13 46 18 42 19Z"
        fill="#F5DDE5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function WarmWavyUnderline({ className = 'w-40 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 10.5C28 3.5 52 14 78 8C104 2 128 13 154 7.5C163 5.5 171 6.5 177 8.5"
        stroke="#C4A6DC"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
