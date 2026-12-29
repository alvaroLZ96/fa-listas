const API = "https://api.github.com/gists";

export const GIST_FILENAME = "fa-listas.json";

export class GistError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function headers(token) {
  return {
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function checkAuth(res) {
  if (res.status === 401) throw new GistError("token", "GitHub rechaza el token: revisa que sea válido, no haya caducado y tenga el permiso «gist».");
  if (res.status === 403) throw new GistError("rate", "GitHub está limitando las peticiones. Espera unos minutos y reintenta.");
}

// Crea el gist secreto la primera vez y lo actualiza después; si el gist ya no existe, crea otro y devuelve el nuevo id.
export async function upsertGist({ token, gistId, content, fetchImpl = (...args) => fetch(...args) }) {
  const body = JSON.stringify({
    description: "FA → Letterboxd: datos para el móvil",
    public: false,
    files: { [GIST_FILENAME]: { content } },
  });
  const res = await fetchImpl(gistId ? `${API}/${gistId}` : API, { method: gistId ? "PATCH" : "POST", headers: headers(token), body });
  if (res.status === 404 && gistId) return upsertGist({ token, gistId: null, content, fetchImpl });
  checkAuth(res);
  if (!res.ok) throw new GistError("http", `GitHub respondió ${res.status} al subir los datos.`);
  return (await res.json()).id;
}

export async function fetchSnapshot(gistId, fetchImpl = (...args) => fetch(...args)) {
  const res = await fetchImpl(`${API}/${gistId}`, { headers: { Accept: "application/vnd.github+json" } });
  if (res.status === 404) throw new GistError("missing", "No existe ningún gist con ese id. Cópialo de la pestaña «Móvil» de la extensión.");
  checkAuth(res);
  if (!res.ok) throw new GistError("http", `GitHub respondió ${res.status} al descargar los datos.`);
  const file = (await res.json()).files?.[GIST_FILENAME];
  if (!file) throw new GistError("format", "El gist no contiene el fichero de datos de la extensión.");
  const text = file.truncated ? await (await fetchImpl(file.raw_url)).text() : file.content;
  try {
    return JSON.parse(text);
  } catch {
    throw new GistError("format", "El contenido del gist no es un JSON válido.");
  }
}
