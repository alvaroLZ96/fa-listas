import { availablePlatforms, facetCounts, filterItems } from "./lib/filters.js";
import { fetchSnapshot, GistError } from "./lib/gist.js";
import { brandOf, brandSlug, DEFAULT_OFFERS, OFFERS } from "./lib/platforms.js";
import { SORTS, sortItems, totalDuration } from "./lib/sort.js";

const FA_ORIGIN = "https://www.filmaffinity.com";
const OFFER_ORDER = ["flatrate", "free", "ads", "rent", "buy"];
const DEFAULT_SETTINGS = {
  gistId: "",
  listId: null,
  brands: [],
  offers: DEFAULT_OFFERS,
  onlyAvailable: false,
  genres: [],
  types: [],
  sort: "list",
};

const state = {
  settings: { ...DEFAULT_SETTINGS },
  snapshot: null,
  refreshing: false,
};

const $ = (id) => document.getElementById(id);
const filmUrl = (id) => `${FA_ORIGIN}/es/film${id}.html`;
const formatRating = (n) => n.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const formatVotes = (n) => n.toLocaleString("es-ES", { useGrouping: "always" });
const formatHours = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "checked" || key === "value") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

function timeAgo(ms) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} días`;
}

// localStorage puede fallar o faltar (navegación privada): la app debe funcionar igual con lo que haya en memoria.
function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function saveSettings(patch) {
  Object.assign(state.settings, patch);
  save("settings", state.settings);
}

function showError(error) {
  $("error-text").textContent = error instanceof GistError ? error.message : `Error inesperado: ${error?.message ?? error}`;
  $("error").hidden = false;
}

function currentList() {
  return state.snapshot?.lists.find((l) => l.id === state.settings.listId) ?? state.snapshot?.lists[0] ?? null;
}

async function refresh() {
  const gistId = state.settings.gistId.trim();
  if (!gistId) {
    $("settings").hidden = false;
    return;
  }
  state.refreshing = true;
  renderSession();
  try {
    const snapshot = await fetchSnapshot(gistId);
    if (!Array.isArray(snapshot?.lists)) throw new GistError("format", "El gist no tiene el formato que genera la extensión.");
    state.snapshot = snapshot;
    save("snapshot", snapshot);
    $("error").hidden = true;
  } catch (error) {
    showError(navigator.onLine === false ? new GistError("offline", "Sin conexión: mostrando los últimos datos guardados.") : error);
  } finally {
    state.refreshing = false;
    renderAll();
  }
}

// ---- Render ----------------------------------------------------------------

function renderAll() {
  renderSession();
  renderListSelect();
  renderListView();
}

function renderSession() {
  const el = $("session");
  if (state.refreshing) {
    el.replaceChildren(h("span", { class: "dot" }), "Actualizando…");
    return;
  }
  if (!state.snapshot) {
    el.replaceChildren(h("span", { class: "dot off" }), "Sin datos todavía");
    return;
  }
  el.replaceChildren(h("span", { class: "dot ok" }), `Datos ${timeAgo(state.snapshot.exportedAt)}`);
}

function renderListSelect() {
  const select = $("list-select");
  const lists = state.snapshot?.lists ?? [];
  if (!lists.length) {
    select.replaceChildren(h("option", { value: "" }, "Configura el gist en ⚙"));
    select.disabled = true;
    return;
  }
  select.disabled = false;
  const current = currentList();
  select.replaceChildren(...lists.map((l) => h("option", { value: l.id, selected: l.id === current?.id }, `${l.name} (${l.items.length})`)));
}

function currentFilters() {
  const { brands, offers, onlyAvailable, genres, types } = state.settings;
  return { query: $("q").value, brands, offers, onlyAvailable, genres, types };
}

function renderChips(containerId, entries, selected, settingKey, logo = () => null) {
  $(containerId).replaceChildren(
    ...(entries.length
      ? entries.map(([value, count]) =>
          h(
            "button",
            { class: "chip", "aria-pressed": String(selected.includes(value)), onclick: () => toggleSetting(settingKey, value) },
            logo(value),
            value,
            h("span", { class: "count" }, String(count)),
          ),
        )
      : [h("span", { class: "meta" }, "—")]),
    ...(selected.length ? [h("button", { class: "link", onclick: () => saveAndRender({ [settingKey]: [] }) }, "Quitar filtro")] : []),
  );
}

function renderListView() {
  const list = currentList();
  const films = state.snapshot?.films ?? {};
  $("list-meta").textContent = list ? `${list.items.length} títulos · lista sincronizada en el PC ${timeAgo(list.syncedAt)}` : "";

  $("offer-chips").replaceChildren(
    ...OFFER_ORDER.map((offer) =>
      h(
        "button",
        { class: `chip offer-${offer}`, "aria-pressed": String(state.settings.offers.includes(offer)), onclick: () => toggleSetting("offers", offer) },
        OFFERS[offer],
      ),
    ),
  );

  const filters = currentFilters();
  const allItems = list?.items ?? [];
  const facets = facetCounts(allItems, films, filters);
  renderChips("type-chips", facets.types, filters.types, "types");
  renderChips("platform-chips", facets.brands, filters.brands, "brands", brandLogo);
  renderChips("genre-chips", facets.genres, filters.genres, "genres");
  $("chk-only-available").checked = state.settings.onlyAvailable;

  $("sort").replaceChildren(...Object.entries(SORTS).map(([value, label]) => h("option", { value, selected: value === state.settings.sort }, label)));

  const items = sortItems(filterItems(allItems, films, filters), films, state.settings.sort);
  $("results-count").textContent = list ? `Mostrando ${items.length} de ${list.items.length}` : "";
  $("results").replaceChildren(...items.map((item) => renderFilmCard(item, films)));
  $("empty").hidden = !list || items.length > 0;
  $("empty").textContent = "Ninguna película de la lista cumple los filtros.";
}

function brandLogo(brand) {
  const slug = brandSlug(brand);
  return slug ? h("img", { class: "brand-logo", src: `icons/platforms/${slug}.jpg`, alt: "" }) : null;
}

function renderFilmCard(item, films) {
  const film = films[item.id];
  const poster = item.poster ?? film?.poster;
  const directors = item.directors.length ? item.directors : film?.directors ?? [];
  const avgRating = item.avgRating ?? film?.avgRating;
  const votes = item.votes ?? film?.votes;
  const isSeries = item.kind === "series" || film?.kind === "series";
  const total = isSeries ? totalDuration(item, film) : null;
  const missingTotal = state.settings.sort.startsWith("total") && totalDuration(item, film) == null;
  const byBrand = new Map();
  for (const p of availablePlatforms(film, state.settings.offers)) {
    const brand = brandOf(p.name);
    const best = byBrand.get(brand);
    if (!best || OFFER_ORDER.indexOf(p.offer) < OFFER_ORDER.indexOf(best.offer)) byBrand.set(brand, p);
  }
  const otherOffers = [...new Set((film?.platforms ?? []).map((p) => OFFERS[p.offer].toLowerCase()))];

  let platforms;
  if (!film) platforms = h("p", { class: "muted" }, "Plataformas sin consultar");
  else if (byBrand.size) {
    platforms = h(
      "div",
      { class: "badges" },
      [...byBrand.entries()].map(([brand, p]) => {
        const slug = brandSlug(brand);
        return h("span", { class: slug ? `badge brand brand-${slug}` : `badge offer-${p.offer}`, title: `${p.name} · ${OFFERS[p.offer]}` }, brandLogo(brand), brand);
      }),
    );
  } else platforms = h("p", { class: "muted" }, otherOffers.length ? `Solo en ${otherOffers.join(" o ")}` : "No está en ninguna plataforma");

  return h(
    "li",
    { class: `film${missingTotal ? " missing-sort-data" : ""}` },
    h(
      "a",
      { class: "poster", href: filmUrl(item.id), target: "_blank", rel: "noopener", tabindex: "-1" },
      poster ? h("img", { src: poster, alt: "", loading: "lazy" }) : h("span", {}, (film?.title || item.title).slice(0, 1)),
    ),
    h(
      "div",
      { class: "film-body" },
      h("h3", {}, h("a", { href: filmUrl(item.id), target: "_blank", rel: "noopener" }, film?.title || item.title)),
      h(
        "p",
        { class: "film-sub" },
        [
          item.year ?? film?.year,
          directors.join(", "),
          film?.duration != null && `${film.duration} min${isSeries ? "/cap." : ""}`,
          film?.seasons != null && `${film.seasons} ${film.seasons === 1 ? "temporada" : "temporadas"}`,
          film?.episodes != null && `${film.episodes} cap.`,
          total != null && `${formatHours(total)} en total`,
        ]
          .filter(Boolean)
          .join(" · "),
        missingTotal ? h("span", { class: "missing-note" }, " · sin duración total") : null,
      ),
      film?.genres?.length ? h("p", { class: "film-genres" }, film.genres.join(" · ")) : null,
      platforms,
    ),
    h(
      "div",
      { class: "film-score", title: "Nota media y votos en FilmAffinity" },
      h("span", { class: "score" }, avgRating != null ? formatRating(avgRating) : "—"),
      h("span", { class: "votes" }, votes != null ? `${formatVotes(votes)} ${votes === 1 ? "voto" : "votos"}` : "sin votos"),
    ),
  );
}

function toggleSetting(key, value) {
  const current = state.settings[key];
  saveSettings({ [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] });
  renderListView();
}

function saveAndRender(patch) {
  saveSettings(patch);
  renderListView();
}

// ---- Arranque --------------------------------------------------------------

function bindEvents() {
  $("btn-settings").addEventListener("click", () => ($("settings").hidden = !$("settings").hidden));
  $("btn-save-settings").addEventListener("click", async () => {
    saveSettings({ gistId: $("gist-id").value.trim() });
    $("settings").hidden = true;
    await refresh();
  });
  $("btn-refresh").addEventListener("click", refresh);
  $("list-select").addEventListener("change", (e) => {
    saveSettings({ listId: e.target.value });
    renderListView();
  });
  $("q").addEventListener("input", renderListView);
  $("chk-only-available").addEventListener("change", (e) => saveAndRender({ onlyAvailable: e.target.checked }));
  $("sort").addEventListener("change", (e) => saveAndRender({ sort: e.target.value }));
  $("btn-dismiss").addEventListener("click", () => ($("error").hidden = true));
}

async function init() {
  state.settings = { ...DEFAULT_SETTINGS, ...load("settings", {}) };
  state.snapshot = load("snapshot", null);
  $("gist-id").value = state.settings.gistId;
  bindEvents();
  renderAll();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  await refresh();
}

init();
