const TMDB = "https://api.themoviedb.org/3";
const TIMEOUT_MS = 3000;   // each TMDB call gives up after this

// fetch that gives up after TIMEOUT_MS, so one slow call cannot stall the answer
function tmdbFetch(url) {
    return fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
}

// Searches one kind ("movie" or "tv") and returns the id of the best match, or null
async function findId(kind, name, year, key) {
    let url = `${TMDB}/search/${kind}?api_key=${key}&query=${encodeURIComponent(name)}`;
    if (year) {
        // movies use "year", series use "first_air_date_year"
        const param = kind === "movie" ? "year" : "first_air_date_year";
        url += `&${param}=${encodeURIComponent(year)}`;
    }
    const response = await tmdbFetch(url);
    if (!response.ok) throw new Error("TMDB error");   // caught below, becomes a 502
    const data = await response.json();
    return data.results.length > 0 ? data.results[0].id : null;   // the first result is the best match
}

// Years to try, in rounds. The searches of one round run at the same time.
// Letterboxd and TMDB do not always agree (festival year vs release year).
function roundsToTry(year) {
    const n = Number(year);
    if (!year || !Number.isInteger(n)) return [[year]];   // no year, or a strange one: a single try
    return [[n], [n - 1, n + 1]];   // the exact year first, the neighbours only if it fails
}

// Returns { kind, id } or null
async function findMatch(name, year, key) {
    for (const years of roundsToTry(year)) {
        // every year x kind of this round, in priority order: movie before series, earlier year first
        const tries = years.flatMap(y => ["movie", "tv"].map(kind => ({ kind, y })));
        const ids = await Promise.all(tries.map(t => findId(t.kind, name, t.y, key)));
        const hit = ids.findIndex(id => id !== null);   // the first one with a result wins
        if (hit !== -1) return { kind: tries[hit].kind, id: ids[hit] };
    }
    return null;
}

module.exports = async (req, res) => {
    // Vercel runs this function every time someone opens the address
    const { name, year } = req.query;   // the values after the "?" in the link
    const key = process.env.TMDB_KEY;   // the secret key, stored in Vercel

    if (typeof name !== "string" || !name || name.length > 200) {return res.status(400).json({ error: "Missing or invalid name" });}
    if (!key){return res.status(500).json({ error: "Server is not configured"});}

    try {
        const match = await findMatch(name, year, key);
        if (match === null) {return res.status(404).json({ error: "Not found"});}   // the app relies on this exact text
        const { kind, id } = match;

        const response = await tmdbFetch(`${TMDB}/${kind}/${id}?api_key=${key}&language=en-US&append_to_response=external_ids`);
        if (!response.ok) throw new Error("TMDB error");
        const details = await response.json();

        const result = {
            genres: (details.genres || []).map(g => g.name),   // a simple list of names, like ["Comedy", "Romance"]
            // series only have the length of one episode, so it is left out
            runtime: kind === "movie" ? details.runtime : null,
            overview: details.overview,   // the synopsis
            // some titles have no IMDb id, so fall back to null
            imdb_id: details.external_ids?.imdb_id || null,
            // some titles have no poster, so fall back to null
            poster_path: details.poster_path || null,
        };
        res.setHeader("Cache-Control", "s-maxage=86400");   // Vercel keeps this answer for 1 day
        res.status(200).json(result);
    } catch (error) {
        res.status(502).json({ error: "TMDB request failed" });
    }
};