export const JIMMY_LAB_ROUTES = [
  { href: "/", short: "Live /", name: "Original homepage" },
  { href: "/jimmy", short: "Shaders", name: "Shader Radio Lab" },
  { href: "/jimmy1", short: "1", name: "Braun Hi-Fi Desk" },
  { href: "/jimmy2", short: "2", name: "Editorial Magazine" },
  { href: "/jimmy3", short: "3", name: "Studio Corkboard" },
  { href: "/jimmy4", short: "4", name: "Dusk Listening Bar" },
  { href: "/jimmy5", short: "5", name: "Living Bento Studio" },
  { href: "/jimmy6", short: "6", name: "Swiss Vinyl Poster" },
] as const;

export const JIMMY_NOINDEX_METADATA = {
  robots: {
    index: false,
    follow: false,
  },
};
