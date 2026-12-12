// Built-in samples (all original, MIT): gradients, clip paths, arcs, text, a stylesheet and SMIL animation.
export const SAMPLES = {
  'sunset-landscape': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b5a"/><stop offset=".55" stop-color="#ff7a59"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
    <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7d6"/><stop offset=".6" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a6a" stop-opacity=".8"/><stop offset="1" stop-color="#3a2a6a"/></linearGradient>
    <clipPath id="frame"><rect x="0" y="0" width="480" height="300" rx="28"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="480" height="300" fill="url(#sky)"/>
    <circle cx="240" cy="190" r="90" fill="url(#sun)"/>
    <path d="M0 200 L70 130 L120 170 L190 95 L260 175 L320 120 L400 180 L480 140 L480 300 L0 300Z" fill="#3b2463"/>
    <path d="M0 225 Q120 180 240 215 T480 205 L480 300 L0 300Z" fill="#24183f"/>
    <rect y="235" width="480" height="65" fill="url(#lake)"/>
    <g stroke="#ffe2b0" stroke-width="3" stroke-linecap="round" opacity=".6"><path d="M200 252h80M215 266h50M228 280h24"/></g>
    <g fill="#24183f"><path d="M60 236 l12-40 l12 40z"/><path d="M90 236 l9-30 l9 30z"/><path d="M400 236 l14-46 l14 46z"/></g>
  </g>
</svg>`,
  'app-icon': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#ec4899"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect x="16" y="16" width="224" height="224" rx="56" fill="url(#bg)"/>
  <path d="M16 72 a56 56 0 0 1 56 -56 h112 a56 56 0 0 1 56 56 v24 Q128 140 16 96Z" fill="url(#shine)"/>
  <g fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"><path d="M84 92 L56 128 L84 164"/><path d="M172 92 L200 128 L172 164"/><path d="M144 76 L112 180"/></g>
</svg>`,
  'loading-spinner': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <circle cx="60" cy="60" r="44" fill="none" stroke="#e5e7eb" stroke-width="12"/>
  <circle cx="60" cy="60" r="44" fill="none" stroke="#10b981" stroke-width="12" stroke-linecap="round" stroke-dasharray="70 210">
    <animateTransform attributeName="transform" type="rotate" values="0 60 60;360 60 60" dur="1.2s" repeatCount="indefinite"/>
  </circle>
  <circle cx="60" cy="60" r="10" fill="#10b981"><animate attributeName="r" values="6;14;6" dur="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.4;1" dur="1.2s" repeatCount="indefinite"/></circle>
</svg>`,
  'badge-with-text': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120">
  <style>.pill{fill:#0f172a}.dot{fill:#22c55e}.label{fill:#e2e8f0;font:600 34px sans-serif}.sub{fill:#94a3b8;font:400 16px sans-serif}</style>
  <rect class="pill" x="4" y="4" width="292" height="112" rx="56"/>
  <circle class="dot" cx="62" cy="60" r="18"/>
  <text class="label" x="96" y="62">Online</text>
  <text class="sub" x="98" y="88">all systems normal</text>
</svg>`,
  'chart-arcs': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <g transform="translate(100 100)" stroke-width="28" fill="none">
    <path d="M0 -70 A70 70 0 0 1 66.6 21.6" stroke="#f59e0b"/>
    <path d="M66.6 21.6 A70 70 0 0 1 -41.1 56.6" stroke="#3b82f6"/>
    <path d="M-41.1 56.6 A70 70 0 0 1 0 -70" stroke="#ef4444"/>
  </g>
  <text x="100" y="108" text-anchor="middle" font-size="26" font-weight="700" fill="#334155" font-family="sans-serif">72%</text>
</svg>`,
};
