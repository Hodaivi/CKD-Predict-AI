/**
 * Minh họa giải phẫu thận dạng vector tinh tế, nhẹ nhàng (Editorial Clinical Calm).
 * Không sử dụng chi tiết gây sợ hãi; dùng bảng màu Sage, Teal và Warm Cream.
 */
export function HeroMedicalIllustration() {
  return (
    <div className="hero-illustration" aria-hidden="true">
      <svg
        viewBox="0 0 460 440"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="hero-illustration-svg"
        role="img"
      >
        <defs>
          <radialGradient id="sageBackdrop" cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor="#E2EBE3" />
            <stop offset="72%" stopColor="#EEF3EE" />
            <stop offset="100%" stopColor="#FAF8F4" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="kidneyLeftGrad" x1="110" y1="120" x2="205" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B7A72" />
            <stop offset="100%" stopColor="#0F5C56" />
          </linearGradient>
          <linearGradient id="kidneyRightGrad" x1="350" y1="120" x2="255" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26877E" />
            <stop offset="100%" stopColor="#0F5C56" />
          </linearGradient>
        </defs>

        {/* Soft Sage Organic Halo */}
        <circle cx="230" cy="220" r="196" fill="url(#sageBackdrop)" />
        <circle
          cx="230"
          cy="220"
          r="164"
          stroke="#C8D6CB"
          strokeWidth="1.25"
          strokeDasharray="6 8"
        />
        <circle cx="230" cy="220" r="126" stroke="#D7E2D9" strokeWidth="1" />

        {/* Central Vascular Trunk (Stylized & Calm) */}
        <path
          d="M230 92V338"
          stroke="#4A6B5D"
          strokeWidth="7"
          strokeLinecap="round"
          opacity="0.32"
        />
        <path
          d="M230 92V338"
          stroke="#0F5C56"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Renal Vessel Branches */}
        <path
          d="M230 198C210 198 196 202 182 206"
          stroke="#4A6B5D"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M230 212C250 212 264 216 278 220"
          stroke="#4A6B5D"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Gentle Ureter Paths */}
        <path
          d="M180 226C192 252 204 294 206 346"
          stroke="#4A6B5D"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.4"
        />
        <path
          d="M280 236C268 262 256 298 254 346"
          stroke="#4A6B5D"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.4"
        />

        {/* Left Kidney (Slightly Higher, Anatomically Accurate & Soft) */}
        <path
          d="M172 134C135 128 106 160 106 206C106 254 134 288 168 282C184 279 194 265 190 248C186 232 174 224 174 206C174 188 186 180 190 165C194 148 186 136 172 134Z"
          fill="url(#kidneyLeftGrad)"
        />
        {/* Inner Calyx Silhouette (Left) */}
        <path
          d="M158 158C142 162 132 182 132 206C132 230 142 250 158 254"
          stroke="#FAF8F4"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.42"
        />
        <path
          d="M148 184C156 190 162 198 162 206C162 214 156 222 148 228"
          stroke="#FAF8F4"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.35"
        />

        {/* Right Kidney (Slightly Lower, Balanced) */}
        <path
          d="M288 144C325 138 354 170 354 216C354 264 326 298 292 292C276 289 266 275 270 258C274 242 286 234 286 216C286 198 274 190 270 175C266 158 274 146 288 144Z"
          fill="url(#kidneyRightGrad)"
        />
        {/* Inner Calyx Silhouette (Right) */}
        <path
          d="M302 168C318 172 328 192 328 216C328 240 318 260 302 264"
          stroke="#FAF8F4"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.42"
        />
        <path
          d="M312 194C304 200 298 208 298 216C298 224 304 232 312 238"
          stroke="#FAF8F4"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.35"
        />

        {/* Subtle Clinical Pulse Nodes */}
        <circle cx="230" cy="112" r="5" fill="#0F5C56" />
        <circle cx="230" cy="112" r="10" stroke="#0F5C56" strokeWidth="1.25" opacity="0.35" />

        <circle cx="144" cy="206" r="4" fill="#FAF8F4" opacity="0.85" />
        <circle cx="316" cy="216" r="4" fill="#FAF8F4" opacity="0.85" />

        {/* Delicate Editorial Leaf/Botanical Accent (Care & Renewal) */}
        <path
          d="M336 96C352 96 364 108 364 124C348 124 336 112 336 96Z"
          fill="#4A6B5D"
          opacity="0.22"
        />
        <path
          d="M96 318C112 318 124 330 124 346C108 346 96 334 96 318Z"
          fill="#0F5C56"
          opacity="0.16"
        />
      </svg>
    </div>
  )
}
