/**
 * Hình minh họa y tế từ Figma Make: đôi thận khỏe mạnh trong vòng tròn bảo vệ.
 */
export function KidneyArt() {
  return (
    <svg
      viewBox="0 0 360 290"
      className="figma-kidney-art"
      aria-label="Minh họa đôi thận khỏe mạnh trong vòng tròn bảo vệ"
      role="img"
    >
      <defs>
        <linearGradient id="figmaKidneyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#59b9aa" />
          <stop offset="1" stopColor="#178e80" />
        </linearGradient>
      </defs>
      <circle cx="181" cy="145" r="117" fill="#dff1ea" />
      <circle
        cx="181"
        cy="145"
        r="93"
        fill="#ecf7ef"
        stroke="#c4e3d7"
        strokeDasharray="4 7"
      />
      <path
        d="M164 119c0-33-27-45-48-25-25 24-25 72 2 91 25 18 48-3 44-25-2-12-18-12-16-25 1-7 18-6 18-16Z"
        fill="url(#figmaKidneyGrad)"
        stroke="#208c7e"
        strokeWidth="2"
      />
      <path
        d="M199 119c0-33 27-45 48-25 25 24 25 72-2 91-25 18-48-3-44-25 2-12 18-12 16-25-1-7-18-6-18-16Z"
        fill="url(#figmaKidneyGrad)"
        stroke="#208c7e"
        strokeWidth="2"
      />
      <path
        d="M155 139c24 4 20 35 20 73m32-73c-24 4-20 35-20 73"
        fill="none"
        stroke="#ddb68a"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M181 73v55m0-12-22 9m22-9 24 9"
        stroke="#df9c8b"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M123 107c-13 9-16 25-15 36m131-36c12 10 15 23 14 35"
        fill="none"
        stroke="#9ad6c7"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g transform="translate(266 65)">
        <rect width="48" height="48" rx="16" fill="white" stroke="#d8e9e2" />
        <path
          d="m24 11 11 5v9c0 7-11 13-11 13S13 32 13 25v-9Z"
          fill="#e2f4eb"
          stroke="#168a73"
          strokeWidth="1.5"
        />
        <path
          d="m19 24 4 4 7-8"
          fill="none"
          stroke="#168a73"
          strokeWidth="2"
        />
      </g>
      <g transform="translate(43 184)">
        <rect width="48" height="48" rx="16" fill="white" stroke="#d8e9e2" />
        <path
          d="M24 12v24M12 24h24"
          stroke="#269b87"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <path
        d="m65 77 4-8 4 8 8 4-8 4-4 8-4-8-8-4Zm218 132 3-6 3 6 6 3-6 3-3 6-3-6-6-3Z"
        fill="#8fc7b4"
      />
    </svg>
  )
}
