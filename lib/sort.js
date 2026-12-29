export const SORTS = {
  list: "Orden de la lista",
  "year-desc": "Año: más recientes",
  "year-asc": "Año: más antiguas",
  "rating-desc": "Nota media: más alta",
  "rating-asc": "Nota media: más baja",
  "duration-desc": "Duración: más largas",
  "duration-asc": "Duración: más cortas",
  "total-desc": "Duración total: más largas",
  "total-asc": "Duración total: más cortas",
};

const isSeries = (item, film) => item.kind === "series" || film?.kind === "series";

// Duración total: la de la película, o minutos por capítulo × capítulos en las series.
export function totalDuration(item, film) {
  if (film?.duration == null) return null;
  if (!isSeries(item, film)) return film.duration;
  return film.episodes == null ? null : film.duration * film.episodes;
}

const FIELDS = {
  year: (item, film) => item.year ?? film?.year ?? null,
  rating: (item, film) => item.avgRating ?? film?.avgRating ?? null,
  duration: (item, film) => film?.duration ?? null,
  total: totalDuration,
};

// Sin el dato van al final (arriba en duración total); los empates conservan el orden de la lista (sort es estable).
const NULLS_FIRST = new Set(["total"]);

export function sortItems(items, films, mode) {
  const [field, direction] = (mode ?? "").split("-");
  const valueOf = FIELDS[field];
  if (!valueOf) return items;
  const sign = direction === "asc" ? 1 : -1;
  const nullSign = NULLS_FIRST.has(field) ? -1 : 1;
  return [...items].sort((a, b) => {
    const va = valueOf(a, films[a.id]);
    const vb = valueOf(b, films[b.id]);
    if (va == null || vb == null) return ((va == null) - (vb == null)) * nullSign;
    return (va - vb) * sign;
  });
}
