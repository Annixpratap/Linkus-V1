export default function ProductScene() {
  return (
    <svg
      viewBox="0 0 600 480"
      role="img"
      aria-label="A candidate and an interviewer discussing code over a video call"
      className="scene"
    >
      <defs>
        <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.1" fill="#2442bd" />
        </pattern>
        <pattern
          id="lines"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V7" stroke="#182546" strokeWidth="1.6" />
        </pattern>
      </defs>
      <g
        stroke="#192541"
        strokeWidth="2.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M45 400V249a152 152 0 0 1 304 0v151"
          stroke="none"
          fill="#dde5ff"
        />
        <circle cx="410" cy="207" r="174" fill="#e4eaff" stroke="none" />
        <path
          d="M70 387V244a127 127 0 0 1 254 0v143M196 119v260M71 241h249"
          stroke="#aab9eb"
          fill="none"
          strokeWidth="1.5"
        />
        <path d="M454 58h103v150H454z" fill="url(#dots)" stroke="none" />
        <g transform="translate(285 87)">
          <rect x="7" y="8" width="263" height="221" rx="8" fill="#192541" />
          <rect width="263" height="221" rx="8" fill="#fafbff" />
          <path d="M0 25h263" fill="none" />
          {[13, 24, 35].map((x) => (
            <circle key={x} cx={x} cy="13" r="2" fill="#192541" stroke="none" />
          ))}
          <path d="M218 13h29" />
          <path
            d="M41 220q2-51 49-61l30-9 45 2 38 14q27 9 34 54z"
            fill="#b8c9ff"
          />
          <path d="M105 156l9-38 42-5 6 43q-22 34-57 0z" fill="#eebda0" />
          <path d="M110 136q14 18 37 13l-40 6z" fill="#192541" />
          <path
            d="M105 61q-16 20-11 51l-6 12 10 1q6 24 29 19 35-6 39-44l-1-41z"
            fill="#f5c9ac"
          />
          <path
            d="M97 86q-21-8-10-23-4-19 16-17 2-15 19-9 10-14 24 0 20-6 22 10 18 0 15 17 14 7 3 21 0 18-20 32l-6-22-13 3-5-22q-9 6-19-2-9 8-17 2z"
            fill="#192541"
          />
          <path d="M155 99q12-19 18-4t-16 20" fill="#f5c9ac" />
          <path
            d="M161 105l5-7M111 127q8 5 16-3M104 90l-7 1m23-2 10 1"
            fill="none"
          />
          <g fill="none" strokeWidth="2.6">
            <circle cx="98" cy="102" r="10" />
            <circle cx="128" cy="102" r="12" />
            <path d="M109 101h7m24-1 15-4" />
          </g>
          <path
            d="M99 101v3m27-3v3m-24 54q26 45 63 2m-74 58-5-22m111-9-6 32"
            fill="none"
          />
          <path
            d="M69 219h-35l6-37-14-17q-13-17-5-18 5 0 13 8l-8-24q-2-10 5-7l11 23-5-30q0-9 7-5l7 31 2-23q2-8 7-2l1 33q7-15 14-12 4 3-4 18l-10 26z"
            fill="#f5c9ac"
          />
          <path d="M34 184l29-5 11 40H28z" fill="#b8c9ff" />
        </g>
        <path
          d="M46 414q-16-95 55-131l65-22 58 32q28 15 39 55l27 66z"
          fill="#354fd0"
        />
        <path
          d="M82 414q-8-49 9-80m99-28 25 68m-97-27 13 51"
          stroke="#a5b9ff"
          fill="none"
        />
        <path
          d="M111 259l12-48 53 8-2 46 18 14q-11 32-43 25-26-7-44-37z"
          fill="#edb190"
        />
        <path d="M154 234l21 6-1 23-21-21z" fill="#192541" />
        <path
          d="M117 155q38-36 79 2l22 52-11 3q2 41-31 37-32-4-47-44z"
          fill="#fac6a4"
        />
        <path
          d="M191 155q-9 18-31 30l-6 25-17-7q18 46-16 60-17 6-29-7-31 7-37-21-16-20 8-40-9-19 13-30 5-31 31-30 12-28 47-20 43-4 53 37l-1 21z"
          fill="#192541"
        />
        <path d="M141 197q-22-19-20 4t24 14" fill="#fac6a4" />
        <path
          d="M137 208l-8-8m59-14 10-1m-5 11v4m12 22q-8 5-16-2"
          fill="none"
        />
        <circle cx="134" cy="218" r="5" fill="#fafbff" />
        <path
          d="M142 132q-42-1-43 50m-17 30q-11 24 7 30m-5-67q-19 8-13 20"
          fill="none"
          stroke="#889bd7"
          strokeWidth="1.6"
        />
        <path
          d="M102 264q38 70 90 15m-94-8q41 73 100 14"
          fill="none"
          stroke="#c1d1ff"
        />
        <path
          d="M95 374q60 14 115 12l54-14q27-7 41 8l27 16-5 12-55-10-63 15H95"
          fill="#fac6a4"
        />
        <path d="M83 340l-11 40q-11 34 24 34h113l10-35-96-12" fill="#354fd0" />
        <path d="M88 375l27-5m85 12-7 28" stroke="#b8c9ff" fill="none" />
        <path d="M250 409l36-100h157l-34 100z" fill="#9eb3fb" />
        <path d="M249 409l37-100h11l-36 100z" fill="url(#lines)" />
        <path d="M215 405h195v10H215z" fill="#e4eaff" />
        <path
          d="M358 350l-10 10 6 8m14-16 5 8-10 8"
          fill="none"
          strokeWidth="3"
        />
        <path d="M472 414l-5-54h51l-7 54z" fill="#fafbff" />
        <path d="M518 368q31-4 19 17-4 6-21 6" fill="none" />
        <path d="M473 375h42v15h-40" fill="url(#lines)" stroke="none" />
        <path d="M22 415h554m-501 14h91m259 4h108" fill="none" />
        <path d="M235 46h94v53h-51l-21 18V99h-22z" fill="#354fd0" />
        <path
          d="M262 64l-10 9 10 8m38-17 10 9-10 8m-13-23-12 30"
          fill="none"
          stroke="#fafbff"
          strokeWidth="3"
        />
        <path
          d="M85 80l-14-14m34 5-4-24M63 99l-21-3m515 233 13-14m-7 31 21-3"
          fill="none"
          stroke="#354fd0"
          strokeWidth="3"
        />
      </g>
    </svg>
  );
}
