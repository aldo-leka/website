import type { CardShader } from "@/components/card-effect/shader";
import { crossStitch } from "./cross-stitch";
import { embers } from "./embers";
import { engraving } from "./engraving";
import { flipTiles } from "./flip-tiles";
import { flutedGlass } from "./fluted-glass";
import { hologram } from "./hologram";
import { inkBleed } from "./ink-bleed";
import { loosePrint } from "./loose-print";
import { marbledPaper } from "./marbled-paper";
import { oldFilm } from "./old-film";
import { oneBit } from "./one-bit";
import { paperCut } from "./paper-cut";
import { stainedGlass } from "./stained-glass";
import { stillWater } from "./still-water";
import { television } from "./television";

/** In the order of the page: Aldo answers with a number, so never change it while he is choosing. */
export const versions: { name: string; note: string; shader: CardShader }[] = [
  { name: "Ink bleed", note: "The cover soaks into wet paper and runs out along its fibres.", shader: inkBleed },
  { name: "Colour print", note: "Dots of four inks that never lie quite on top of each other.", shader: loosePrint },
  { name: "Cross-stitch", note: "The cover, the record and the border are sewn, cross by cross.", shader: crossStitch },
  { name: "Old film", note: "A film reel turns, and the next song is the next frame.", shader: oldFilm },
  { name: "Stained glass", note: "Panes in lead that throw coloured light on the card.", shader: stainedGlass },
  { name: "Banknote", note: "Engraved lines that swell where the cover is dark.", shader: engraving },
  { name: "Water", note: "The needle touches water, and rings run over the cover.", shader: stillWater },
  { name: "Paper cut", note: "Six sheets of coloured paper with a lamp going round.", shader: paperCut },
  { name: "Television", note: "An old screen that lights up the card around it.", shader: television },
  { name: "Marbled paper", note: "Floating paint, drawn with a comb, as in old books.", shader: marbledPaper },
  { name: "Embers", note: "Burnt edges that still glow, and the song is a fuse.", shader: embers },
  { name: "Ribbed glass", note: "The cover stands behind glass ribs that turn one by one.", shader: flutedGlass },
  { name: "Hologram", note: "Shiny foil whose colours run when you scroll.", shader: hologram },
  { name: "First computer", note: "Two colours and square pixels, nothing else.", shader: oneBit },
  { name: "Departure board", note: "Small flaps that rattle over to the next song.", shader: flipTiles },
];
