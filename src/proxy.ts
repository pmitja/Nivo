// Stran je izklopljena: vsaka zahteva dobi 410 Gone.
// Brez `config.matcher`, da zajame tudi API, /_next in datoteke iz /public.
// Za ponovni vklop izbriši to datoteko.
export function proxy() {
  return new Response("410 Gone", {
    status: 410,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
