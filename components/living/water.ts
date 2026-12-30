/** Calm water that repeats: its slope in two directions, how it gathers the light, and its height. */
const SIZE = 128;
let known: Uint8Array | null = null;

/** Puts it in the texture that is bound now. */
export function calmWater(gl: WebGL2RenderingContext) {
  known ??= make(SIZE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, known);
}

function make(size: number) {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const swell = Array.from({ length: 26 }, () => {
    const x = Math.round((random() - 0.5) * 9);
    const y = Math.round((random() - 0.5) * 9);
    const far = Math.hypot(x, y);
    return { x, y, at: random() * Math.PI * 2, strong: far ? 1 / far ** 1.25 : 0 };
  });
  const field = new Float32Array(size * size * 4);
  const most = [0, 0, 0, 0];
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      for (const { x, y, at, strong } of swell) {
        const turn = (2 * Math.PI * (x * i + y * j)) / size + at;
        const s = Math.sin(turn) * strong;
        field[k] += x * s;
        field[k + 1] += y * s;
        field[k + 2] += (x * x + y * y) * Math.cos(turn) * strong;
        field[k + 3] += Math.cos(turn) * strong;
      }
      for (let n = 0; n < 4; n++) most[n] = Math.max(most[n], Math.abs(field[k + n]));
    }
  }
  return Uint8Array.from(field, (value, k) => Math.round(127.5 + (127 * value) / most[k % 4]));
}
