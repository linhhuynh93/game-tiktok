// Hậu kỳ WebGL: bloom (vùng sáng toả hào quang), chỉnh màu điện ảnh, vignette, hạt phim nhẹ.
// Nhận canvas 2D của engine làm texture mỗi khung hình. Không có WebGL -> trả null, engine hiện canvas 2D như cũ.

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;
const VS_FBO = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const BRIGHT = `precision mediump float; varying vec2 uv; uniform sampler2D src; uniform float thr; uniform vec2 px;
void main(){
  // lấy mẫu 4 điểm khi thu nhỏ để không nhấp nháy
  vec3 c = (texture2D(src, uv + px * vec2(-1.0,-1.0)).rgb + texture2D(src, uv + px * vec2(1.0,-1.0)).rgb + texture2D(src, uv + px * vec2(-1.0,1.0)).rgb + texture2D(src, uv + px * vec2(1.0,1.0)).rgb) * 0.25;
  float l = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float sat = (l - mn) / max(l, 0.001);
  // vùng trắng nhạt (nền, chữ) ít toả sáng; màu rực (lửa, đèn, đá quý) toả mạnh
  float k = smoothstep(thr, thr + 0.15, l) * (0.06 + 0.94 * sat * sat);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR = `precision mediump float; varying vec2 uv; uniform sampler2D src; uniform vec2 dir;
void main(){
  vec3 c = texture2D(src, uv).rgb * 0.227027;
  c += texture2D(src, uv + dir * 1.3846153).rgb * 0.3162162;
  c += texture2D(src, uv - dir * 1.3846153).rgb * 0.3162162;
  c += texture2D(src, uv + dir * 3.2307692).rgb * 0.0702702;
  c += texture2D(src, uv - dir * 3.2307692).rgb * 0.0702702;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL = `precision mediump float; varying vec2 uv; uniform sampler2D src; uniform sampler2D bloomA; uniform sampler2D bloomB;
uniform float bloom; uniform float t; uniform float vig; uniform float sat; uniform float con;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 d = uv - 0.5;
  // quang sai màu rất nhẹ ở mép khung
  float ca = dot(d, d) * 0.004;
  vec3 c;
  c.r = texture2D(src, uv + d * ca).r;
  c.g = texture2D(src, uv).g;
  c.b = texture2D(src, uv - d * ca).b;
  vec2 fuv = vec2(uv.x, 1.0 - uv.y);
  vec3 b = texture2D(bloomA, fuv).rgb * 0.6 + texture2D(bloomB, fuv).rgb * 0.8;
  c += b * bloom;
  // chỉnh màu: tương phản + bão hoà + tông ấm nhẹ ở vùng sáng
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * con + 0.5;
  c *= vec3(1.02, 1.0, 0.98);
  // vignette
  float v = smoothstep(0.85, 0.25, length(d * vec2(1.0, 0.75)));
  c *= mix(1.0 - vig, 1.0, v);
  // hạt phim
  c += (hash(uv * 900.0 + t) - 0.5) * 0.018;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createPost(src, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  let P;
  try { P = { bright: prog(VS, BRIGHT), blur: prog(VS_FBO, BLUR), final: prog(VS, FINAL) }; } catch (e) { console.warn('post fx off', e); return null; }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const fbo = (w, h) => { const t = tex(w, h); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const srcTex = tex();
  const W4 = Math.round(cv.width / 4); const H4 = Math.round(cv.height / 4);
  const W8 = Math.round(cv.width / 8); const H8 = Math.round(cv.height / 8);
  const a1 = fbo(W4, H4); const a2 = fbo(W4, H4);
  const b1 = fbo(W8, H8); const b2 = fbo(W8, H8);
  const u = (p, n) => gl.getUniformLocation(p, n);
  const set = { bloom: opts.bloom ?? 0.75, thr: opts.threshold ?? 0.8, vig: opts.vignette ?? 0.32, sat: opts.saturation ?? 1.12, con: opts.contrast ?? 1.06 };
  const draw = (target) => { gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, target ? target.w : cv.width, target ? target.h : cv.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const blur = (from, tmp) => {
    gl.useProgram(P.blur); gl.uniform1i(u(P.blur, 'src'), 0); gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform2f(u(P.blur, 'dir'), 1.6 / from.w, 0); draw(tmp);
    gl.bindTexture(gl.TEXTURE_2D, tmp.t); gl.uniform2f(u(P.blur, 'dir'), 0, 1.6 / from.h); draw(from);
  };
  let tt = 0;
  return {
    canvas: cv,
    settings: set,
    render() {
      tt += 0.016;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      // lọc vùng sáng -> 1/4
      gl.useProgram(P.bright); gl.uniform1i(u(P.bright, 'src'), 0); gl.uniform1f(u(P.bright, 'thr'), set.thr); gl.uniform2f(u(P.bright, 'px'), 1 / src.width, 1 / src.height);
      draw(a1);
      blur(a1, a2); blur(a1, a2);
      // 1/8 cho quầng rộng
      gl.useProgram(P.blur); gl.bindTexture(gl.TEXTURE_2D, a1.t); gl.uniform2f(u(P.blur, 'dir'), 0, 0); draw(b1);
      blur(b1, b2); blur(b1, b2);
      // ghép
      gl.useProgram(P.final);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, a1.t);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b1.t);
      gl.uniform1i(u(P.final, 'src'), 0); gl.uniform1i(u(P.final, 'bloomA'), 1); gl.uniform1i(u(P.final, 'bloomB'), 2);
      gl.uniform1f(u(P.final, 'bloom'), set.bloom); gl.uniform1f(u(P.final, 't'), tt % 100);
      gl.uniform1f(u(P.final, 'vig'), set.vig); gl.uniform1f(u(P.final, 'sat'), set.sat); gl.uniform1f(u(P.final, 'con'), set.con);
      draw(null);
    },
  };
}
