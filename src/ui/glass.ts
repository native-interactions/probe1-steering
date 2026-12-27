import type { Box } from '../core/geometry';
import { h } from './dom';

/**
 * Liquid glass, drawn by the graphics chip. What lies behind each piece of glass is drawn a second time, small and only for the glass,
 * and one shader bends, frosts and lights it. No backdrop-filter, so it looks the same in every browser.
 */

/**
 * Thickness by size: a large sheet is thicker, bends more and frosts more. `cap` is how much light from behind it lets through.
 * `most` is the relative luminance that nothing under the text may pass, so that it has 4.5:1 also over plain red: white text needs
 * 0.18, the grey text on the panel and in the history 0.08.
 */
const KINDS = {
  panel: { bezel: 30, depth: 84, frost: 6, cap: 0.22, most: 0.08 },
  bar: { bezel: 28, depth: 76, frost: 4, cap: 0.22, most: 0.08 },
  switch: { bezel: 20, depth: 50, frost: 1.2, cap: 0.37, most: 0.18 },
  edge: { bezel: 14, depth: 40, frost: 1, cap: 0.37, most: 0.18 },
  pointer: { bezel: 20, depth: 50, frost: 1.2, cap: 0.37, most: 0.18 },
};
export type Kind = keyof typeof KINDS;

/** A piece of glass, in px from the upper left of the layer. */
export interface Lens {
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  show: number;
}
/** Something on the canvas, where it was just drawn. */
export interface Thing {
  node: HTMLElement;
  box: Box;
}

const QUAD = `uniform vec4 box;uniform vec2 win;uniform float up;out vec2 at;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);at=box.xy+c*box.zw;vec2 q=at/win*2.-1.;gl_Position=vec4(q.x,q.y*up,0,1);}`;

const TILE = `in vec2 at;out vec4 o;uniform vec4 rect;uniform float r,alpha,has,soft,dim;uniform vec3 col;uniform sampler2D tex;
void main(){vec2 q=abs(at-rect.xy-rect.zw*.5)-rect.zw*.5+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  vec4 t=texture(tex,(at-rect.xy)/rect.zw);vec4 c=mix(vec4(col,1.),t,has);
  if(dim>0.)c.rgb=mix(vec3(dot(c.rgb,vec3(.2126,.7152,.0722))),c.rgb,.6)*.35;
  float a=soft>0.?c.a*alpha:clamp(.5-d,0.,1.)*alpha;o=vec4(c.rgb*(soft>0.?alpha:a),a);}`;

const GLASS = `in vec2 at;out vec4 o;uniform vec4 rect;uniform vec2 win,light;uniform float r,bezel,depth,frost,cap,most,px,show;uniform sampler2D scene;
float sd(vec2 p){vec2 q=abs(p)-rect.zw*.5+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 pick(vec2 p,float l,float s){vec3 c=vec3(0);
  // nine soft taps over a smaller copy of the scene
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=w*textureLod(scene,vec2(p.x,win.y-p.y)/win+vec2(i,-j)*s/win,l).rgb;}return c/16.;}
void main(){vec2 mid=rect.xy+rect.zw*.5,p=at-mid;float d=sd(p);
  if(d>px){vec2 s=p-vec2(0,10);float e=max(sd(s),0.);float sh=.42*exp(-e*e/420.)+.22*exp(-d*d/22.);o=vec4(0,0,0,sh*show);return;}
  vec2 e=vec2(.75,0);vec2 n=normalize(vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx))+1e-6);
  float s=max(-d,0.),t=clamp(s/bezel,0.,1.),k=1.-t,k4=k*k*k*k;
  // a rounded slab, its surface a squircle: how steep it is here, and how far a ray through it is bent (Snell, 1 to 1.5)
  float height=pow(max(1.-k4,0.),.25),slope=k*k*k/pow(max(1.-k4,1e-4),.75)*depth/bezel;
  float a1=atan(slope),a2=asin(sin(a1)/1.5),bend=tan(a1-a2)*depth*(.45+.55*height);
  vec2 b=-n*bend;float fr=frost*mix(.42,1.,smoothstep(0.,1.,t)),l=log2(max(fr,1.));vec3 c;
  if(t<1.){c.r=pick(at+b*.94,l,fr*.9).r;c.g=pick(at+b,l,fr*.9).g;c.b=pick(at+b*1.07,l,fr*.9).b;}else c=pick(at,l,fr*.9);
  float y=dot(c,vec3(.2126,.7152,.0722));
  c=max(mix(vec3(y),c,1.35),0.); // keeps its colour
  // the glass takes the glare out of what is behind it, never the colour: the text on it stays readable over anything
  y=dot(c,vec3(.2126,.7152,.0722));float limit=cap;c*=limit*(1.-exp(-y/limit*1.15))/max(y,.001);
  c+=.035+.02*(1.-(at.y-rect.y)/rect.w);
  // light: from the middle of the room. It catches the edge that faces it, and leaves by the opposite one
  float f=dot(n,light),lit=pow(max(f,0.),2.2),out2=pow(max(-f,0.),3.);
  vec3 glow=s<bezel*1.6?textureLod(scene,vec2(at.x-n.x*bezel*1.2+light.x*60.,win.y-at.y+n.y*bezel*1.2-light.y*60.)/win,5.5).rgb:vec3(0);
  float rim=smoothstep(1.5,.35,abs(s-.75)),inner=exp(-s/(bezel*.32));
  c+=glow*inner*(.10+.55*lit+.22*out2);
  // no colour is too bright for the text, which begins a few px from the edge
  c=min(c,1.);float bright=dot(pow(c,vec3(2.2)),vec3(.2126,.7152,.0722));
  c*=mix(1.,pow(min(1.,most/max(bright,1e-4)),1./2.2),smoothstep(2.,5.,s));
  c+=(glow*.55+.45)*rim*(.17+.75*lit+.38*out2);
  c*=1.-.25*exp(-abs(s-2.6)*1.1)*(1.-lit);
  float cover=clamp(.5-d/px,0.,1.);o=vec4(min(c,1.)*cover,cover+(1.-cover)*.5)*show;}`;

/** How far a drawing of what stands on a tile reaches over the tile's edges, as a part of its width: names and rings do. */
const PAD = 0.12;
/** What is this near to the glass, in px, may be seen in it. */
const REACH = 70;
/** The corner of a tile, as a part of its width, as in the style sheet. */
const ROUND = CSS.supports('corner-shape', 'squircle') ? 0.095 : 0.08;
/** The colour of the page, and of a tile whose image is on its way. */
const DARK = [20, 20, 20];
const WAITING = 'rgb(34, 34, 34)';

/** Whoever asks for one of these gets the plain panel. */
const plain = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');

/** Drawn by the processor. Not every browser says so when it is asked with `failIfMajorPerformanceCaveat`. The name goes nowhere. */
const SLOW = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function renderer(gl: WebGL2RenderingContext) {
  const name = String(gl.getParameter(gl.RENDERER));
  // Chrome keeps the real name in an extension. Firefox warns about that extension and needs none.
  const more = name.startsWith('WebKit') && gl.getExtension('WEBGL_debug_renderer_info');
  return more ? String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL)) : name;
}

/** `room` is the picture of the room light. `redraw` asks for a new drawing at the end of the frame. */
export function createGlass(room: HTMLCanvasElement, redraw: () => void) {
  const el = h('canvas', { class: 'glass-layer', 'aria-hidden': 'true' });
  const gl = el.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  const works = gl && !SLOW.test(renderer(gl)) ? start(gl, el, room) : null;
  let lost = !works;
  let on = false;
  /** The style sheet makes the controls clear only while there is glass under them. */
  const set = (next: boolean) => {
    if (on !== next) document.body.classList.toggle('on-glass', (on = next));
  };
  // It does not come back in this visit: the plain panel stays.
  el.addEventListener('webglcontextlost', () => {
    lost = true;
    set(false);
  });
  plain.addEventListener('change', redraw);
  // What was drawn with another font is drawn again.
  document.fonts.addEventListener('loadingdone', () => {
    works?.forget();
    redraw();
  });

  return {
    el,
    /** The room light has changed. */
    lit: () => works?.lit(),
    /** In order from back to front. `fading` as long as something appears or goes. */
    draw(width: number, height: number, things: Thing[], lenses: Lens[], fading: boolean) {
      if (!works || lost) return;
      const shown = !plain.matches && width > 0;
      if (shown) {
        if (works.draw(Math.round(width), Math.round(height), things, lenses, fading)) requestAnimationFrame(redraw);
      } else if (on) works.clear();
      set(shown && !gl!.isContextLost());
    },
  };
}

function start(gl: WebGL2RenderingContext, el: HTMLCanvasElement, room: HTMLCanvasElement) {
  const program = (fragment: string) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;${source}`);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(p, name));
      return places.get(name)!;
    };
    return {
      ok: gl.getProgramParameter(p, gl.LINK_STATUS) as boolean,
      use: () => gl.useProgram(p),
      set: (values: Record<string, number | number[]>) => {
        for (const [name, v] of Object.entries(values)) {
          if (typeof v === 'number') gl.uniform1f(at(name), v);
          else if (v.length === 2) gl.uniform2fv(at(name), v);
          else if (v.length === 3) gl.uniform3fv(at(name), v);
          else gl.uniform4fv(at(name), v);
        }
      },
    };
  };
  const tile = program(TILE);
  const glass = program(GLASS);
  if (!tile.ok || !glass.ok) return null;

  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const paint = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  /** Sets up the texture that is bound. */
  const bound = (smaller: number) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smaller);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  function fill(texture: WebGLTexture, picture: HTMLImageElement | HTMLCanvasElement) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, picture instanceof HTMLCanvasElement);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }
  function upload(picture: HTMLImageElement | HTMLCanvasElement) {
    const texture = gl.createTexture();
    fill(texture, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    bound(gl.LINEAR_MIPMAP_LINEAR);
    return texture;
  }

  const light = gl.createTexture();
  let stale = true;

  /** The movies' own images, as the page has loaded them. */
  const images = new Map<HTMLImageElement, WebGLTexture>();
  /** Everything else that stands on a tile. */
  const painted = new Map<HTMLElement, { key: string; texture: WebGLTexture | null }>();
  /** One image takes about 3 ms. Two in one frame can cost that frame, so the second waits for the next. */
  let taken = false;
  let waits = false;
  function image(img: HTMLImageElement) {
    if (!images.has(img)) {
      if (taken) {
        waits = true;
        return null;
      }
      taken = true;
      images.set(img, upload(img));
    }
    return images.get(img)!;
  }
  /** Under the pointer and on the keyboard's focus a tile says its name. */
  const named = (node: HTMLElement) => node.matches('button:hover, #canvas:not(.quiet) button:focus-visible');
  function overlay(node: HTMLElement, width: number) {
    const name = named(node);
    const key = [name, width, node.querySelector('.art')?.className, node.querySelector('.to-films')?.scrollTop, node.textContent].join();
    const got = painted.get(node);
    if (got?.key === key) return got.texture;
    if (got) gl.deleteTexture(got.texture);
    const picture = draught(node, name);
    const texture = picture && upload(picture);
    painted.set(node, { key, texture });
    return texture;
  }
  const forget = () => {
    for (const { texture } of painted.values()) gl.deleteTexture(texture);
    painted.clear();
  };
  /** A tile that is gone needs no texture any more. */
  function sweep() {
    for (const [img, texture] of images)
      if (!img.isConnected) {
        gl.deleteTexture(texture);
        images.delete(img);
      }
    for (const [node, { texture }] of painted)
      if (!node.isConnected) {
        gl.deleteTexture(texture);
        painted.delete(node);
      }
  }

  const scene = gl.createTexture();
  const behind = gl.createFramebuffer();
  let W = 0;
  let H = 0;
  let D = 0;
  function fit(width: number, height: number) {
    const dense = Math.min(devicePixelRatio || 1, 2);
    if (width === W && height === H && dense === D) return;
    [W, H, D] = [width, height, dense];
    el.width = Math.round(W * D);
    el.height = Math.round(H * D);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    bound(gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, behind);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
  }

  function thing({ node, box }: Thing, fading: boolean) {
    const { w, h } = box;
    const x = W / 2 + box.x - w / 2;
    const y = H / 2 + box.y - h / 2;
    const seen = (n: HTMLElement) => Number(fading ? getComputedStyle(n).opacity : n.style.opacity || 1);
    const alpha = seen(node);
    const art = node.querySelector<HTMLElement>('.art');
    if (art) {
      const img = art.querySelector('img');
      const own = img?.complete && img.naturalWidth > 0 ? image(img) : null;
      const there = seen(art);
      tile.set({ box: [x - 1, y - 1, w + 2, h + 2], rect: [x, y, w, h], r: w * ROUND, has: 0, soft: 0, dim: 0 });
      // The empty tile, on which its image or its colour appears.
      if (there < 1) {
        tile.set({ col: rgb(WAITING), alpha });
        paint();
      }
      if (own) gl.bindTexture(gl.TEXTURE_2D, own);
      const dim = node.matches('.dim:not(:hover, :focus-visible)');
      tile.set({ has: own ? 1 : 0, col: rgb(art.style.backgroundColor || WAITING), alpha: alpha * there, dim: dim ? 1 : 0 });
      paint();
    }
    const over = overlay(node, W);
    if (!over) return;
    const p = w * PAD;
    const all = [x - p, y - p, w + 2 * p, h + 2 * p];
    gl.bindTexture(gl.TEXTURE_2D, over);
    tile.set({ box: all, rect: all, has: 1, soft: 1, dim: 0, alpha });
    paint();
  }

  function clear() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** True when an image still waits for its turn. */
  function draw(width: number, height: number, things: Thing[], lenses: Lens[], fading: boolean) {
    taken = waits = false;
    fit(width, height);
    // 1 what is behind the glass
    gl.bindFramebuffer(gl.FRAMEBUFFER, behind);
    gl.viewport(0, 0, W, H);
    const [r, g, b] = DARK.map((v) => v / 255);
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    tile.use();
    // The room begins at the window's upper edge, under the title bar.
    const top = innerHeight - H;
    const whole = [0, -top, W, H + top];
    if (stale) {
      fill(light, room);
      bound(gl.LINEAR);
    } else gl.bindTexture(gl.TEXTURE_2D, light);
    stale = false;
    tile.set({ win: [W, H], up: -1, box: whole, rect: whole, r: 0, has: 1, soft: 1, dim: 0, alpha: 1 });
    paint();
    const near = ({ box }: Thing) => {
      const x = W / 2 + box.x;
      const y = H / 2 + box.y;
      const w = box.w / 2 + REACH;
      const h = box.h / 2 + REACH;
      return lenses.some((l) => x - w < l.x + l.w && x + w > l.x && y - h < l.y + l.h && y + h > l.y);
    };
    // Signs and films on their way lie above the others, as on the page.
    const above = ({ node }: Thing) => Number(node.matches('.over-middle, .flying'));
    for (const t of things.filter(near).sort((a, b) => above(a) - above(b))) thing(t, fading);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.generateMipmap(gl.TEXTURE_2D);
    // 2 the glass
    clear();
    gl.viewport(0, 0, el.width, el.height);
    glass.use();
    glass.set({ win: [W, H], up: -1, px: 1 / D });
    for (const { kind, x, y, w, h, show } of lenses) {
      if (!show) continue;
      const { bezel, depth, frost, cap, most } = KINDS[kind];
      // A label that has grown is thicker.
      const thick = kind === 'edge' ? h / 27 : 1;
      const to = [W / 2 - x - w / 2, H / 2 - y - h / 2];
      const far = Math.hypot(to[0], to[1]) || 1;
      glass.set({
        box: [x - 50, y - 40, w + 100, h + 100],
        rect: [x, y, w, h],
        light: [to[0] / far, to[1] / far],
        r: Math.min(kind === 'edge' ? Infinity : 22, h / 2),
        bezel: Math.min(bezel * thick, h / 2),
        depth: depth * thick,
        frost,
        cap,
        most,
        show,
      });
      paint();
    }
    sweep();
    return waits;
  }

  return { draw, clear, lit: () => (stale = true), forget };
}

/** "rgb(1, 2, 3)" as the shader wants it. */
const rgb = (colour: string) => colour.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255);

/**
 * Everything on a tile that is not its image: names, the sign on the middle, rings, cards, outlines. Painted from what the page
 * shows, so nothing is missing behind the glass. Null when there is nothing.
 */
function draught(node: HTMLElement, name: boolean) {
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  const pad = w * PAD;
  const picture = document.createElement('canvas');
  picture.width = Math.round(w + 2 * pad);
  picture.height = Math.round(h + 2 * pad);
  const x = picture.getContext('2d')!;
  x.translate(pad, pad);
  const own = node.getBoundingClientRect();
  const k = own.width / w;
  const at = (r: DOMRect) => [(r.left - own.left) / k, (r.top - own.top) / k, r.width / k, r.height / k];
  let any = false;
  function paint(el: Element) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return;
    if (el.matches('.art:not(.captioned, .plain), img')) return;
    // Under the pointer the name with the year takes the place of the title.
    if (el.matches(name ? 'button.tile .title' : '.caption')) return;
    const [left, top, width, height] = at(el.getBoundingClientRect());
    const line = parseFloat(s.borderTopWidth) || 0;
    const corner = el === node ? w * ROUND : Math.min(parseFloat(s.borderTopLeftRadius) || 0, width / 2, height / 2);
    x.save();
    x.beginPath();
    x.roundRect(left + line / 2, top + line / 2, Math.max(width - line, 0), Math.max(height - line, 0), corner);
    // The shader draws an image and a colour tile itself.
    if (!el.matches('.art, button.tile') && !/^rgba\(.*, 0\)$/.test(s.backgroundColor)) {
      x.fillStyle = s.backgroundColor;
      x.fill();
      any = true;
    }
    if (line) {
      x.setLineDash(s.borderTopStyle === 'dashed' ? [4, 3] : []);
      x.strokeStyle = s.borderTopColor;
      x.lineWidth = line;
      x.stroke();
      any = true;
    }
    // The dark under a title, as in the style sheet.
    const shade = el.matches('.captioned') ? [0.4, 1, 0.8] : el.matches('.caption span') ? [0, 0.55, 0.85] : null;
    if (shade) {
      const [from, to, dark] = shade;
      const g = x.createLinearGradient(0, top + height * from, 0, top + height * to);
      g.addColorStop(0, 'rgb(0 0 0 / 0)');
      g.addColorStop(1, `rgb(0 0 0 / ${dark})`);
      x.fillStyle = g;
      x.fill();
      any = true;
    }
    if (el !== node && s.overflowY !== 'visible') x.clip();
    for (const child of el.childNodes) {
      if (child instanceof Element) paint(child);
      else if (child instanceof Text) {
        x.fillStyle = s.color;
        x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        x.textBaseline = 'middle';
        for (const word of child.data.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(child, word.index);
          range.setEnd(child, word.index + word[0].length);
          const [a, b, , d] = at(range.getBoundingClientRect());
          x.fillText(word[0], a, b + d / 2 + d * 0.03);
          any = true;
        }
      }
    }
    x.restore();
  }
  paint(node);
  if (node.matches('.anchor')) {
    x.strokeStyle = getComputedStyle(node, '::after').borderTopColor;
    x.lineWidth = 2;
    x.beginPath();
    x.roundRect(-5, -5, w + 10, h + 10, w * ROUND + 6);
    x.stroke();
    any = true;
  }
  return any ? picture : null;
}
