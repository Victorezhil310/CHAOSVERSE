export function characterPortraitSvg(id, size = 68) {
  const portraits = {
    king: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <defs><radialGradient id="gKing" cx="50%" cy="40%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1e1b4b"/></radialGradient></defs>
        <rect width="100" height="100" rx="20" fill="url(#gKing)"/>
        <path d="M24 34 L34 16 L50 28 L66 16 L76 34 Z" fill="#fbbf24" stroke="#78350f" stroke-width="3"/>
        <path d="M20 88 C20 55 32 34 50 34 C68 34 80 55 80 88 Z" fill="#2563eb" stroke="#fbbf24" stroke-width="3"/>
        <ellipse cx="50" cy="56" rx="18" ry="15" fill="#0f172a"/>
        <ellipse cx="42" cy="56" rx="4.5" ry="6" fill="#38bdf8"/>
        <ellipse cx="58" cy="56" rx="4.5" ry="6" fill="#38bdf8"/>
      </svg>`,
    panda: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#bae6fd"/>
        <circle cx="28" cy="30" r="13" fill="#0f172a"/><circle cx="72" cy="30" r="13" fill="#0f172a"/>
        <circle cx="50" cy="54" r="28" fill="#ffffff" stroke="#0f172a" stroke-width="3"/>
        <ellipse cx="38" cy="50" rx="8" ry="10" fill="#0f172a"/><ellipse cx="62" cy="50" rx="8" ry="10" fill="#0f172a"/>
        <circle cx="39" cy="49" r="3" fill="#fff"/><circle cx="61" cy="49" r="3" fill="#fff"/>
        <ellipse cx="50" cy="60" rx="5" ry="3.5" fill="#0f172a"/>
        <path d="M43 66 Q50 72 57 66" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    knight: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#312e81"/>
        <path d="M44 12 L56 12 L62 28 L38 28 Z" fill="#f97316"/>
        <rect x="26" y="26" width="48" height="52" rx="18" fill="#94a3b8" stroke="#f59e0b" stroke-width="3"/>
        <rect x="34" y="44" width="32" height="14" rx="6" fill="#0f172a"/>
        <circle cx="42" cy="51" r="4" fill="#38bdf8"/><circle cx="58" cy="51" r="4" fill="#38bdf8"/>
      </svg>`,
    astronaut: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#0f172a"/>
        <circle cx="50" cy="52" r="30" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>
        <rect x="30" y="38" width="40" height="26" rx="12" fill="#0284c7" stroke="#38bdf8" stroke-width="2"/>
        <path d="M36 44 Q46 40 54 44" fill="none" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
        <circle cx="22" cy="22" r="3" fill="#fde047"/><circle cx="80" cy="26" r="2.5" fill="#fff"/>
      </svg>`,
    cat: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#fbcfe8"/>
        <polygon points="24,45 30,18 46,34" fill="#a855f7"/><polygon points="76,45 70,18 54,34" fill="#a855f7"/>
        <circle cx="50" cy="56" r="26" fill="#c084fc" stroke="#6b21a8" stroke-width="3"/>
        <circle cx="40" cy="52" r="5" fill="#0f172a"/><circle cx="60" cy="52" r="5" fill="#0f172a"/>
        <circle cx="41" cy="50" r="2" fill="#fff"/><circle cx="61" cy="50" r="2" fill="#fff"/>
        <polygon points="46,60 54,60 50,65" fill="#f43f5e"/>
      </svg>`,
    bunny: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#fde68a"/>
        <ellipse cx="38" cy="26" rx="8" ry="18" fill="#fff" stroke="#f472b6" stroke-width="2"/>
        <ellipse cx="62" cy="26" rx="8" ry="18" fill="#fff" stroke="#f472b6" stroke-width="2"/>
        <circle cx="50" cy="58" r="25" fill="#fff" stroke="#f472b6" stroke-width="3"/>
        <circle cx="40" cy="55" r="4.5" fill="#0f172a"/><circle cx="60" cy="55" r="4.5" fill="#0f172a"/>
        <ellipse cx="50" cy="63" rx="4" ry="3" fill="#fb7185"/>
      </svg>`,
    dragon: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" rx="20" fill="#7f1d1d"/>
        <polygon points="28,34 22,12 42,26" fill="#facc15"/><polygon points="72,34 78,12 58,26" fill="#facc15"/>
        <circle cx="50" cy="56" r="26" fill="#ef4444" stroke="#facc15" stroke-width="3"/>
        <circle cx="39" cy="52" r="5" fill="#fef08a"/><circle cx="61" cy="52" r="5" fill="#fef08a"/>
        <circle cx="39" cy="52" r="2.5" fill="#0f172a"/><circle cx="61" cy="52" r="2.5" fill="#0f172a"/>
        <path d="M40 67 L45 73 L50 67 L55 73 L60 67" fill="#fff"/>
      </svg>`
  };
  return portraits[id] || portraits.king;
}

export function crownLogoSvg() {
  return `
    <svg viewBox="0 0 260 110" class="logo-svg">
      <defs>
        <linearGradient id="crownG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
        <linearGradient id="chaosG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/>
        </linearGradient>
        <linearGradient id="verseG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#86efac"/><stop offset="55%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/>
        </linearGradient>
      </defs>
      <path d="M96 34 L106 10 L130 24 L154 10 L164 34 Z" fill="url(#crownG)" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="130" cy="24" r="4" fill="#38bdf8"/>
      <text x="130" y="72" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="38" fill="url(#chaosG)" stroke="#1e1b4b" stroke-width="6" paint-order="stroke">CHAOS</text>
      <text x="130" y="102" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="34" fill="url(#verseG)" stroke="#052e16" stroke-width="6" paint-order="stroke">VERSE</text>
    </svg>`;
}
