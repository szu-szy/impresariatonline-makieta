/** Kurtyna i scena: jeden shader, zdjęcie kurtyny + zdjęcie sceny z mapą głębi. Bez bibliotek. */
const IMG = 'assets/img/';
/** Kolor światła i punkt, który ma zostać w kadrze na wąskim ekranie. */
export const ODSLONY = {
  koncert: { swiatlo: [0.86, 0.10, 0.30], fokus: 0.50 },
  gala: { swiatlo: [0.96, 0.55, 0.16], fokus: 0.64 },
  targi: { swiatlo: [0.10, 0.62, 0.60], fokus: 0.69 },
};

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D kurtyna,obraz,glebia;
uniform vec2 res,mysz,pred;
uniform float otw,czas,jasnosc,fokus,jest,cien;
uniform vec3 swiatlo;
const float A=16./9.;
float szum(vec2 p){return sin(p.x*3.1+czas*.21)*sin(p.y*2.7-czas*.17)+.5*sin(p.x*6.3-czas*.13+p.y*4.1);}
vec2 kadr(vec2 u,float asp){
  if(asp<A){float s=asp/A;u.x=u.x*s+clamp(fokus-s*.5,0.,1.-s);}else{float s=A/asp;u.y=u.y*s+(1.-s)*.5;}
  return (u-.5)*.955+.5;
}
void main(){
  float asp=res.x/res.y; bool pion=asp<.9;
  vec2 d=vec2((v.x-mysz.x)*asp,v.y-mysz.y);
  // scena
  vec3 c=vec3(.012,.008,.012);
  if(jest>.5&&otw>.001){
    vec2 s=kadr(v,asp);
    float g=texture2D(glebia,s).r;
    vec2 o=(mysz-.5)*vec2(.030,.016)*(g-.35);
    c=texture2D(obraz,s-o).rgb;
    float l=dot(c,vec3(.3,.59,.11));
    c*=1.+.22*sin(czas*1.3+s.x*9.)*smoothstep(.55,.95,l);
    c+=swiatlo*.035*(.6+szum(s*2.))*(1.-g);
    c*=.86+.5*exp(-dot(d,d)*5.);
    float sh=pion?mix(.10,1.,smoothstep(.46,.78,v.y)):mix(.13,1.,smoothstep(.10,.62,v.x));
    c*=mix(1.,sh,cien);
    c*=mix(1.,.2,smoothstep(.80,.95,v.y)*cien);
  }
  // kurtyna: dwie połowy, każda zbiera się do swojej krawędzi
  bool lewa=v.x<.5; float x=lewa?v.x:1.-v.x;
  float ruch=otw*(1.-otw)*4.;
  float e=.5*(1.-otw*(pion?.95:.9));
  e+=ruch*((1.-v.y)*.045+.012*sin(v.y*5.+czas*1.4));
  if(otw<.001)e=.5001;
  if(x<e){
    float t=.5-(e-x)/mix(1.,.40,otw);
    float blisko=exp(-dot(d,d)*11.);
    float strona=lewa?1.:-1.;
    t+=strona*(v.x-mysz.x)*blisko*-.10;
    t+=strona*pred.x*blisko*-.9;
    t+=.0016*sin(t*46.+czas*.7+v.y*2.4)+.0009*sin(t*91.-czas*.5);
    t=.5+(t-.5)*clamp(asp/A,.28,1.25);
    float tx=lewa?t:1.-t; float ky=max(1.,.42/asp); float yy=abs(mod(v.y*ky+1.,2.)-1.); vec2 tu=vec2(tx,yy*.96+.02);
    float l=texture2D(kurtyna,tu).r;
    float n=texture2D(kurtyna,tu+vec2(.004,0.)).r-texture2D(kurtyna,tu-vec2(.004,0.)).r;
    float w=pow(l,2.6);
    vec2 sp=mix(vec2(pion?.5:.70,.62),mysz,.6);
    vec2 q=vec2((v.x-sp.x)*asp,(v.y-sp.y)*1.05);
    float r=dot(q,q);
    float plama=exp(-r*(pion?5.:2.6));
    float bok=1.+clamp(n*3.5*sign(v.x-sp.x),-.5,.6);
    vec3 k=swiatlo*w*bok*(.085+.10*v.y+1.28*plama);
    k+=mix(swiatlo,vec3(1.,.93,.86),.72)*pow(l,5.)*plama*plama*.42;
    k*=mix(.30,1.,smoothstep(0.,.028,e-x+(1.-smoothstep(0.,.02,otw))*.05));
    k*=mix(1.,.62,otw);
    if(pion)k*=mix(1.,mix(.28,1.,smoothstep(.22,.6,v.y)),cien);
    else k*=mix(1.,mix(.42,1.,smoothstep(.15,.62,v.x))*mix(.16,1.,smoothstep(.06,.36,v.y)),cien);
    k*=mix(1.,mix(1.,.34,smoothstep(.84,.97,v.y)),cien);
    c=k;
  }else{
    c*=mix(.22,1.,smoothstep(0.,.09,x-e));
  }
  float z=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor=vec4(c*jasnosc+(z-.5)/200.,1.);
}`;

export class Scena {
  constructor(plotno, { spokojnie = false } = {}) {
    this.plotno = plotno;
    this.spokojnie = spokojnie;
    const gl = plotno.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Brak WebGL');
    this.gl = gl;
    this.cel = { otw: 0, scena: null, swiatlo: ODSLONY.koncert.swiatlo, cien: 1 };
    this.teraz = { otw: 0, swiatlo: [...ODSLONY.koncert.swiatlo], jasnosc: 0, cien: 1, mx: 0.7, my: 0.6, vx: 0 };
    this.mysz = { x: 0.7, y: 0.6, zywa: false };
    this.sceny = {};
    this.aktywna = null;
    this.program();
    this.kurtyna = this.obraz('kurtyna.webp', (ok) => { this.gotowa = ok; });
    this.rozmiar();
    new ResizeObserver(() => this.rozmiar()).observe(plotno);
    new IntersectionObserver(([w]) => { this.widac = w.isIntersecting; if (this.widac) this.start(); }).observe(plotno);
    addEventListener('pointermove', (z) => {
      if (z.pointerType === 'touch') return;
      const r = plotno.getBoundingClientRect();
      this.mysz = { x: (z.clientX - r.left) / r.width, y: 1 - (z.clientY - r.top) / r.height, zywa: true };
    }, { passive: true });
  }

  program() {
    const { gl } = this;
    const pr = gl.createProgram();
    for (const [typ, kod] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(typ);
      gl.shaderSource(s, kod);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (c, n) => (c[n] ??= gl.getUniformLocation(pr, n)) });
    gl.uniform1i(this.u.kurtyna, 0);
    gl.uniform1i(this.u.obraz, 1);
    gl.uniform1i(this.u.glebia, 2);
  }

  obraz(plik, gotowe) {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([8, 6, 8]));
    const im = new Image();
    im.onload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, w] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[w]);
      gotowe(true);
    };
    im.onerror = () => gotowe(false);
    im.src = IMG + plik;
    return t;
  }

  /** Wczytuje scenę raz, bez czekania. */
  wczytaj(n) {
    if (!n || this.sceny[n]) return;
    const s = { ile: 0 };
    this.sceny[n] = s;
    const ok = () => { s.ile += 1; };
    s.obraz = this.obraz(`scena-${n}.webp`, ok);
    s.glebia = this.obraz(`glebia-${n}.webp`, ok);
  }

  pokaz(scena, otw, cien = 1) {
    this.cel.scena = scena;
    this.cel.otw = otw;
    this.cel.cien = cien;
    if (ODSLONY[scena]) this.cel.swiatlo = ODSLONY[scena].swiatlo;
    this.wczytaj(scena);
    this.start();
  }

  rozmiar() {
    const r = this.plotno.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, r.width < 800 ? 1.75 : 1.5);
    const w = Math.max(2, Math.round(r.width * dpr));
    const h = Math.max(2, Math.round(r.height * dpr));
    if (w === this.plotno.width && h === this.plotno.height) return;
    this.plotno.width = w;
    this.plotno.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  start() {
    if (this.kreci) return;
    this.kreci = true;
    this.czas0 ??= performance.now();
    this.ost = performance.now();
    requestAnimationFrame((t) => this.klatka(t));
  }

  klatka(t) {
    if (!this.widac) { this.kreci = false; return; }
    const dt = Math.min(0.05, (t - this.ost) / 1000);
    this.ost = t;
    const { gl, u, cel, teraz } = this;
    const k = (s) => (this.spokojnie ? 1 : 1 - Math.exp(-dt * s));
    // zmiana sceny tylko za zasłoniętą kurtyną
    const zmiana = this.aktywna !== cel.scena;
    const gotowaScena = this.sceny[this.aktywna]?.ile === 2;
    const otwCel = zmiana || !gotowaScena ? 0 : cel.otw;
    teraz.otw += (otwCel - teraz.otw) * k(zmiana ? 9 : 5.5);
    if (Math.abs(otwCel - teraz.otw) < 0.0006) teraz.otw = otwCel;
    if (zmiana && teraz.otw < 0.012) { teraz.otw = 0; this.aktywna = cel.scena; }
    for (let i = 0; i < 3; i += 1) teraz.swiatlo[i] += (cel.swiatlo[i] - teraz.swiatlo[i]) * k(4);
    teraz.cien += (cel.cien - teraz.cien) * k(4);
    if (this.gotowa) teraz.jasnosc += (1 - teraz.jasnosc) * k(1.9);
    const s = (t - this.czas0) / 1000;
    const mx = this.mysz.zywa ? this.mysz.x : 0.68 + 0.1 * Math.sin(s * 0.45);
    const my = this.mysz.zywa ? this.mysz.y : 0.62 + 0.07 * Math.sin(s * 0.6);
    const px = teraz.mx;
    if (!this.spokojnie) { teraz.mx += (mx - teraz.mx) * k(5); teraz.my += (my - teraz.my) * k(5); }
    teraz.vx += (Math.max(-0.05, Math.min(0.05, teraz.mx - px)) - teraz.vx) * k(6);
    const sc = this.sceny[this.aktywna];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.kurtyna);
    if (sc) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sc.obraz);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sc.glebia);
    }
    gl.uniform2f(u.res, this.plotno.width, this.plotno.height);
    gl.uniform2f(u.mysz, teraz.mx, teraz.my);
    gl.uniform2f(u.pred, teraz.vx, 0);
    gl.uniform1f(u.otw, teraz.otw);
    gl.uniform1f(u.czas, this.spokojnie ? 0 : s);
    gl.uniform1f(u.jasnosc, teraz.jasnosc);
    gl.uniform1f(u.cien, teraz.cien);
    gl.uniform1f(u.fokus, ODSLONY[this.aktywna]?.fokus ?? 0.5);
    gl.uniform1f(u.jest, sc?.ile === 2 ? 1 : 0);
    gl.uniform3fv(u.swiatlo, teraz.swiatlo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame((n) => this.klatka(n));
  }
}
