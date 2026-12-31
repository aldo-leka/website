/** The two small things every canvas of the living page needs from WebGL. */

export function texture(gl: WebGL2RenderingContext, filter: number, wrap: number) {
  const made = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return made;
}

/** A program that is worked out beside the page: nothing waits for it, `ready` says when it can draw. */
export class Program {
  private readonly made: WebGLProgram;
  private readonly shaders: WebGLShader[] = [];
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  private readonly beside: { COMPLETION_STATUS_KHR: number } | null;

  constructor(private readonly gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.beside = gl.getExtension("KHR_parallel_shader_compile");
    this.made = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(this.made, shader);
      this.shaders.push(shader);
    }
    gl.linkProgram(this.made);
  }

  get ready() {
    return !this.beside || this.gl.isContextLost() || !!this.gl.getProgramParameter(this.made, this.beside.COMPLETION_STATUS_KHR);
  }

  /** Throws when this browser cannot draw it. */
  check() {
    const { gl } = this;
    if (gl.isContextLost() || gl.getProgramParameter(this.made, gl.LINK_STATUS)) return;
    throw new Error(this.shaders.map((shader) => gl.getShaderInfoLog(shader)).filter(Boolean).join("\n") || gl.getProgramInfoLog(this.made) || "program");
  }

  use() {
    this.gl.useProgram(this.made);
  }

  readonly at = (name: string) => {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.made, name));
    return this.places.get(name)!;
  };
}
