import { brandOf } from "./platforms.js";

export const normalize = (s) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function availablePlatforms(film, offers) {
  return (film?.platforms ?? []).filter((p) => offers.includes(p.offer));
}

function matchesQuery(item, film, query) {
  if (!query) return true;
  return normalize([item.title, film?.title, film?.originalTitle, ...item.directors].join(" ")).includes(query);
}

function matchesPlatforms(film, { brands, offers, onlyAvailable }) {
  const platforms = availablePlatforms(film, offers);
  if (brands.length) return platforms.some((p) => brands.includes(brandOf(p.name)));
  return !onlyAvailable || platforms.length > 0;
}

// Varios géneros marcados suman (basta con tener uno); plataformas y géneros se combinan entre sí.
function matchesGenres(film, genres) {
  return !genres.length || (film?.genres ?? []).some((g) => genres.includes(g));
}

export function typeOf(item, film) {
  if ((film?.genres ?? []).includes("Documental")) return "Documental";
  return item.kind === "series" || film?.kind === "series" ? "Serie de TV" : "Película";
}

function matchesTypes(item, film, types) {
  return !types?.length || types.includes(typeOf(item, film));
}

// `skip` quita una faceta para contar sus chips con el resto de filtros aplicados.
export function filterItems(items, films, filters, { skip } = {}) {
  const query = normalize(filters.query?.trim());
  return items.filter((item) => {
    const film = films[item.id];
    return (
      matchesQuery(item, film, query) &&
      (skip === "platforms" || matchesPlatforms(film, filters)) &&
      (skip === "types" || matchesTypes(item, film, filters.types)) &&
      (skip === "genres" || matchesGenres(film, filters.genres))
    );
  });
}

const byCount = (map) => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));

export function facetCounts(items, films, filters) {
  const brands = new Map(filters.brands.map((b) => [b, 0]));
  for (const item of filterItems(items, films, filters, { skip: "platforms" })) {
    for (const brand of new Set(availablePlatforms(films[item.id], filters.offers).map((p) => brandOf(p.name)))) {
      brands.set(brand, (brands.get(brand) ?? 0) + 1);
    }
  }
  const genres = new Map(filters.genres.map((g) => [g, 0]));
  for (const item of filterItems(items, films, filters, { skip: "genres" })) {
    for (const genre of films[item.id]?.genres ?? []) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  }
  const types = new Map((filters.types ?? []).map((t) => [t, 0]));
  for (const item of filterItems(items, films, filters, { skip: "types" })) {
    const type = typeOf(item, films[item.id]);
    types.set(type, (types.get(type) ?? 0) + 1);
  }
  return { brands: byCount(brands), genres: byCount(genres), types: byCount(types) };
}
