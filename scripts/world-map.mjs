// Builds the dotted world map behind Armrest's download stats (run by hand; nothing calls it at build time).
//   npm pack world-atlas@2 && tar -xzf world-atlas-*.tgz
//   node scripts/world-map.mjs package/countries-110m.json
// Writes public/apps/armrest/world-dots.svg (every land dot, grey) and lib/world-dots.ts (each country's own
// dots, to colour the ones with downloads). Geometry: Natural Earth 1:110m admin-0 countries (public domain),
// via the world-atlas TopoJSON (ISC). Equirectangular projection, one dot every STEP degrees.
import { readFileSync, writeFileSync } from "node:fs";

const STEP = 2.5, NORTH = 82.5, SOUTH = -55, UNIT = 4; // one degree step = UNIT / STEP svg units
const width = (360 / STEP) * UNIT, height = ((NORTH - SOUTH) / STEP + 1) * UNIT;
const topo = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map(arc => {
  let x = 0, y = 0;
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
// Rings that cross the date line (Russia, Fiji) are unwrapped into one continuous longitude range, and a point
// is tested at its longitude and one turn either side.
const ring = ids => {
  const points = ids.flatMap((id, i) => {
    const part = id < 0 ? [...arcs[~id]].reverse() : arcs[id];
    return i ? part.slice(1) : part;
  });
  let shift = 0;
  return points.map(([x, y], i) => {
    if (i) {
      const before = points[i - 1][0];
      if (x - before > 180) shift -= 360;
      else if (before - x > 180) shift += 360;
    }
    return [x + shift, y];
  });
};
const inside = ([x, y], points) => [x, x - 360, x + 360].some(lon => crosses([lon, y], points));
const crosses = ([x, y], points) => {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

// Natural Earth names that Intl's English region names spell differently.
const names = { "United States of America": "US", "Dem. Rep. Congo": "CD", "Congo": "CG", "Central African Rep.": "CF",
  "S. Sudan": "SS", "Eq. Guinea": "GQ", "Côte d'Ivoire": "CI", "W. Sahara": "EH", "Bosnia and Herz.": "BA",
  "Dominican Rep.": "DO", "Solomon Is.": "SB", "Falkland Is.": "FK", "Fr. S. Antarctic Lands": "TF", "N. Cyprus": null,
  "Somaliland": null, "Kosovo": "XK", "Macedonia": "MK", "North Macedonia": "MK", "eSwatini": "SZ", "Swaziland": "SZ",
  "Timor-Leste": "TL", "Myanmar": "MM", "Czechia": "CZ", "Palestine": "PS", "Taiwan": "TW", "Antarctica": null,
  "Bahamas": "BS", "Gambia": "GM", "Vietnam": "VN", "Laos": "LA", "Brunei": "BN", "Russia": "RU", "Syria": "SY",
  "Iran": "IR", "South Korea": "KR", "North Korea": "KP", "Moldova": "MD", "Tanzania": "TZ", "Bolivia": "BO",
  "Venezuela": "VE", "Turkey": "TR", "Guinea-Bissau": "GW", "Puerto Rico": "PR", "Greenland": "GL",
  "New Caledonia": "NC", "Vanuatu": "VU", "Fiji": "FJ", "Trinidad and Tobago": "TT", "Uganda": "UG" };
const intl = new Intl.DisplayNames(["en"], { type: "region" });
const retired = new Set(["AN", "BU", "CS", "DD", "DY", "EU", "EZ", "FX", "HV", "NH", "NT", "RH", "SU", "TP", "UK", "UN", "VD", "YD", "YU", "ZR", "AC", "CP", "DG", "EA", "IC", "TA"]);
const byName = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const code = String.fromCharCode(a, b);
  // Old and reserved codes share names with today's (DD Germany, FX France, UK, SU...): leave them out.
  if (retired.has(code) || (code[0] === "Q" && code >= "QM") || (code[0] === "X" && code !== "XK")) continue;
  try { const name = intl.of(code); if (name && name !== code && !byName.has(name)) byName.set(name, code); } catch { /* not a region */ }
}
const countries = [];
for (const g of topo.objects.countries.geometries) {
  const name = g.properties.name;
  const code = name in names ? names[name] : byName.get(name);
  if (code === undefined) { console.error("unmatched:", name); continue; }
  if (!code) continue;
  const polygons = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
  countries.push({ code, polygons: polygons.map(p => p.map(ring)) });
}
const xy = (lon, lat) => [((lon + 180) / STEP) * UNIT + UNIT / 2, ((NORTH - lat) / STEP) * UNIT + UNIT / 2];
const all = [], own = new Map();
for (let lat = NORTH; lat >= SOUTH; lat -= STEP) for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) {
  const country = countries.find(c => c.polygons.some(([outer, ...holes]) =>
    inside([lon, lat], outer) && !holes.some(h => inside([lon, lat], h))));
  if (!country) continue;
  const [x, y] = xy(lon, lat);
  all.push(`M${x} ${y}h0`);
  own.set(country.code, (own.get(country.code) ?? "") + `M${x} ${y}h0`);
}
// Countries too small for the grid get one dot at the middle of their largest outline.
for (const c of countries) if (!own.has(c.code)) {
  const outer = c.polygons.map(p => p[0]).sort((a, b) => b.length - a.length)[0];
  const lon = outer.reduce((s, p) => s + p[0], 0) / outer.length, lat = outer.reduce((s, p) => s + p[1], 0) / outer.length;
  const [x, y] = xy(lon, lat).map(v => Math.round(v * 10) / 10);
  own.set(c.code, `M${x} ${y}h0`);
}
// Small places Natural Earth's 1:110m map leaves out, placed by hand (longitude, latitude).
const extra = { SG: [103.8, 1.35], HK: [114.2, 22.3], MO: [113.5, 22.2], BH: [50.6, 26.1], MT: [14.4, 35.9],
  MU: [57.6, -20.3], MV: [73.5, 4.2], BB: [-59.6, 13.2], LU: [6.1, 49.8], AD: [1.5, 42.5], MC: [7.4, 43.7],
  LI: [9.55, 47.15], SM: [12.45, 43.95], CV: [-23.6, 15.1], KM: [43.3, -11.7], ST: [6.6, 0.3], SC: [55.5, -4.6],
  AG: [-61.8, 17.1], LC: [-61, 13.9], GD: [-61.7, 12.1], VC: [-61.2, 13.2], DM: [-61.4, 15.4], KN: [-62.7, 17.3],
  TO: [-175.2, -21.2], WS: [-172.1, -13.8], KI: [173, 1.4], FM: [158.2, 6.9], PW: [134.5, 7.5], MH: [171.4, 7.1],
  GU: [144.8, 13.4], RE: [55.5, -21.1], GP: [-61.6, 16.2], MQ: [-61, 14.6], AW: [-70, 12.5], CW: [-69, 12.2],
  BM: [-64.8, 32.3], KY: [-81.2, 19.3], JE: [-2.1, 49.2], GG: [-2.6, 49.5], IM: [-4.5, 54.2], FO: [-6.9, 62],
  AX: [19.9, 60.2], GI: [-5.35, 36.14], VA: [12.45, 41.9], BL: [-62.8, 17.9], MF: [-63.1, 18.07], SX: [-63.05, 18.04],
  VG: [-64.6, 18.4], VI: [-64.9, 18.3], TC: [-71.8, 21.8], AI: [-63.1, 18.2], MS: [-62.2, 16.7], PF: [-149.4, -17.7],
  YT: [45.1, -12.8], BQ: [-68.3, 12.2], NR: [166.9, -0.5], TV: [179.2, -8.5], CK: [-159.8, -21.2], NU: [-169.9, -19],
  MP: [145.7, 15.2], AS: [-170.7, -14.3], WF: [-176.2, -13.3], PM: [-56.2, 46.9], SH: [-5.7, -15.9] };
for (const [code, [lon, lat]] of Object.entries(extra)) if (!own.has(code)) {
  const [x, y] = xy(lon, lat).map(v => Math.round(v * 10) / 10);
  own.set(code, `M${x} ${y}h0`);
}
writeFileSync("public/apps/armrest/world-dots.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${all.join("")}" stroke="#ddd6c9" stroke-width="${UNIT * 0.62}" stroke-linecap="round"/></svg>\n`);
const sorted = [...own].sort(([a], [b]) => a.localeCompare(b));
writeFileSync("lib/world-dots.ts", `// Generated by scripts/world-map.mjs from Natural Earth 1:110m countries. Do not edit by hand.
export const worldMap = { width: ${width}, height: ${height}, dot: ${UNIT * 0.62} };
export const countryDots: Record<string, string> = {
${sorted.map(([code, d]) => `  ${code}: "${d}",`).join("\n")}
};
`);
console.log(`${all.length} land dots, ${own.size} countries, ${width}x${height}`);
