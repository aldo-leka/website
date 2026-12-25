// Exercise the built Next.js handlers against a sample folder, without opening a TCP port.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { GET } = (await require("../.next/server/app/api/listening/route.js")).routeModule.userland;
const { GET: COVER } = (await require("../.next/server/app/api/listening/cover/[file]/route.js")).routeModule.userland;

const root = await mkdtemp(path.join(tmpdir(), "listening-"));
const dir = path.join(root, "listening");
await mkdir(dir);
process.env.LISTENING_DIR = dir;
test.after(() => rm(root, { recursive: true, force: true }));

const ID = "CZTe-Gq7F3E";
const OLD = "AAAAAAAAAAA";
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const write = async (over = {}, song = {}) => {
  const now = Math.floor(Date.now() / 1000);
  await writeFile(path.join(dir, "now.json"), JSON.stringify({
    v: 1, updatedAt: now, firstSeenAt: now - 10, startedAt: now - 30,
    song: { videoId: ID, title: "Wow", artists: ["INNA"], album: "Secret album", durationSec: 190, cover: `${ID}.jpg`, embeddable: true, ...song },
    ...over,
  }));
  return now;
};
const ask = async (lang = "en") => GET(new Request(`http://localhost/api/listening?lang=${lang}`));
const cover = (file) => COVER(new Request("http://localhost/x"), { params: Promise.resolve({ file }) });

test("no file, a broken file and an empty song: no card", async () => {
  const response = await ask();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await response.json(), { card: null });
  assert.equal((await cover(`${ID}.jpg`)).status, 404);
  await writeFile(path.join(dir, "now.json"), "{\"v\":1,");
  assert.deepEqual(await (await ask()).json(), { card: null });
  await write({ song: null });
  assert.deepEqual(await (await ask()).json(), { card: null });
});

test("the state, never the raw file", async () => {
  await writeFile(path.join(dir, `${ID}.jpg`), jpeg);
  await write();
  const { card } = await (await ask()).json();
  assert.ok(card.nowForSec > 170 && card.nowForSec <= 180);
  assert.ok(card.atSec >= 30 && card.atSec <= 32);
  delete card.nowForSec;
  delete card.atSec;
  assert.deepEqual(card, {
    status: "now", videoId: ID, title: "Wow", artists: "INNA",
    coverUrl: `/api/listening/cover/${ID}.jpg`, embeddable: true, ago: null, joinUntilSec: 175,
  });
  const now = Math.floor(Date.now() / 1000);
  await write({ firstSeenAt: now - 190 - 20 * 60 - 5 });
  assert.equal((await (await ask("de")).json()).card.ago, "vor 20 Min.");
  assert.equal((await (await ask("../x")).json()).card.ago, "20 min ago");
});

test("only the cover of the song on the card", async () => {
  await write();
  await writeFile(path.join(dir, `${OLD}.jpg`), jpeg);
  const response = await cover(`${ID}.jpg`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/jpeg");
  assert.match(response.headers.get("cache-control"), /^private/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), jpeg);
  for (const file of [`${OLD}.jpg`, ID, `${ID}.png`, "now.json", "../now.json", `../listening/${ID}.jpg`, `${ID}.jpg\0`, "..", ""]) {
    assert.equal((await cover(file)).status, 404, JSON.stringify(file));
  }
  await write({ firstSeenAt: 1000 });
  assert.equal((await cover(`${ID}.jpg`)).status, 404, "a song too old for a card");
});

test("a cover that is missing or links out of the folder is not offered or served", async () => {
  await write({}, { videoId: "BBBBBBBBBBB", cover: "BBBBBBBBBBB.jpg" });
  assert.equal((await (await ask()).json()).card.coverUrl, null);
  await writeFile(path.join(root, "secret.jpg"), "secret");
  await symlink(path.join(root, "secret.jpg"), path.join(dir, "BBBBBBBBBBB.jpg"));
  assert.equal((await (await ask()).json()).card.coverUrl, null);
  assert.equal((await cover("BBBBBBBBBBB.jpg")).status, 404);
});
