// Watercolor engine: a GPU simulation of water and pigment on textured paper.
// State per pixel: water, stroke coverage, masking fluid (A); pigment in suspension (P, absorbance rgb);
// pigment settled into the paper (D, absorbance rgb). Each sim step moves water between wet
// neighbours, carries pigment with it, pushes pigment toward drier edges (edge darkening, blooms),
// evaporates water and lets pigment settle. Colours mix subtractively by adding absorbance.
(function () {
  const VS = `#version 300 es
  in vec2 p; out vec2 uv;
  void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

  const NOISE = `
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
  float worley(vec2 p){ vec2 i=floor(p), f=fract(p); float d=1.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+vec2(hash(i+o),hash(i+o+7.7))-f; d=min(d,dot(r,r)); }
    return sqrt(d); }`;

  const PAPER_FS = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform vec2 res; uniform float seed;
  ${NOISE}
  void main(){
    vec2 q = uv*vec2(1080.,720.) + seed*37.;
    float bumps = 1. - worley(q/7.);                // cold-press tooth
    float h = .55*bumps + .3*fbm(q/22.) + .15*fbm(q/3.5);
    float fib = fbm(q/7. + fbm(q/40.)*4.);   // fibre direction noise
    o = vec4(h, fib, fbm(q/1.3), 1.);
  }`;

  const BRUSH_FS = `#version 300 es
  precision highp float; in vec2 uv;
  layout(location=0) out vec4 oA; layout(location=1) out vec4 oP; layout(location=2) out vec4 oD;
  uniform sampler2D A, P, D, paper; uniform vec2 res;
  uniform int n; uniform vec4 dabs[32]; uniform vec4 dirs[32];
  uniform int shape; uniform int mode; uniform float water; uniform vec3 pig; uniform float direct; uniform vec4 box; uniform float white;
  #define F(T, o) texelFetch(T, clamp(ivec2(gl_FragCoord.xy) + (o), ivec2(0), ivec2(res) - 1), 0)

  ${NOISE}
  float dab(int k, vec2 x, float h){
    vec4 d = dabs[k]; vec4 dr = dirs[k];
    vec2 v = x - d.xy; float r = max(d.z, .6);
    vec2 t = normalize(dr.xy + 1e-5); vec2 nrm = vec2(-t.y, t.x);
    float al = dot(v, t), ac = dot(v, nrm);
    float a = 0.;
    float streak = vnoise(vec2(ac/r*7. + dr.w*13., al/r*.6 + dr.w));
    float rough = (vnoise(x*.09 + dr.w) - .5)*.22 + (vnoise(x*.35) - .5)*.08;
    v *= 1. + rough;
    if (shape == 0) {            // round
      float q = length(v)/r; a = smoothstep(1., .72, q) * mix(1., .55+.7*streak, .45);
    } else if (shape == 1) {     // flat: wide across the stroke, thin along it
      vec2 e = vec2(abs(al)/(r*.32), abs(ac)/r); float q = max(e.x, e.y);
      a = smoothstep(1., .8, q) * mix(1., .4+.9*streak, .6);
    } else if (shape == 2) {     // mop: big and soft
      float q = length(v)/r; a = smoothstep(1., .25, q);
    } else if (shape == 3) {     // liner
      float q = length(v)/r; a = smoothstep(1., .82, q);
    } else if (shape == 4) {     // dry brush: only the tops of the paper tooth catch paint
      float q = length(v)/r; float base = smoothstep(1., .7, q) * (.35+.9*streak);
      a = base * smoothstep(.62, .78, h + .25*base);
    } else {                     // droplet
      float q = length(v)/r; a = smoothstep(1., .85, q + .15*vnoise(x*.7+dr.w*9.));
    }
    return clamp(a * d.w, 0., 1.);
  }
  void main(){
    vec2 x = gl_FragCoord.xy;
    vec4 a = F(A, ivec2(0)); vec3 p = F(P, ivec2(0)).rgb; vec3 dd = F(D, ivec2(0)).rgb;
    if (x.x < box.x || x.y < box.y || x.x > box.z || x.y > box.w) { oA = a; oP = vec4(p, 1.); oD = vec4(dd, 1.); return; }
    float h = F(paper, ivec2(0)).r;
    float cov = 0.; float ld = 1.;
    for (int k=0;k<32;k++){ if(k>=n) break; float c = dab(k, x, h); if (c > cov) { cov = c; ld = dirs[k].z; } }
    float nc = max(a.g, cov); float delta = nc - a.g;
    float free = delta * (1. - a.b);
    float w = a.r;
    if (mode == 0) {           // paint
      // soaked paper takes up little extra water: wet-in-wet strokes blend instead of flooding
      w += free * water * (.55 + .45*ld) * (1. - .85*smoothstep(.15, .9, w));
      vec3 pg = pig * (.6 + .4*ld);
      // white (gouache-like) partly covers what is already on the paper
      float cover = free * white * .75;
      p *= 1. - cover; dd *= 1. - cover;
      p += free * pg * (1. - direct);
      dd += free * pg * direct;
    } else if (mode == 1) {    // clean water re-wets and loosens settled paint
      w += free * water * (1. - .6*smoothstep(.3, 1.2, w));
      vec3 back = dd * free * .22; dd -= back; p += back;
    } else if (mode == 2) {    // lift with sponge / tissue
      float wet = smoothstep(0., .2, w);
      w *= 1. - free*.9; p *= 1. - free*.85; dd *= 1. - free*mix(.1, .32, wet);
    } else {                   // masking fluid
      a.b = max(a.b, delta);
    }
    oA = vec4(w, nc, a.b, a.a); oP = vec4(p, 1.); oD = vec4(dd, 1.);
  }`;

  const SIM_FS = `#version 300 es
  precision highp float; in vec2 uv;
  layout(location=0) out vec4 oA; layout(location=1) out vec4 oP; layout(location=2) out vec4 oD;
  uniform sampler2D A, P, D, paper; uniform vec2 res;
  uniform float Dw, Dp, Ec, evap, t, flow;
  #define F(T, o) texelFetch(T, clamp(ivec2(gl_FragCoord.xy) + (o), ivec2(0), ivec2(res) - 1), 0)

  float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),u.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),u.x), u.y); }
  void main(){
    vec2 px = 1./res;
    vec4 a = F(A, ivec2(0)); vec3 p = F(P, ivec2(0)).rgb; vec3 d = F(D, ivec2(0)).rgb;
    vec4 pa = F(paper, ivec2(0));
    // slow, swirling drift of pigment inside wet paint (off by default)
    if (flow > 0.) {
      vec2 q = uv*vec2(1080.,720.)/70.; float e = .02;
      float n0 = vn(q + t*.05), nx = vn(q + vec2(e*10.,0.) + t*.05), ny = vn(q + vec2(0.,e*10.) + t*.05);
      vec2 vel = vec2(ny - n0, -(nx - n0)) * 2.2 * flow * smoothstep(.35, .9, a.r) * (1. - a.b);
      vel = clamp(vel, vec2(-.3), vec2(.3));
      vec3 pAdv = texture(P, uv - vel*px).rgb;
      float wAdv = texture(A, uv - vel*px).r;
      if (wAdv > .3) p = pAdv;
    }
    float wi = a.r, mi = a.b; vec3 ci = p / max(wi, .02);
    float dw = 0.; vec3 dp = vec3(0.);
    ivec2 off[4] = ivec2[4](ivec2(1,0), ivec2(-1,0), ivec2(0,1), ivec2(0,-1));
    for (int k=0;k<4;k++){
      vec4 an = F(A, off[k]); vec3 pn = F(P, off[k]).rgb; float fn = F(paper, off[k]).g;
      float wn = an.r, mn = an.b;
      float fib = .45 + (pa.g + fn);
      float lo = min(wi, wn), hi = max(wi, wn);
      float gate = smoothstep(.012, .05, lo);
      float puddle = .35*smoothstep(.5, 1.1, hi);
      float wick = .1*smoothstep(.18, .55, hi)*pow(fn, 3.)*4.;
      float c = min(1.6, (gate + puddle + wick) * fib) * (1.-mi) * (1.-mn);
      float fw = Dw * c * (wn - wi);
      vec3 cn = pn / max(wn, .02);
      vec3 fp = fw > 0. ? fw*cn : fw*ci;
      fp += Dp * gate * (.6 + .8*fn) * (pn - p);
      // capillary flow toward a drying edge: only where the paint is thin, so it cannot pile up into spots
      float thin = 1. - smoothstep(.06, .3, hi);
      fp += Ec * gate * thin * (max(0., wn-wi)*cn - max(0., wi-wn)*ci);
      dw += fw; dp += fp;
    }
    // long-range water levelling: wet areas even out their water quickly, carrying pigment along
    for (int k=0;k<4;k++){
      vec4 an = F(A, off[k]*3); vec3 pn = F(P, off[k]*3).rgb;
      float wn = an.r; float lo = min(wi, wn);
      float gate = smoothstep(.03, .1, lo) * (1.-mi) * (1.-an.b);
      float fw = Dw * .9 * gate * (wn - wi);
      vec3 cn = pn / max(wn, .02);
      dw += fw; dp += fw > 0. ? fw*cn : fw*ci;
      // pigment wanders further in very wet paper (wet-in-wet bleeding)
      float soak = smoothstep(.12, .7, lo) * (1.-mi) * (1.-an.b);
      dp += Dp * .55 * soak * (pn - p);
    }
    float w = clamp(wi + dw, 0., 2.5);
    p = clamp(p + dp, vec3(0.), vec3(12.));
    if (any(isnan(p)) || isnan(w)) { p = vec3(0.); w = 0.; }
    w = max(0., w - evap*(.85 + .3*pa.b));
    float k = .0004 + .3*(1. - smoothstep(0., .045, w));
    k *= 1. + .25*(.55 - pa.r);
    if (w <= .0005) k = 1.;
    k = clamp(k, 0., 1.);
    vec3 dep = p * k; p -= dep; d += dep;
    oA = vec4(w, a.g, a.b, a.a); oP = vec4(p, 1.); oD = vec4(d, 1.);
  }`;

  const VIEW_FS = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform sampler2D A, P, D, paper; uniform vec2 res; uniform float gran; uniform float showMask;
  uniform sampler2D guide; uniform float guideAlpha;
  void main(){
    vec2 px = 1./res;
    vec4 a = texture(A, uv); vec3 p = texture(P, uv).rgb; vec3 d = texture(D, uv).rgb;
    vec4 pa = texture(paper, uv);
    float hx = texture(paper, uv+vec2(px.x,0.)).r - texture(paper, uv-vec2(px.x,0.)).r;
    float hy = texture(paper, uv+vec2(0.,px.y)).r - texture(paper, uv-vec2(0.,px.y)).r;
    float shade = 1. + .16*(-hx*.7 + hy*.7);
    vec3 paperCol = vec3(.988, .978, .958) * (.965 + .035*pa.r) * shade;
    float gr = (.5 - pa.r)*.8 + (.5 - pa.b)*.35;
    vec3 ab = d * (1. + gran*gr) + p * 1.05;
    vec3 col = paperCol * exp(-ab);
    // pencil guide under the paint
    float g = texture(guide, vec2(uv.x, 1.-uv.y)).a * guideAlpha;
    col *= 1. - g*.45;
    // wet paper looks darker and glossy
    float w = a.r;
    col *= 1. - .08*smoothstep(0., .3, w);
    float wx = texture(A, uv+vec2(px.x,0.)).r - texture(A, uv-vec2(px.x,0.)).r;
    float wy = texture(A, uv+vec2(0.,px.y)).r - texture(A, uv-vec2(0.,px.y)).r;
    vec3 nrm = normalize(vec3(-wx*14., -wy*14., 1.));
    vec3 L = normalize(vec3(-.5, .6, .8));
    float spec = pow(max(0., dot(reflect(-L, nrm), vec3(0,0,1))), 24.);
    col += vec3(.95,.97,1.) * spec * .18 * smoothstep(.05, .5, w);
    col = mix(col, col + .05, smoothstep(.6, 1.2, w));
    // masking fluid: a pale rubbery film
    float m = a.b * showMask;
    col = mix(col, col*vec3(1., .97, .8) + vec3(.02,.01,0.), m*.85);
    o = vec4(col, 1.);
  }`;

  function compile(gl, src, type) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.slice(0, 200));
    return s;
  }
  function program(gl, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, VS, gl.VERTEX_SHADER)); gl.attachShader(p, compile(gl, fs, gl.FRAGMENT_SHADER));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }

  // Brush presets: shape, how far a load lasts (in brush widths), spacing, water multiplier.
  const BRUSHES = {
    bulat: { shape: 0, capacity: 38, spacing: .18, water: 1, taper: true },
    pipih: { shape: 1, capacity: 30, spacing: .12, water: 1 },
    mop: { shape: 2, capacity: 70, spacing: .2, water: 1.25 },
    liner: { shape: 3, capacity: 160, spacing: .25, water: .8, taper: true },
    kering: { shape: 4, capacity: 14, spacing: .15, water: .25 },
    percik: { shape: 5, capacity: 1e9, spacing: 1, water: 1 },
    air: { shape: 2, capacity: 60, spacing: .2, water: 1, mode: 1 },
    spons: { shape: 2, capacity: 1e9, spacing: .2, water: 0, mode: 2 },
    masking: { shape: 3, capacity: 1e9, spacing: .2, water: 0, mode: 3 },
  };

  class WatercolorEngine {
    constructor(canvas, { width = 1080, height = 720, seed = 1, undo = 5 } = {}) {
      const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
      if (!gl) throw new Error('WebGL2 tidak tersedia');
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float render target tidak tersedia');
      gl.getExtension('OES_texture_float_linear');
      this.gl = gl; this.canvas = canvas; this.W = width; this.H = height;
      this.evap = 1 / (60 * 26); this.dryer = 0; this.gran = .35; this.showMask = 1; this.guideAlpha = 0;
      this.Dw = .07; this.Dp = .15; this.Ec = .14; this.flow = 0;
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.progPaper = program(gl, PAPER_FS); this.progBrush = program(gl, BRUSH_FS);
      this.progSim = program(gl, SIM_FS); this.progView = program(gl, VIEW_FS);
      this.paper = this.tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
      this.paperFbo = this.fbo([this.paper]);
      this.state = [this.makeSet(), this.makeSet()];
      this.cur = 0;
      this.undoStack = []; this.redoStack = []; this.undoMax = undo; this.spare = [];
      this.guide = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.guide);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      this.makePaper(seed);
      this.clear();
      this.dabs = []; this.stroke = null;
      this.seedRng(seed);
    }
    seedRng(seed) { let a = (seed * 2654435761) >>> 0; this.rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    tex(internal, format, type, linear = true) {
      const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, this.W, this.H, 0, format, type, null);
      const f = linear ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    fbo(texs) {
      const gl = this.gl; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      return f;
    }
    makeSet() {
      const gl = this.gl;
      const t = [0, 1, 2].map(() => this.tex(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT));
      return { t, f: this.fbo(t) };
    }
    makePaper(seed) {
      const gl = this.gl; const { p, u } = this.progPaper;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.paperFbo); gl.viewport(0, 0, this.W, this.H);
      gl.useProgram(p); gl.uniform2f(u.res, this.W, this.H); gl.uniform1f(u.seed, seed % 97);
      gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    clear() {
      const gl = this.gl;
      for (const s of this.state) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
    bindInputs(prog, set) {
      const gl = this.gl; const names = ['A', 'P', 'D'];
      names.forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, set.t[i]); gl.uniform1i(prog.u[n], i); });
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.paper); gl.uniform1i(prog.u.paper, 3);
      gl.uniform2f(prog.u.res, this.W, this.H);
    }
    pass(prog, setup, scissor) {
      const gl = this.gl; const src = this.state[this.cur], dst = this.state[1 - this.cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, this.W, this.H);
      gl.useProgram(prog.p); this.bindInputs(prog, src); setup(prog.u);
      gl.bindVertexArray(this.vao);
      if (scissor) {
        // Outside the scissor the destination must still hold the current state: copy first.
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.f);
        for (let i = 0; i < 3; i++) {
          gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
          gl.drawBuffers([0, 1, 2].map((j) => (j === i ? gl.COLOR_ATTACHMENT0 + i : gl.NONE)));
          gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(...scissor);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      this.cur = 1 - this.cur;
    }

    // ----- strokes -----
    // brush: { type, size (px), water 0..1 (consistency), pigment [r,g,b] absorbance, strength }
    beginStroke(brush, x, y, pressure = 1) {
      this.flush();
      this.pushUndo();
      const preset = BRUSHES[brush.type];
      this.stroke = { ...brush, preset, x, y, dist: 0, last: null, seed: this.rand() * 100, dirx: 1, diry: 0, pending: 0 };
      this.zeroCoverage();
      this.strokeTo(x, y, pressure, true);
    }
    zeroCoverage() {
      if (!this.progZero) {
        this.progZero = program(this.gl, `#version 300 es
        precision highp float; in vec2 uv;
        layout(location=0) out vec4 oA; layout(location=1) out vec4 oP; layout(location=2) out vec4 oD;
        uniform sampler2D A, P, D, paper; uniform vec2 res;
        #define F(T) texelFetch(T, ivec2(gl_FragCoord.xy), 0)
        void main(){ vec4 a = F(A); oA = vec4(a.r, 0., a.b, a.a); oP = F(P); oD = F(D); }`);
      }
      this.pass(this.progZero, () => {});
    }
    strokeTo(x, y, pressure = 1, first = false) {
      const s = this.stroke; if (!s) return;
      const pr = s.preset;
      if (s.type === 'percik') { this.splatter(x, y, pressure); s.x = x; s.y = y; return; }
      const r0 = s.size / 2;
      if (first) { this.addDab(x, y, pressure); return; }
      const dx = x - s.x, dy = y - s.y; const len = Math.hypot(dx, dy);
      if (len < 1e-3) return;
      s.dirx = dx / len; s.diry = dy / len;
      const step = Math.max(.6, r0 * pr.spacing);
      let t = step - s.pending;
      const p0 = s.lastPressure ?? pressure;
      while (t <= len) {
        const k = t / len;
        this.addDab(s.x + dx * k, s.y + dy * k, p0 + (pressure - p0) * k);
        s.dist += step;
        t += step;
      }
      s.pending = len - (t - step);
      s.x = x; s.y = y; s.lastPressure = pressure;
    }
    addDab(x, y, pressure) {
      const s = this.stroke; const pr = s.preset;
      const load = Math.exp(-s.dist / (s.size * pr.capacity));
      let r = s.size / 2 * (.55 + .45 * pressure);
      if (pr.taper) r *= Math.min(1, .35 + s.dist / (s.size * 1.2));
      // a fading load leaves a broken, dry-brush end
      const strength = pr.mode === 3 || pr.mode === 2 ? 1 : Math.min(1, .25 + load);
      this.dabs.push({ x, y, r, a: strength * (s.strength ?? 1), dx: s.dirx, dy: s.diry, seed: s.seed, load });
      if (this.dabs.length >= 32) this.flush();
    }
    splatter(x, y, pressure) {
      const s = this.stroke; const n = 3 + Math.floor(this.rand() * 4);
      for (let i = 0; i < n; i++) {
        const ang = this.rand() * Math.PI * 2, dist = Math.pow(this.rand(), .7) * s.size * 2.2;
        const r = (.6 + this.rand() * 2.6) * Math.max(1, s.size / 22);
        this.dabs.push({ x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist, r, a: 1, dx: 1, dy: 0, seed: this.rand() * 50, load: 1 });
      }
      if (this.dabs.length >= 26) this.flush();
    }
    endStroke() { this.flush(); this.stroke = null; }
    flush() {
      const s = this.stroke; if (!s || !this.dabs.length) { this.dabs = []; return; }
      const gl = this.gl; const pr = s.preset; const list = this.dabs.splice(0, 32);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const D = new Float32Array(128), R = new Float32Array(128);
      list.forEach((d, i) => {
        D.set([d.x, this.H - d.y, d.r, d.a], i * 4); R.set([d.dx, -d.dy, d.load, d.seed], i * 4);
        const m = d.r * 1.35 + 4; x0 = Math.min(x0, d.x - m); x1 = Math.max(x1, d.x + m); y0 = Math.min(y0, this.H - d.y - m); y1 = Math.max(y1, this.H - d.y + m);
      });
      const load = list[list.length - 1].load;
      const water = (s.water ?? .7) * pr.water;
      // Absorbance laid per unit coverage. Thicker paint (less water) carries more pigment.
      const conc = .45 + 3.2 * Math.pow(1 - (s.water ?? .7), 1.4);
      const amt = (s.strength ?? 1) * conc;
      const pig = (s.pigment || [0, 0, 0]).map((v) => v * amt);
      const direct = pr.shape === 4 ? .85 : Math.max(0, .55 - water) * .9;
      const sc = [Math.max(0, Math.floor(x0) - 2), Math.max(0, Math.floor(y0) - 2), 0, 0];
      sc[2] = Math.min(this.W, Math.ceil(x1) + 2) - sc[0]; sc[3] = Math.min(this.H, Math.ceil(y1) + 2) - sc[1];
      if (sc[2] <= 0 || sc[3] <= 0) return;
      this.pass(this.progBrush, (u) => {
        gl.uniform4f(u.box, sc[0], sc[1], sc[0] + sc[2], sc[1] + sc[3]);
        gl.uniform1i(u.n, list.length); gl.uniform4fv(u.dabs, D); gl.uniform4fv(u.dirs, R);
        gl.uniform1i(u.shape, pr.shape); gl.uniform1i(u.mode, pr.mode || 0);
        gl.uniform1f(u.water, water); gl.uniform3fv(u.pig, pig); gl.uniform1f(u.direct, direct); gl.uniform1f(u.white, s.white || 0);
      });
      if (this.dabs.length) this.flush();
    }

    // ----- time -----
    step(n = 1) {
      this.flush();
      const gl = this.gl;
      for (let i = 0; i < n; i++) {
        this.pass(this.progSim, (u) => {
          gl.uniform1f(u.Dw, this.Dw); gl.uniform1f(u.t, (this.time = (this.time || 0) + 1) / 60); gl.uniform1f(u.flow, this.flow); gl.uniform1f(u.Dp, this.Dp); gl.uniform1f(u.Ec, this.Ec / (1 + this.dryer * 4));
          gl.uniform1f(u.evap, this.evap * (1 + this.dryer * 7));
        });
      }
    }
    dryAll(steps = 140) { const e = this.evap; this.evap = 1 / 90; this.step(steps); this.evap = e; }

    render(target = null, w = this.canvas.width, h = this.canvas.height) {
      const gl = this.gl; const { p, u } = this.progView;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h);
      gl.useProgram(p); this.bindInputs(this.progView, this.state[this.cur]);
      gl.uniform1f(u.gran, this.gran); gl.uniform1f(u.showMask, this.showMask);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.guide); gl.uniform1i(u.guide, 4);
      gl.uniform1f(u.guideAlpha, this.guideAlpha);
      gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    setGuide(canvas2d) {
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.guide);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
    }

    // ----- masking, undo, probe -----
    clearMask() {
      if (!this.progUnmask) {
        this.progUnmask = program(this.gl, `#version 300 es
        precision highp float; in vec2 uv;
        layout(location=0) out vec4 oA; layout(location=1) out vec4 oP; layout(location=2) out vec4 oD;
        uniform sampler2D A, P, D, paper; uniform vec2 res;
        #define F(T) texelFetch(T, ivec2(gl_FragCoord.xy), 0)
        void main(){ vec4 a = F(A); oA = vec4(a.r, a.g, 0., a.a); oP = F(P); oD = F(D); }`);
      }
      this.flush(); this.pushUndo(); this.pass(this.progUnmask, () => {});
    }
    copySet(from, to) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
      for (let i = 0; i < 3; i++) {
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
        gl.drawBuffers([0, 1, 2].map((j) => (j === i ? gl.COLOR_ATTACHMENT0 + i : gl.NONE)));
        gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    }
    pushUndo() {
      if (!this.undoMax) return;
      while (this.redoStack.length) this.spare.push(this.redoStack.pop());
      const snap = this.spare.pop() || this.makeSet();
      this.copySet(this.state[this.cur], snap);
      this.undoStack.push(snap);
      if (this.undoStack.length > this.undoMax) this.spare.push(this.undoStack.shift());
    }
    // keepRedo = false drops the current state (used to cancel a stroke that turned into a pinch)
    undo(keepRedo = true) {
      const snap = this.undoStack.pop(); if (!snap) return false;
      this.flush(); this.stroke = null; this.dabs = [];
      if (keepRedo) { const cur = this.spare.pop() || this.makeSet(); this.copySet(this.state[this.cur], cur); this.redoStack.push(cur); }
      this.copySet(snap, this.state[this.cur]); this.spare.push(snap); return true;
    }
    redo() {
      const snap = this.redoStack.pop(); if (!snap) return false;
      this.flush(); this.stroke = null; this.dabs = [];
      const cur = this.spare.pop() || this.makeSet(); this.copySet(this.state[this.cur], cur); this.undoStack.push(cur);
      this.copySet(snap, this.state[this.cur]); this.spare.push(snap); return true;
    }
    canRedo() { return this.redoStack.length > 0; }
    canUndo() { return this.undoStack.length > 0; }
    // Full painting state as float arrays (rows bottom-up, RGBA per pixel): A water/coverage/mask, P wet pigment, D settled pigment.
    exportState() {
      this.flush(); const gl = this.gl; const n = this.W * this.H * 4; const out = {};
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.state[this.cur].f);
      ['A', 'P', 'D'].forEach((k, i) => { const a = new Float32Array(n); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, this.W, this.H, gl.RGBA, gl.FLOAT, a); out[k] = a; });
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      return out;
    }
    importState({ A, P, D }) {
      this.flush(); this.stroke = null; this.pushUndo();
      const gl = this.gl; const set = this.state[this.cur];
      [A, P, D].forEach((arr, i) => { gl.bindTexture(gl.TEXTURE_2D, set.t[i]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.W, this.H, gl.RGBA, gl.FLOAT, arr); });
    }
    probe(x, y) {
      const gl = this.gl; const out = new Float32Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.state[this.cur].f); gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(Math.max(0, Math.min(this.W - 1, x | 0)), Math.max(0, Math.min(this.H - 1, (this.H - y) | 0)), 1, 1, gl.RGBA, gl.FLOAT, out);
      const pg = new Float32Array(4); gl.readBuffer(gl.COLOR_ATTACHMENT1);
      gl.readPixels(Math.max(0, Math.min(this.W - 1, x | 0)), Math.max(0, Math.min(this.H - 1, (this.H - y) | 0)), 1, 1, gl.RGBA, gl.FLOAT, pg);
      const dp = new Float32Array(4); gl.readBuffer(gl.COLOR_ATTACHMENT2);
      gl.readPixels(Math.max(0, Math.min(this.W - 1, x | 0)), Math.max(0, Math.min(this.H - 1, (this.H - y) | 0)), 1, 1, gl.RGBA, gl.FLOAT, dp);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      return { water: out[0], mask: out[2], wetPigment: pg[0] + pg[1] + pg[2], pigment: dp[0] + dp[1] + dp[2] + pg[0] + pg[1] + pg[2] };
    }
    // Convenience for scripted paintings: a whole stroke along points [[x,y,pressure], ...].
    paint(points, brush, stepsAfter = 0) {
      const [x, y, p = 1] = points[0];
      this.beginStroke(brush, x, y, p);
      for (let i = 1; i < points.length; i++) this.strokeTo(points[i][0], points[i][1], points[i][2] ?? 1);
      this.endStroke();
      if (stepsAfter) this.step(stepsAfter);
    }
  }
  WatercolorEngine.BRUSHES = BRUSHES;
  window.WatercolorEngine = WatercolorEngine;
})();
