/** See-through hologram film, the first thing in every card (docs/film.md). Its look is in film.css, its switch in lib/looks.ts. */
export function Film() {
  return (
    <i className="film" aria-hidden="true">
      <b />
      <b />
    </i>
  );
}
