export const ASSET_PORTRAITS = {
  king: './assets/char_king.jpg',
  panda: './assets/char_panda.jpg',
  knight: './assets/char_knight.jpg',
  astronaut: './assets/char_astronaut.jpg',
  cat: './assets/char_cat.jpg',
  bunny: './assets/char_bunny.jpg',
  dragon: './assets/char_dragon.jpg'
};

export function characterPortraitImg(id) {
  const src = ASSET_PORTRAITS[id] || ASSET_PORTRAITS.king;
  return `<img src="${src}" alt="${id}" />`;
}

export function crownLogoSvg(variant = 'splash') {
  const topColors = variant === 'splash'
    ? '<stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#ec4899"/><stop offset="100%" stop-color="#a855f7"/>'
    : '<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#d97706"/>';

  return `
    <svg viewBox="0 0 300 120" style="width:255px;max-width:86%;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.65))">
      <defs>
        <linearGradient id="topGrad_${variant}" x1="0" y1="0" x2="0" y2="1">${topColors}</linearGradient>
        <linearGradient id="botGrad_${variant}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#bef264"/><stop offset="55%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/>
        </linearGradient>
        <linearGradient id="crGrad_${variant}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <path d="M115 34 L123 10 L150 24 L177 10 L185 34 Z" fill="url(#crGrad_${variant})" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="150" cy="23" r="4" fill="#38bdf8"/>
      <text x="150" y="74" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="44" fill="url(#topGrad_${variant})" stroke="#1e1b4b" stroke-width="8" paint-order="stroke">CHAOS</text>
      <text x="150" y="109" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="39" fill="url(#botGrad_${variant})" stroke="#052e16" stroke-width="8" paint-order="stroke">VERSE</text>
    </svg>`;
}
