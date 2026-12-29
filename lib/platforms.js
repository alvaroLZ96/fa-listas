export const OFFERS = {
  flatrate: "Suscripción",
  free: "Gratis",
  ads: "Con anuncios",
  rent: "Alquiler",
  buy: "Compra",
  other: "Otros",
};

export const DEFAULT_OFFERS = ["flatrate", "free", "ads"];

export function offerKey(label) {
  const t = (label ?? "").toLowerCase();
  if (/suscrip|subscri|flatrate|stream/.test(t)) return "flatrate";
  if (/anuncio|\bads?\b/.test(t)) return "ads";
  if (/gratis|free/.test(t)) return "free";
  if (/alquiler|rent/.test(t)) return "rent";
  if (/compra|buy/.test(t)) return "buy";
  return "other";
}

// Agrupa variantes de JustWatch ("Netflix Standard with Ads", "Movistar Plus+ Ficción Total"...) bajo una marca.
const BRANDS = [
  [/amazon channel$/i, null],
  [/^netflix/i, "Netflix"],
  [/^movistar/i, "Movistar Plus+"],
  [/^(amazon )?prime video/i, "Prime Video"],
  [/^amazon video$/i, "Amazon Video"],
  [/^(hbo )?max\b/i, "HBO Max"],
  [/^disney/i, "Disney+"],
  [/^apple tv( ?\+| plus)/i, "Apple TV+"],
  [/^apple tv( store)?$/i, "Apple TV (tienda)"],
  [/^skyshowtime/i, "SkyShowtime"],
  [/^filmin/i, "Filmin"],
  [/^rakuten/i, "Rakuten TV"],
  [/^mubi/i, "MUBI"],
  [/^atres ?player/i, "Atresplayer"],
  [/^rtve/i, "RTVE Play"],
  [/^google play/i, "Google Play"],
  [/^pluto/i, "Pluto TV"],
];

// Plataformas con logo propio (icons/platforms/<slug>.jpg) y color en app.css (.brand-<slug>).
const BRAND_SLUGS = {
  Netflix: "netflix",
  "Movistar Plus+": "movistar",
  "Prime Video": "prime-video",
  "HBO Max": "hbo-max",
  Filmin: "filmin",
};

export const brandSlug = (brand) => BRAND_SLUGS[brand] ?? null;

export function brandOf(name) {
  const n = (name ?? "").trim();
  for (const [re, brand] of BRANDS) if (re.test(n)) return brand ?? n;
  return n;
}
