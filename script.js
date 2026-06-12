const POKEAPI_BASE = "https://pokeapi.co/api/v2";

const POKEMON_IDS = [
  1,   // BULBASAUR
  4,   // CHARMANDER
  7,   // SQUIRTLE
  25,  // PIKACHU
  39,  // JIGGLYPUFF
  94,  // GENGAR
  133, // EEVEE
  143, // SNORLAX
  150, // MEWTWO
  448, // LUCARIO
];

const TYPE_ES = {
  normal: "Normal",
  fire: "Fuego",
  water: "Agua",
  grass: "Planta",
  electric: "Eléctrico",
  ice: "Hielo",
  fighting: "Luchador",
  poison: "Veneno",
  ground: "Tierra",
  flying: "Volador",
  psychic: "Psíquico",
  bug: "Bicho",
  rock: "Roca",
  ghost: "Fantasma",
  dragon: "Dragón",
  dark: "Siniestro",
  steel: "Acero",
  fairy: "Hada",
};

let allPokemon = [];

function typeToClass(slug) {
  return "type-" + slug;
}

function formatName(name) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanFlavorText(text) {
  return text.replace(/\f/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();
}

function getFlavorText(species) {
  const entries = species.flavor_text_entries;
  const spanish = entries.filter((entry) => entry.language.name === "es");
  const english = entries.filter((entry) => entry.language.name === "en");
  const entry = spanish.at(-1) ?? english.at(-1);

  return entry
    ? cleanFlavorText(entry.flavor_text)
    : "Sin descripción disponible.";
}

function getPokemonImage(data) {
  return (
    data.sprites.other?.["official-artwork"]?.front_default ??
    data.sprites.other?.home?.front_default ??
    data.sprites.front_default
  );
}

function parsePokemon(pokemonData, speciesData) {
  const types = pokemonData.types
    .sort((a, b) => a.slot - b.slot)
    .map(({ type }) => ({
      slug: type.name,
      label: TYPE_ES[type.name] ?? formatName(type.name),
    }));

  return {
    id: pokemonData.id,
    name: formatName(pokemonData.name),
    types,
    primaryType: types[0].slug,
    image: getPokemonImage(pokemonData),
    description: getFlavorText(speciesData),
    height: pokemonData.height / 10,
    weight: pokemonData.weight / 10,
  };
}

async function fetchPokemon(id) {
  const [pokemonRes, speciesRes] = await Promise.all([
    fetch(`${POKEAPI_BASE}/pokemon/${id}`),
    fetch(`${POKEAPI_BASE}/pokemon-species/${id}`),
  ]);

  if (!pokemonRes.ok || !speciesRes.ok) {
    throw new Error(`No se pudo cargar el Pokémon #${id}`);
  }

  const [pokemonData, speciesData] = await Promise.all([
    pokemonRes.json(),
    speciesRes.json(),
  ]);

  return parsePokemon(pokemonData, speciesData);
}

function filterPokemon(query) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return allPokemon;

  return allPokemon.filter((pokemon) => {
    const haystack = [
      pokemon.name,
      String(pokemon.id),
      String(pokemon.id).padStart(3, "0"),
      ...pokemon.types.map((type) => type.label),
      ...pokemon.types.map((type) => type.slug),
      pokemon.description,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

function renderLoading() {
  const list = document.getElementById("pokemon-list");
  list.innerHTML = `<li class="status-message">Cargando Pokémon desde PokéAPI…</li>`;
  document.getElementById("search-results").textContent = "";
}

function renderError(message) {
  const list = document.getElementById("pokemon-list");
  list.innerHTML = `<li class="status-message status-message--error">${escapeHtml(message)}</li>`;
  document.getElementById("search-results").textContent = "";
}

function renderSearchCount(visibleCount, totalCount, query) {
  const counter = document.getElementById("search-results");

  if (!query.trim()) {
    counter.textContent = `${totalCount} Pokémon en la colección`;
    return;
  }

  counter.textContent =
    visibleCount === 0
      ? "Ningún Pokémon coincide con tu búsqueda"
      : `${visibleCount} de ${totalCount} Pokémon encontrados`;
}

function renderPokemonCard(pokemon, index = 0) {
  const typesHtml = pokemon.types
    .map(
      ({ slug, label }) =>
        `<span class="type-badge ${typeToClass(slug)}">${escapeHtml(label)}</span>`
    )
    .join("");

  return `
    <li class="pokemon-grid__item" style="animation-delay: ${index * 0.07}s">
      <article class="pokemon-card pokemon-card--${pokemon.primaryType}">
        <header class="pokemon-card__header">
          <span class="pokemon-card__number">#${String(pokemon.id).padStart(3, "0")}</span>
          <h2 class="pokemon-card__name">${escapeHtml(pokemon.name)}</h2>
        </header>

        <div class="pokemon-card__art">
          <span class="pokemon-card__glow" aria-hidden="true"></span>
          ${
            pokemon.image
              ? `<img class="pokemon-card__image" src="${pokemon.image}" alt="${escapeHtml(pokemon.name)}" loading="lazy">`
              : `<div class="pokemon-card__image-placeholder">Sin imagen</div>`
          }
        </div>

        <div class="pokemon-card__meta">
          <div class="pokemon-card__types">${typesHtml}</div>
          <dl class="pokemon-card__stats">
            <div>
              <dt>Altura</dt>
              <dd>${pokemon.height} m</dd>
            </div>
            <div>
              <dt>Peso</dt>
              <dd>${pokemon.weight} kg</dd>
            </div>
          </dl>
        </div>

        <p class="pokemon-card__description">${escapeHtml(pokemon.description)}</p>
      </article>
    </li>`;
}

function renderPokemonList(pokemon, query = "") {
  const list = document.getElementById("pokemon-list");

  if (pokemon.length === 0) {
    list.innerHTML = `<li class="status-message">No hay resultados para “${escapeHtml(query.trim())}”.</li>`;
  } else {
    list.innerHTML = pokemon.map((item, index) => renderPokemonCard(item, index)).join("");
  }

  renderSearchCount(pokemon.length, allPokemon.length, query);
}

function handleSearch(event) {
  const query = event.target.value;
  renderPokemonList(filterPokemon(query), query);
}

async function loadPokemon() {
  renderLoading();

  try {
    allPokemon = await Promise.all(POKEMON_IDS.map(fetchPokemon));
    renderPokemonList(allPokemon);
  } catch (error) {
    renderError(
      error.message || "Error al conectar con PokéAPI. Inténtalo de nuevo más tarde."
    );
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("search").addEventListener("input", handleSearch);
  loadPokemon();
});
