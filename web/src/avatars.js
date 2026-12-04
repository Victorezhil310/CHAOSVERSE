export function characterPortraitSvg(id, size = 68) {
  const portraits = {
    king: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <defs><linearGradient id="bgK" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>
        <rect width="100" height="100" fill="url(#bgK)"/>
        <path d="M22 98 C25 68 38 62 50 62 C62 62 75 68 78 98 Z" fill="#2563eb" stroke="#0f172a" stroke-width="2.5"/>
        <path d="M34 64 L50 74 L66 64 L62 54 L38 54 Z" fill="#dc2626" stroke="#0f172a" stroke-width="2"/>
        <circle cx="50" cy="42" r="18" fill="#fde6d0" stroke="#0f172a" stroke-width="2.5"/>
        <path d="M30 40 C30 22 44 16 56 20 C68 24 72 34 68 42 C60 32 42 30 30 40 Z" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
        <circle cx="43" cy="43" r="2.6" fill="#0f172a"/><circle cx="57" cy="43" r="2.6" fill="#0f172a"/>
        <path d="M45 51 Q50 54 55 51" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    knight: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#1e293b"/>
        <path d="M20 98 C24 68 36 62 50 62 C64 62 76 68 80 98 Z" fill="#d4af37" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="50" cy="42" r="18" fill="#fde6d0" stroke="#0f172a" stroke-width="2.5"/>
        <path d="M30 38 L42 18 L52 28 L64 18 L70 38 C58 30 42 30 30 38 Z" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
        <circle cx="43" cy="44" r="2.5" fill="#0f172a"/><circle cx="57" cy="44" r="2.5" fill="#0f172a"/>
      </svg>`,
    cat: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#312e81"/>
        <path d="M22 98 C26 68 38 62 50 62 C62 62 74 68 78 98 Z" fill="#3b82f6" stroke="#d4af37" stroke-width="2"/>
        <circle cx="50" cy="43" r="18" fill="#fde6d0" stroke="#0f172a" stroke-width="2.5"/>
        <path d="M31 44 C28 24 40 16 52 18 C66 20 72 30 69 48 C62 34 40 32 31 44 Z" fill="#eab308" stroke="#0f172a" stroke-width="2"/>
        <circle cx="43" cy="44" r="2.6" fill="#0284c7"/><circle cx="57" cy="44" r="2.6" fill="#0284c7"/>
      </svg>`,
    astronaut: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#0f172a"/>
        <path d="M22 98 C25 68 38 62 50 62 C62 62 75 68 78 98 Z" fill="#e2e8f0" stroke="#38bdf8" stroke-width="2.5"/>
        <circle cx="50" cy="42" r="21" fill="#f8fafc" stroke="#64748b" stroke-width="2.5"/>
        <rect x="34" y="32" width="32" height="20" rx="8" fill="#0284c7" stroke="#38bdf8" stroke-width="2"/>
        <path d="M39 38 Q48 35 58 38" fill="none" stroke="#bae6fd" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
    panda: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#0f766e"/>
        <circle cx="32" cy="28" r="10" fill="#0f172a"/><circle cx="68" cy="28" r="10" fill="#0f172a"/>
        <circle cx="50" cy="46" r="22" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
        <ellipse cx="41" cy="43" rx="6" ry="7" fill="#0f172a"/><ellipse cx="59" cy="43" rx="6" ry="7" fill="#0f172a"/>
        <circle cx="42" cy="42" r="2" fill="#fff"/><circle cx="58" cy="42" r="2" fill="#fff"/>
        <path d="M24 98 C28 70 38 66 50 66 C62 66 72 70 76 98 Z" fill="#10b981" stroke="#0f172a" stroke-width="2.5"/>
      </svg>`,
    bunny: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#4c1d95"/>
        <ellipse cx="39" cy="22" rx="7" ry="15" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
        <ellipse cx="61" cy="22" rx="7" ry="15" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
        <circle cx="50" cy="48" r="20" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="42" cy="46" r="3" fill="#0f172a"/><circle cx="58" cy="46" r="3" fill="#0f172a"/>
        <path d="M24 98 C28 70 38 66 50 66 C62 66 72 70 76 98 Z" fill="#f472b6" stroke="#0f172a" stroke-width="2.5"/>
      </svg>`,
    dragon: `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}">
        <rect width="100" height="100" fill="#450a0a"/>
        <polygon points="30,30 24,10 42,22" fill="#d4af37"/><polygon points="70,30 76,10 58,22" fill="#d4af37"/>
        <circle cx="50" cy="45" r="21" fill="#dc2626" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="42" cy="43" r="3.5" fill="#fef08a"/><circle cx="58" cy="43" r="3.5" fill="#fef08a"/>
        <path d="M22 98 C26 70 38 66 50 66 C62 66 74 70 78 98 Z" fill="#b91c1c" stroke="#d4af37" stroke-width="2.5"/>
      </svg>`
  };
  return portraits[id] || portraits.king;
}

export function crownLogoSvg() {
  return `
    <svg viewBox="0 0 280 96" class="crest-svg">
      <defs>
        <linearGradient id="mythGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fffbeb"/><stop offset="45%" stop-color="#f6e29c"/><stop offset="100%" stop-color="#b48a2b"/>
        </linearGradient>
      </defs>
      <polygon points="140,6 158,22 140,38 122,22" fill="#1e293b" stroke="#d4af37" stroke-width="2.5"/>
      <polygon points="140,12 149,22 140,32 131,22" fill="#38bdf8"/>
      <rect x="20" y="34" width="240" height="46" rx="8" fill="rgba(15,23,42,0.86)" stroke="#d4af37" stroke-width="2.5"/>
      <text x="140" y="66" text-anchor="middle" font-family="Cinzel, serif" font-weight="800" font-size="30" letter-spacing="2" fill="url(#mythGold)" stroke="#0f172a" stroke-width="3" paint-order="stroke">CHAOSVERSE</text>
    </svg>`;
}
