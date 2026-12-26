// Puts the two pictures of a see-through film together: the colours, and how solid each point is. One graphics context does it
// for all films of a page, because a browser only gives out a few.

const CORNERS = `attribute vec2 at;varying vec2 v;
void main(){v=vec2(at.x,1.-at.y);gl_Position=vec4(at*2.-1.,0.,1.);}`;
const MIX = `precision mediump float;varying vec2 v;uniform sampler2D colour,solid;
void main(){float a=texture2D(solid,v).r;gl_FragColor=vec4(texture2D(colour,v).rgb*a,a);}`;

let shared = null;

export class Mixer {
  /** The one of this page. Fails if there is no graphics context. */
  static get() {
    shared ??= new Mixer();
    return shared;
  }

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl', { antialias: false, depth: false });
    if (!gl) throw Error('There is no WebGL here.');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => {
      if (shared === this) shared = null; // the next film gets a new one
    });
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, CORNERS],
      [gl.FRAGMENT_SHADER, MIX],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    ['colour', 'solid'].forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      }
      for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
        gl.texParameteri(gl.TEXTURE_2D, size, gl.NEAREST);
      }
      gl.uniform1i(gl.getUniformLocation(program, name), i);
    });
  }

  /**
   * Paints one picture over all of a canvas of its size.
   * @param {CanvasRenderingContext2D} to
   * @param {VideoFrame} colour
   * @param {VideoFrame} solid in greys: white is solid
   */
  paint(to, colour, solid) {
    const { gl, canvas } = this;
    const { width: w, height: h } = to.canvas;
    if (canvas.width < w || canvas.height < h) {
      canvas.width = Math.max(canvas.width, w);
      canvas.height = Math.max(canvas.height, h);
    }
    gl.viewport(0, canvas.height - h, w, h); // it counts from below
    [colour, solid].forEach((picture, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (gl.isContextLost()) throw Error('The graphics context is gone.');
    to.globalCompositeOperation = 'copy'; // see-through points too
    to.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
  }
}
