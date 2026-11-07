export default function FoodArt() {
  return (
    <svg
      viewBox="0 0 600 440"
      role="img"
      aria-label="Two chickpea wraps with lettuce, carrot, and lemon"
      className="food-art"
    >
      <defs>
        <pattern
          id="speckles"
          width="34"
          height="36"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="12" r="2" fill="#bd8b54" opacity=".35" />
          <path d="m22 25 4 2" stroke="#bd8b54" strokeWidth="2" opacity=".3" />
        </pattern>
        <filter id="shadow">
          <feDropShadow
            dx="0"
            dy="12"
            stdDeviation="12"
            floodColor="#516447"
            floodOpacity=".16"
          />
        </filter>
      </defs>
      <ellipse
        cx="300"
        cy="360"
        rx="222"
        ry="37"
        fill="#758967"
        opacity=".13"
      />
      <circle cx="300" cy="220" r="184" fill="#fffdf3" filter="url(#shadow)" />
      <circle
        cx="300"
        cy="220"
        r="162"
        fill="none"
        stroke="#e8e7d9"
        strokeWidth="2"
      />
      {[
        "translate(145 100) rotate(-23 95 125)",
        "translate(310 120) rotate(19 95 125) scale(.9)",
      ].map((t, i) => (
        <g key={i} transform={t}>
          <path d="M13 23Q95-14 176 27L155 233Q93 267 36 232Z" fill="#e7c88f" />
          <path
            d="M18 41Q-5 9 26 7Q30-19 56 3Q72-23 91 2Q121-19 130 9Q163-11 176 16L167 86L30 91Z"
            fill="#57854e"
          />
          <path
            d="M40 33Q29 14 54 19Q72 0 92 22Q115 1 131 29Q157 10 155 43L140 80H46Z"
            fill="#80a55e"
          />
          {[45, 75, 105, 132].map((x, n) => (
            <g key={x}>
              <circle cx={x} cy={42 + (n % 2) * 18} r="13" fill="#e5b86f" />
              <path
                d={`M${x - 3} ${40 + (n % 2) * 18}q6-5 8 3`}
                stroke="#c29655"
                strokeWidth="2"
                fill="none"
              />
            </g>
          ))}
          <path
            d="m36 29 100 40M48 64l75-37M67 18l46 55"
            stroke="#eb9053"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path d="M14 74 156 161 153 234Q94 267 36 232Z" fill="#f1d7a5" />
          <path d="m14 74 142 87" stroke="#d5b276" strokeWidth="2" />
          <path
            d="M14 74 156 161 153 234Q94 267 36 232Z"
            fill="url(#speckles)"
          />
        </g>
      ))}
      <g transform="translate(433 309) rotate(-16)">
        <path d="M0 0a58 58 0 0 0 100 0Z" fill="#e7bf49" />
        <path d="M7 1a50 50 0 0 0 86 0Z" fill="#fff6bc" />
        <path
          d="m50 2-27 32m27-32 0 45m0-45 29 32"
          stroke="#e7bf49"
          strokeWidth="3"
        />
      </g>
      <path
        d="M91 318q-40-44-28-63 36 2 35 49m-3 15q-3-47 25-48 20 30-23 50"
        fill="#547e51"
      />
      <path d="m95 336-7-52" stroke="#315a39" strokeWidth="3" />
      <circle cx="413" cy="77" r="8" fill="#c0ceaa" />
      <path
        d="m120 102 6-15m-13 7 17 2m357 117 6-15m-13 7 17 2"
        stroke="#7b9367"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
