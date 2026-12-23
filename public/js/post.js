// Final picture: pixel scene × light, bloom, mist, weather tint. WebGL when there is one, plain canvas when not.
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const BLUR = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 d;
void main(){vec3 c=texture2D(t,v).rgb*.2;c+=(texture2D(t,v+d).rgb+texture2D(t,v-d).rgb)*.17;c+=(texture2D(t,v+d*2.3).rgb+texture2D(t,v-d*2.3).rgb)*.12;c+=(texture2D(t,v+d*4.1).rgb+texture2D(t,v-d*4.1).rgb)*.075;c+=(texture2D(t,v+d*6.4).rgb+texture2D(t,v-d*6.4).rgb)*.035;gl_FragColor=vec4(c,1.);}`;
const FINAL = `precision highp float;varying vec2 v;uniform sampler2D scene,light,glow,bloom;uniform vec2 res,frac,cam,eye;uniform float clr,time,mist,cloud,wave,flash,sat,vig,bl;uniform vec3 mistc,tint;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b4(vec2 p){vec2 q=mod(p,4.);float a=mod(q.x,2.),b=mod(q.y,2.),c=floor(q.x*.5),d=floor(q.y*.5);return ((a+b-2.*a*b)*2.+b)/4.+((c+d-2.*c*d)*2.+d)/16.-.47;}
void main(){vec2 uv=vec2(v.x,1.-v.y);vec2 px=uv*(res-2.)+1.+frac;if(wave>0.)px+=vec2(sin(px.y*.09+time*3.)*wave,cos(px.x*.07+time*2.3)*wave*.6);
vec2 cell=floor(px),s=(cell+.5)/res,wp=cell+cam;vec3 c=texture2D(scene,s).rgb;vec3 l=texture2D(light,s).rgb*2.;
l=mix(l,1.+(l-1.)*.38,step(1.,l));float k=b4(cell);l=floor(l*22.+k+.5)/22.;
if(cloud>0.){float q=n(wp*.007+vec2(time*.03,time*.012))*.65+n(wp*.019+vec2(time*.04,0.))*.35;l*=1.-cloud*floor(smoothstep(.5,.68,q)*3.+.5+k*.8)/3.;}
float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,sat)*l;c+=texture2D(glow,s).rgb*.55;c+=texture2D(bloom,px/res).rgb*bl;
if(mist>0.){float m=n(wp*.012+vec2(time*.05,time*.02))*.6+n(wp*.031-vec2(time*.07,0.))*.4;m=floor(smoothstep(.25,.95,m+mist*.35)*7.+k+.5)/7.;float q=clr>0.?smoothstep(clr*.55,clr*1.25,distance(cell,eye)):1.;c=mix(c,mistc,clamp(m*mist*mix(.16,1.,q),0.,.93));}
c*=tint;vec2 q=v-.5;c*=1.-vig*smoothstep(.28,.85,length(q));c+=flash;gl_FragColor=vec4(c,1.);}`;

export class Post {
  constructor(cv) {
    this.cv = cv; this.gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (this.gl) try { this.setup(); } catch (e) { console.warn('WebGL is not usable here', e); this.gl = null; }
    if (!this.gl) { if (cv.getContext('2d') === null) { const n = cv.cloneNode(); cv.replaceWith(n); this.cv = n; } this.g = this.cv.getContext('2d'); }
    this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dead = true; });
    this.cv.addEventListener('webglcontextrestored', () => { this.setup(); this.dead = false; });
  }
  setup() {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = (f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    this.blur = prog(BLUR); this.final = prog(FINAL);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    this.t = { scene: tex(gl.NEAREST), light: tex(gl.LINEAR), glow: tex(gl.LINEAR), a: tex(gl.LINEAR), b: tex(gl.LINEAR) }; this.fa = gl.createFramebuffer(); this.fb = gl.createFramebuffer(); this.bw = 0;
  }
  draw(o) {
    if (this.dead) return; if (!this.gl) return this.plain(o);
    const gl = this.gl, { scene, light, glow } = o, up = (t, c) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
    gl.activeTexture(gl.TEXTURE0); up(this.t.scene, scene); up(this.t.light, light); up(this.t.glow, glow);
    const bw = scene.width >> 1, bh = scene.height >> 1;
    if (this.bw !== bw || this.bh !== bh) { this.bw = bw; this.bh = bh; for (const [t, f] of [[this.t.a, this.fa], [this.t.b, this.fb]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); } }
    gl.useProgram(this.blur.p); gl.viewport(0, 0, bw, bh); gl.uniform1i(this.blur.u.t, 0);
    const pass = (src, dst, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(this.blur.u.d, x / bw, y / bh); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    pass(this.t.glow, this.fa, 1.1, 0); pass(this.t.a, this.fb, 0, 1.1); pass(this.t.b, this.fa, 2.2, 0); pass(this.t.a, this.fb, 0, 2.2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); const { p, u } = this.final; gl.useProgram(p);
    [['scene', this.t.scene], ['light', this.t.light], ['glow', this.t.glow], ['bloom', this.t.b]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
    gl.uniform2f(u.res, scene.width, scene.height); gl.uniform2f(u.frac, o.fx, o.fy); gl.uniform2f(u.cam, o.cx, o.cy); gl.uniform2f(u.eye, o.ex || 0, o.ey || 0); gl.uniform1f(u.clr, o.clr || 0);
    for (const k of ['time', 'mist', 'cloud', 'wave', 'flash', 'sat', 'vig']) gl.uniform1f(u[k], o[k] || 0); gl.uniform1f(u.bl, o.bloom ?? 0.9); gl.uniform3fv(u.mistc, o.mistc || [0.6, 0.7, 0.75]); gl.uniform3fv(u.tint, o.tint || [1, 1, 1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
  }
  plain(o) {
    const g = this.g, W = this.cv.width, H = this.cv.height, sw = o.scene.width - 2, sh = o.scene.height - 2, put = (c, smooth) => { g.imageSmoothingEnabled = smooth; const k = c.width / o.scene.width; g.drawImage(c, (1 + o.fx) * k, (1 + o.fy) * k, sw * k, sh * k, 0, 0, W, H); };
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; put(o.scene, false); g.globalCompositeOperation = 'multiply'; put(o.light, true); g.globalCompositeOperation = 'lighter'; g.drawImage(this.cv, 0, 0); g.globalAlpha = 0.6; put(o.glow, true); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (o.mist) { g.fillStyle = `rgba(170,190,200,${o.mist * 0.55})`; g.fillRect(0, 0, W, H); } if (o.flash) { g.fillStyle = `rgba(255,255,255,${o.flash})`; g.fillRect(0, 0, W, H); }
  }
}
