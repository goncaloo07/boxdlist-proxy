# boxdlist-proxy
 
A small serverless function that looks up film details on TMDB for [BoxdList](https://github.com/goncaloo07/BoxdList).
 
It keeps the TMDB API key on the server, so the key is never shipped inside the desktop app.
 
## How it works
 
BoxdList sends a film name and year. The function searches TMDB for a film and, if there is none, for a TV series. It takes the best match and sends back only the genres, the runtime, the synopsis, the IMDb id and the poster path.
 
Letterboxd and TMDB do not always agree on the year (for example, a festival premiere in one year and the release in the next). If nothing matches the exact year, the function tries the year before and then the year after, always film first and series second.
 
## Endpoint
 
```
GET /api/movie?name=Amelie&year=2001
```
 
| Parameter | Required | Notes |
| --- | --- | --- |
| `name` | yes | Film title, up to 200 characters |
| `year` | no | If the film has no year, leave it out |
 
Example response:
 
```json
{
  "genres": ["Comedy", "Romance"],
  "runtime": 122,
  "overview": "...",
  "imdb_id": "tt0211915",
  "poster_path": "/abc123.jpg"
}
```
 
`runtime` is in minutes. It is `null` for TV series, because TMDB only has the length of one episode. TMDB may also return an empty `overview` or a missing `runtime` for some films. `imdb_id` is the IMDb id of the match. It is `null` when TMDB does not know it. `poster_path` is only the end of the image address, for example `/abc123.jpg`. The app adds the base address and the size, so the proxy never sends or resizes images. It is `null` when TMDB has no poster.
 
For series, the year is matched with the first air date.
 
### Errors
 
| Status | Meaning |
| --- | --- |
| `400` | `name` is missing, empty or longer than 200 characters |
| `404` | TMDB has no film or series that matches, even with the neighbouring years. The body is `{"error": "Not found"}` and BoxdList relies on that exact text |
| `500` | The `TMDB_KEY` variable is not set |
| `502` | TMDB did not answer or answered with an error |
 
Successful answers are cached by Vercel for one day. Errors are never cached.
 
## Deploy on Vercel
 
1. Import this repository in Vercel.
2. In **Settings > Environment Variables**, add `TMDB_KEY` with your TMDB API key (the v3 one).
3. Deploy. If you change the variable later, deploy again so it takes effect.
The key is never stored in this repository.
 
## Disclaimer
 
This product uses the TMDB API but is not endorsed or certified by TMDB.
 
## License
 
[MIT](LICENSE.md)
 