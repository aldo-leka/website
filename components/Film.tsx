/**
 * The first thing in every card: it makes the card one of the site (docs/look.md). In the living page the light finds the card by
 * it; everywhere else it is a sheet of hologram film (app/film.css).
 */
export function Film() {
  return (
    <i className="film" aria-hidden="true">
      <b />
      <b />
    </i>
  );
}
