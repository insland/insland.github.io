/* =========================================================================
   Quiet — controlled-luminance particle + crisp wireframe skeleton engine

   Desktop budget: 15000 inner + 15000 outer + 1400 core + 1200 stage dust,
   plus 4800 shared full-screen parallax stardust points. Fine soft-edge
   discs, restrained additive alpha and subtle bloom keep geometry readable
   with clear dark lanes — never a blown-out white slab or foggy blob.
   Layer 0  star dust      dim parallax points
   Layer 1  outer halo     deep blue / muted gold thick rings & star envelope
   Layer 2  inner spiral   cyan-white / ice-blue 3D spiral arms & shells
   Layer 3  warm core      compact platinum/gold core
   Layer 4  skeleton       morphing crisp 3D linework for structured chapters

   All three nebula layers share 11 unique chapter morph targets (SHAPE_NAMES)
   plus a per-particle `aPath` parameter driving travelling light pulses on
   chapter 2 (capsule) and chapter 3 (7-node star network). The WebGL canvas
   is one fixed full-screen layer at z-index 0 with a soft left attenuation
   mask, shared seamlessly by every chapter. Pointer input adds soft
   radial+tangential liquid diffusion with damped return — never a black hole.
   ========================================================================= */

const THREE_LOCAL = new URL('js/vendor/three.module.js', document.baseURI).href;
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
async function loadThree() {
  try { return await import(THREE_LOCAL); }
  catch (e) { return await import(THREE_CDN); }
}

/* Real bloom post-processing (local vendor first, CDN fallback, graceful none).
   Bloom gives genuine luminous volume without piling raw white alpha. */
const POST_LOCAL = new URL('js/vendor/postprocessing/', document.baseURI).href;
const POST_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/';
async function loadBloom() {
  for (const base of [POST_LOCAL, POST_CDN]) {
    try {
      const [ec, rp, ub, sp] = await Promise.all([
        import(base + 'EffectComposer.js'),
        import(base + 'RenderPass.js'),
        import(base + 'UnrealBloomPass.js'),
        import(base + 'ShaderPass.js')
      ]);
      if (ec.EffectComposer && rp.RenderPass && ub.UnrealBloomPass && sp.ShaderPass) {
        return {
          EffectComposer: ec.EffectComposer, RenderPass: rp.RenderPass,
          UnrealBloomPass: ub.UnrealBloomPass, ShaderPass: sp.ShaderPass
        };
      }
    } catch (e) { /* try next source */ }
  }
  return null;
}

const spaceCanvas = document.getElementById('space-canvas');
const starCanvas = document.getElementById('star-canvas');
const chapters = Array.from(document.querySelectorAll('.chapter'));
const tagsWrap = document.getElementById('galaxy-tags');
const tagGroups = tagsWrap ? Array.from(tagsWrap.querySelectorAll('.chapter-tags')) : [];
const nodeLabels = document.getElementById('node-labels');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const SHAPE_NAMES = [
  'volumetric spiral nebula',      // 0  首页
  '3D concentric orbital disc',    // 1  初衷
  'centered prompt capsule',       // 2  所见 / 一句话开始
  'CatmullRom 7-node chain + galaxy', // 3  思绪链
  'galaxy tunnel vortex',          // 4  光影 / 片段
  'expanding spiral music galaxy', // 5  音乐
  'deep galaxy band + meteors',    // 6  所闻
  'film reel particle arc',        // 7  影视记录
  'dynamic time hourglass',        // 8  归档
  'open book + layered pages',     // 9  阅读
  'Past Present Future typography' // 10 关于
];
const SHAPE_COUNT = SHAPE_NAMES.length;
const CHAPTER_COUNT = Math.max(chapters.length, SHAPE_COUNT);

/* ---------------- Per-chapter parameters (smoothly lerped) ---------------- */
const OFF_X     = [1.55, 1.72, 0.00, 1.60, 1.55, 1.90, 0.00, 1.60, 2.10, 0.00, 0.00];
const OFF_Y     = [0.00, 0.02, 0.00, -0.10, 0.00, 0.04, -0.98, 0.00, 0.00, -1.45, 0.72];
const SCALE     = [0.78, 0.80, 0.72, 0.763, 0.662, 0.94, 0.662, 0.605, 0.922, 0.62, 0.662];
/* Reference 万模归一 disc: positive X tilt puts the near rim at the bottom
   and the far rim at the top (下面近、上面远). */
const ROT_X     = [-0.16, 0.58, 0.00, 0.00, 0.00, -0.84, -0.12, -0.18, -0.10, -0.48, 0.04];
const ROT_Y     = [0.14, 0.06, 0.00, 0.00, 0.00, 0.00, 0.08, 0.00, 0.10, 0.18, 0.00];
const OPACITY   = [1.00, 1.00, 0.92, 0.80, 0.82, 0.96, 0.80, 0.28, 0.86, 0.84, 0.98];
const DENSITY   = [1.00, 1.00, 0.96, 0.94, 0.88, 0.94, 0.76, 0.24, 0.92, 0.64, 0.98];
const SPIN_Y    = [0.000, 0.000, 0.000, 0.000, 0.014, 0.000, 0.002, 0.000, 0.010, 0.003, 0.000];
const SPIN_Z    = [0.002, 0.000, 0.000, 0.000, 0.002, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000];
const FLOW_AMP  = [0.003, 0.002, 0.000, 0.000, 0.004, 0.000, 0.001, 0.000, 0.000, 0.000, 0.000];
const BREATH    = [0.14, 0.10, 0.03, 0.00, 0.16, 0.04, 0.03, 0.00, 0.04, 0.02, 0.02];
const CORE_GLOW = [0.52, 0.54, 0.01, 0.02, 0.02, 0.05, 0.00, 0.00, 0.05, 0.04, 0.10];
const BLOOM_STRENGTH = [0.36, 0.38, 0.20, 0.07, 0.18, 0.16, 0.18, 0.00, 0.12, 0.15, 0.22];
const SKELETON       = [0.00, 0.00, 0.00, 0.40, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const HERO_TINT      = [1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const CORE_X    = [-0.12, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const CORE_Y    = [0.06, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const VOID      = [0.00, 0.00, 0.00, 0.00, 0.62, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const VOID_SIZE = [0.38, 0.38, 0.38, 0.38, 0.34, 0.38, 0.38, 0.38, 0.38, 0.38, 0.38];
const TILT_TINT = [0.00, 0.16, 0.35, 0.70, 0.20, 0.22, 0.55, 0.40, 0.20, 0.18, 0.10];
const WAVE_TINT = [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const MUSIC_TINT = [0.00, 0.00, 0.00, 0.00, 0.00, 0.95, 0.00, 0.00, 0.00, 0.00, 0.00];
const BOOK_TINT  = [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.85, 0.00];
const ORBIT_TINT = [0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const CHAIN_TINT = [0.00, 0.00, 0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const FUNNEL_TINT = [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 1.00, 0.00, 0.00];
const CLOSING_TINT = [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 1.00];
const TUNNEL_TINT  = [0.00, 0.00, 0.00, 0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00];
const SOUND_TINT   = [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.95, 0.00, 0.00, 0.00, 0.00];

/* Chapter-specific capsule orbits in viewport %, arranged around the
   sculpture / nodes and kept clear of the centre highlight + right nav */
const TAG_ORBIT = [
  [70, 50, 23, 40, -0.35], // 0  首页 — perimeter of the right-hand galaxy
  [70, 50, 27, 42, -0.45], // 1  初衷 — outside the orbital ring bands
  [50, 56, 33, 31, -0.2],  // 2  一句话开始 — around the centred capsule
  [50, 50, 32, 30,  0.0],  // 3  思绪链 — ambient (node labels lead here)
  [69, 50, 18, 30,  0.6],  // 4  光影 — around the tunnel vortex
  [70, 50, 19, 30, -0.5],  // 5  音乐 — ring spectrum
  [50, 60, 33, 26,  0.4],  // 6  所闻 — wave envelope
  [30, 50, 19, 29, -0.8],  // 7  记录 — left viewfinder (copy is on the right)
  [50, 50, 35, 31,  0.2],  // 8  归档 — hourglass field
  [50, 50, 33, 30, -0.3],  // 9  阅读 — open book
  [70, 50, 19, 30,  0.5]   // 10 关于 — double-arc constellation
];
const GOLDEN_ANGLE = 2.39996323;
function tagPosition(chapter, index) {
  const o = TAG_ORBIT[chapter % TAG_ORBIT.length];
  /* Chapters 0/1: evenly spaced outside the ring bands, no overlap, no centre */
  if (chapter === 0 || chapter === 1) {
    const n = chapter === 0 ? 9 : 8;
    const ang = o[4] + (index / n) * Math.PI * 2;
    const rx = chapter === 0 ? 22 : 26;
    const ry = chapter === 0 ? 38 : 41;
    return [Math.max(48, Math.min(90, o[0] + Math.cos(ang) * rx)),
            Math.max(11, Math.min(89, o[1] + Math.sin(ang) * ry))];
  }
  const ang = o[4] + index * GOLDEN_ANGLE + chapter * 0.37;
  const rad = 0.84 + (index % 3) * 0.11;
  let x = o[0] + Math.cos(ang) * o[2] * rad;
  let y = o[1] + Math.sin(ang) * o[3] * rad;
  return [Math.max(11, Math.min(84, x)), Math.max(13, Math.min(87, y))];
}
window.__quietTagPosition = tagPosition;

/* Reference 首页 / 万模归一 chips: 3D world anchors bound to the same
   differential spin and group transform as the particle sculpture, so the
   capsules orbit with the particles (depth-scaled, far side dimmed). */
const TAG_ANCHORS = [[], []];
(function initTagAnchors() {
  const n0 = 9, n1 = 8;
  for (let k = 0; k < n0; k++) {
    const y = 1 - (k / (n0 - 1)) * 2;
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    const ang = k * GOLDEN_ANGLE + 0.4;
    const R = 2.30 + (k % 3) * 0.22;
    TAG_ANCHORS[0].push([Math.cos(ang) * s * R, y * R * 0.62, Math.sin(ang) * s * R]);
  }
  for (let k = 0; k < n1; k++) {
    const R = [1.78, 2.38, 2.98, 3.46][k % 4];
    const ang = k * GOLDEN_ANGLE + 0.35;
    TAG_ANCHORS[1].push([Math.cos(ang) * R, 0.05 + (k % 2) * 0.06, Math.sin(ang) * R]);
  }
})();

/* --------------------------------- Shaders -------------------------------- */
const VERTEX_SHADER = `
  attribute vec3 aTarget;
  attribute vec3 aResidual;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aSeed;
  attribute float aTone;
  attribute float aPath;
  attribute float aPathTarget;
  attribute vec3  aCol;
  attribute vec3  aColTarget;
  attribute float aBright;
  attribute float aBrightTarget;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAspect;
  uniform float uMorph;
  uniform float uMorphFlow;    // organic transition energy, peaks mid-morph
  uniform float uResidual;     // decaying carry-over from the previous shape
  uniform float uLayer;        // 0 dust · 1 outer halo · 2 inner spiral · 3 warm core
  uniform float uOpacity;
  uniform float uSizeFactor;
  uniform float uPushScale;
  uniform float uSpinY;
  uniform float uSpinZ;
  uniform float uHeroSpin;     // smoothly integrated differential self-rotation (home orb)
  uniform float uOrbitSpin;    // smoothly integrated differential spin (reference disc)
  uniform float uLightGain;    // user light-tone control (0.6..1.5)
  uniform float uWarmth;       // user colour-temperature control (-1 cool .. +1 warm)
  uniform float uFlowAmp;
  uniform float uBreath;
  uniform float uVoid;
  uniform float uVoidSize;
  uniform float uCoreGlow;
  uniform float uTiltTint;
  uniform float uWaveTint;
  uniform float uMusicTint;
  uniform float uBookTint;
  uniform float uBookFlip;
  uniform float uBookScatter;
  uniform float uOrbitTint;
  uniform float uChainTint;
  uniform float uFunnelTint;
  uniform float uClosingTint;
  uniform float uClosingHover;
  uniform float uClosingZone;
  uniform float uTunnelTint;
  uniform float uTunnelP;
  uniform float uSoundTint;
  uniform float uCapsuleTint;
  uniform float uHeroTint;
  uniform vec3  uCapsuleRing;   // xy = send-ring centre in world space, z = radius
  uniform vec2  uCorePos;
  uniform vec2  uMouseNdc;
  uniform vec2  uTrail0;
  uniform vec2  uTrail1;
  uniform float uPush;
  uniform float uTrailPush0;
  uniform float uTrailPush1;

  varying vec3  vColor;
  varying float vAlpha;
  varying float vSeed;

  /* Silky local fluid diffusion following the cursor: broad Gaussian radial
     expansion + tangential swirl + fine travelling ripple, damped back to
     rest with no persistent swipe trail and no hard punched-out hole. */
  vec2 liquidField(vec2 ndc, vec2 center, float strength) {
    vec2 d = (ndc - center) * vec2(uAspect, 1.0);
    float dist = length(d);
    float fall = exp(-dist * dist * 14.0) * strength;
    vec2 dir = d / max(dist, 0.001);
    vec2 swirl = vec2(-dir.y, dir.x);
    float ripple = sin(dist * 24.0 - uTime * 2.8) * exp(-dist * 6.5) * strength;
    vec2 v = dir * (fall * 0.032 + ripple * 0.003)
           + swirl * (fall * 0.036 + ripple * 0.004);
    return v / vec2(uAspect, 1.0);
  }

  void main() {
    vec3 pos = mix(position, aTarget, uMorph);
    float pathT = mix(aPath, aPathTarget, uMorph);
    float ph = aSeed * 6.2831853;
    float free = 1.0 - step(0.965, aSeed);

    /* Chain particle roles (declared early so all motion blocks can respect
       the deterministic foreground topology):
       pathT < 0  : low-density elliptical galaxy halo background
       pathT 0..1 : compact node core / tilted ring (chainNode)
       pathT 1..2 : thin luminous connecting stream (chainStream) */
    float chainFg = step(0.0, pathT);
    float chainStream = step(1.0, pathT) * chainFg;
    float chainNode = chainFg * (1.0 - chainStream);
    float chainPath = mix(pathT, fract(pathT - 1.0), chainStream);
    float chainHead = fract(uTime * 0.115);

    /* Unified scroll-driven galaxy fluid: the particle pool interpolates
       currentShape -> nextShape while carrying a decaying residual of the
       previous shape and arcing along a curl-like organic trajectory. */
    if (uLayer > 0.5) {
      pos += aResidual * uResidual * (1.0 - 0.35 * uMorph);
      if (uMorphFlow > 0.001) {
        float mf = uMorphFlow * free;
        vec3 axis = normalize(vec3(sin(ph * 1.7 + 0.4), cos(ph * 2.3), sin(ph * 3.1 + 1.1)));
        float ang = mf * (0.24 + 0.18 * sin(ph * 4.0));
        float ca = cos(ang), sa = sin(ang);
        pos = pos * ca + cross(axis, pos) * sa + axis * dot(axis, pos) * (1.0 - ca);
        vec3 curl = vec3(
          sin(pos.y * 2.2 + uTime * 1.05 + ph),
          cos(pos.z * 2.0 - uTime * 0.90 + ph * 1.3),
          sin(pos.x * 2.1 + uTime * 0.85 + ph * 0.7)
        );
        pos += curl * mf * 0.115;
        /* Fluid dispersion prevents two dense cores from stacking into a slab */
        pos *= 1.0 + mf * 0.32;
      }
    }

    if (uLayer < 0.5) {
      /* Far star dust: slow organic drift, no shape morph */
      pos.x += sin(uTime * 0.075 + ph) * 0.30;
      pos.y += cos(uTime * 0.058 + ph * 0.8) * 0.22;
      pos.z += sin(uTime * 0.045 + ph * 1.3) * 0.16;
    } else {
      /* Deterministic chain foreground: suppress cumulative spin, flow and
         breathing so the 7-node S topology never drifts over long dwell. */
      float calm = 1.0 - uChainTint * chainFg;
      /* Autonomous breathing, slow micro-spin, curl-ish flow */
      pos *= 1.0 + sin(uTime * 0.50 + ph * 0.4) * 0.024 * uBreath * free * calm;
      float sy = uTime * uSpinY * free * calm;
      float cy = cos(sy), sny = sin(sy);
      pos.xz = vec2(pos.x * cy + pos.z * sny, -pos.x * sny + pos.z * cy);
      float sz = uTime * uSpinZ * free * calm;
      float cz = cos(sz), snz = sin(sz);
      pos.xy = vec2(pos.x * cz - pos.y * snz, pos.x * snz + pos.y * cz);
      vec3 flow = vec3(
        sin(uTime * 0.42 + ph + pos.y * 1.4),
        cos(uTime * 0.36 + ph + pos.x * 1.2),
        sin(uTime * 0.30 + ph + pos.z * 1.1)
      ) * uFlowAmp * free * calm;
      pos += flow;
      pos.y += sin(pos.x * 2.1 - uTime * 0.80 + ph * 0.2) * uFlowAmp * 0.32 * free * calm;
      /* Bounded sine hover only: no topology change, no accumulated velocity */
      pos.y += sin(uTime * 0.90 + ph * 2.0) * 0.0045 * uChainTint * chainStream;
      pos.z += cos(uTime * 0.72 + ph * 1.6) * 0.0035 * uChainTint * chainStream;
      /* Reference home orb: continuous differential self-rotation (inner
         sphere faster than the inclined outer dust rings) plus a restrained
         normal-direction breathing ripple — visible motion, fixed topology. */
      if (uHeroTint > 0.001) {
        float hr = length(pos.xz);
        float ha = uHeroSpin * (1.30 / (0.72 + hr * 0.48)) * uHeroTint;
        float hc = cos(ha), hs = sin(ha);
        pos.xz = vec2(pos.x * hc - pos.z * hs, pos.x * hs + pos.z * hc);
        float ripple = sin(pos.x * 1.15 + uTime * 0.42)
                     * sin(pos.y * 1.30 - uTime * 0.34)
                     * sin(pos.z * 1.20 + uTime * 0.28);
        pos += normalize(pos + vec3(1e-4)) * ripple * 0.038 * uHeroTint * free;
      }
      /* Reference accretion disc: calm differential rotation, inner rings
         slightly faster than outer spiral arms. Integrated angle avoids jumps. */
      if (uOrbitTint > 0.001) {
        float dr = length(pos.xz);
        float da = uOrbitSpin * (1.30 / (0.72 + dr * 0.48)) * uOrbitTint;
        float dc = cos(da), ds = sin(da);
        pos.xz = vec2(pos.x * dc - pos.z * ds, pos.x * ds + pos.z * dc);
      }
    }

    /* Music: slow vinyl-plane rotation + subtle soundwave pulse in sync with
       the turntable platter, no competing spiral arms or bright haze. */
    if (uMusicTint > 0.001 && uLayer > 0.5) {
      float mr = length(pos.xy);
      float ma = uTime * 0.055 / (0.52 + mr * 0.48) * uMusicTint;
      float mc = cos(ma), ms = sin(ma);
      pos.xy = vec2(pos.x * mc - pos.y * ms, pos.x * ms + pos.y * mc);
      pos.xy *= 1.0 + 0.006 * sin(uTime * 0.75 - mr * 2.8) * uMusicTint;
    }

    /* Galaxy tunnel: scroll progress + time pull stardust forward along Z
       with a gentle helical swirl toward the dark suction centre. */
    if (uTunnelTint > 0.001 && uLayer > 0.5 && pathT > -0.5) {
      float zSpan = 7.4;
      float tz = mod(pos.z + 5.9 + (uTunnelP * 1.85 + uTime * 0.16) * uTunnelTint, zSpan) - 5.9;
      pos.z = tz;
      float swirl = (0.10 + uTunnelP * 0.45) * uTunnelTint * (1.0 - clamp((tz + 5.9) / zSpan, 0.0, 1.0));
      float sc = cos(swirl), ss = sin(swirl);
      pos.xy = vec2(pos.x * sc - pos.y * ss, pos.x * ss + pos.y * sc);
      pos.xy += vec2(sin(tz * 0.42) * 0.22, cos(tz * 0.35) * 0.12);
    }

    /* Hourglass: upper bulb swirls into the neck; a thin continuous particle
       stream accelerates downward with slight lateral turbulence. */
    if (uFunnelTint > 0.001 && uLayer > 0.5 && pathT >= 0.0) {
      if (pathT < 0.36) {
        float sw = uTime * 0.42 * (0.35 + (0.36 - pathT) * 1.6);
        float cs = cos(sw), sn = sin(sw);
        pos.xz = vec2(pos.x * cs - pos.z * sn, pos.x * sn + pos.z * cs);
      } else if (pathT < 0.56) {
        float fall = fract((pathT - 0.36) / 0.20 + uTime * 0.34 + aSeed * 0.07);
        float accel = pow(fall, 1.45);
        pos.y = 0.10 - accel * 1.24;
        pos.x += sin(pos.y * 8.0 + uTime * 2.8 + ph) * 0.012 * (0.3 + accel);
        pos.z += cos(pos.y * 7.0 - uTime * 2.3 + ph) * 0.010 * (0.3 + accel);
      } else {
        float sw = uTime * 0.09 * (0.4 + 0.6 * sin(uTime * 0.5));
        float cs = cos(sw), sn = sin(sw);
        pos.xz = vec2(pos.x * cs - pos.z * sn, pos.x * sn + pos.z * cs);
      }
    }

    /* Interactive page turn: a bounded 3D curved arc around the spine.
       The turning sheet stays a readable curved page at every angle — never
       collapses into an edge-on white slab. */
    float bookTurn = abs(uBookFlip);
    float bookFade = 1.0;
    if (bookTurn > 0.001 && uLayer > 0.5) {
      float turning = step(0.0, uBookFlip * pos.x);
      float u = clamp(abs(pos.x) / 1.78, 0.0, 1.0);
      float ang = uBookFlip * 1.62 * (0.34 + 0.66 * u) * turning;
      float cb = cos(ang), sb = sin(ang);
      float bend = sin(bookTurn * 3.14159265) * sin(u * 3.14159265) * 0.36 * turning;
      float zz = pos.z + bend;
      vec3 turned = vec3(pos.x * cb + zz * sb, pos.y + sin(bookTurn * 3.14159265) * 0.055 * u * turning,
                         -pos.x * sb + zz * cb);
      pos = mix(pos, turned, turning);
      /* Only a small fraction of particles scatter along the arc and re-converge */
      float scat = step(0.80, aSeed) * uBookScatter * turning;
      pos += vec3(sin(ph * 7.0 + uTime * 2.4), cos(ph * 5.3 - uTime * 2.0), sin(ph * 9.1))
           * (0.034 * scat);
      bookFade = 1.0 - 0.46 * sin(bookTurn * 3.14159265) * turning;
    }

    /* Closing particle typography: breathing dispersion; hovering the English
       letters, Chinese title or quote triggers a wave + scatter/reassemble
       and a travelling gradient scan, then smoothly recovers. */
    if (uClosingTint > 0.001 && uLayer > 0.5 && pathT >= 0.0) {
      float br = (0.004 + 0.004 * sin(uTime * 1.15 + ph)) * uClosingTint;
      float hv = uClosingHover * uClosingTint;
      br += hv * 0.085 * (0.35 + 0.65 * sin(uTime * 2.9 + ph * 3.0));
      pos += vec3(sin(ph * 5.1 + uTime * 0.9), cos(ph * 4.3 - uTime * 0.8), sin(ph * 6.7)) * br;
      pos.y += sin(pos.x * 2.9 - uTime * 4.2) * 0.075 * hv;
      pos.z += cos(pos.x * 2.2 + uTime * 3.4) * 0.065 * hv;
      if (uClosingZone > 1.5) {
        pos.y += sin(pos.x * 4.4 + uTime * 5.0) * 0.045 * hv;
      }
    }

    /* Disc chapters use the in-plane radius (invariant under Y spin) so ring
       colours and dark lanes never warp; hero uses true 3D radius so its
       concentric spherical layers stay clean from pole to pole. */
    float r = mix(length(pos.xy), length(pos.xz), uOrbitTint);
    float rHero = length(pos);
    vec3 white  = vec3(0.96, 0.98, 1.00);
    vec3 warmW  = vec3(1.00, 0.955, 0.835); /* warm platinum */
    vec3 gold   = vec3(1.00, 0.795, 0.435); /* luminous gold */
    vec3 cyan   = vec3(0.72, 0.960, 1.00);  /* bright cyan-white */
    vec3 ice    = vec3(0.32, 0.770, 1.00);  /* bright ice blue */
    vec3 steel  = vec3(0.16, 0.455, 0.940); /* saturated deep blue */
    vec3 violet = vec3(0.09, 0.245, 0.680); /* deep blue halo */
    vec3 col;
    float gapMask = 1.0;
    float depthShade = 0.76 + 0.24 * smoothstep(-1.4, 1.4, pos.z);
    float pulse = 0.0;

    /* Distinct dark lanes between core, spherical body and outer halo /
       concentric ring bands — clear radius boundaries with no foggy merge. */
    if (uOrbitTint > 0.001) {
      /* Five concentric ring lanes at 0.72 / 1.15 / 1.58 / 2.06 / 2.54 */
      float g1 = 1.0 - exp(-pow((r - 0.94) / 0.030, 2.0));
      float g2 = 1.0 - exp(-pow((r - 1.37) / 0.034, 2.0));
      float g3 = 1.0 - exp(-pow((r - 1.82) / 0.038, 2.0));
      float g4 = 1.0 - exp(-pow((r - 2.30) / 0.042, 2.0));
      gapMask = mix(1.0, g1 * g2 * g3 * g4, uOrbitTint * 0.90);
    } else if (uHeroTint > 0.001) {
      /* Clean dark lane between the r=1.45 glowing orb and the r=2.09/2.44 tilted rings */
      float h1 = 1.0 - exp(-pow((rHero - 1.78) / 0.085, 2.0));
      gapMask = mix(1.0, h1, uHeroTint * 0.82);
    }

    /* Compact 7-node star network + CatmullRom luminous stream:
       fixed-phase travelling light pulse and gentle node breathing only. */
    float nodeGlow = 0.0;
    float nodeBreath = 1.0;
    if (uChainTint > 0.001) {
      float dmin = 99.0;
      for (int n = 0; n < 7; n++) {
        float nx = -2.05 + float(n) * (4.10 / 6.0);
        float ny = sin(nx * 1.18) * 0.64;
        vec2 nd = (pos.xy - vec2(nx, ny)) * vec2(1.0, 1.25);
        dmin = min(dmin, length(nd));
      }
      nodeGlow = exp(-dmin * dmin * 145.0) * uChainTint * chainNode;
      /* Whichever node the travelling head passes breathes brighter */
      nodeBreath = 1.0 + uChainTint * chainNode * 0.26
                 * exp(-pow((chainPath - chainHead) * 7.0, 2.0));
    }

    /* Capsule send-ring particles carry path >= 1.0 and rotate continuously */
    float isSendRing = step(1.0, pathT);
    if (uCapsuleTint > 0.001 && isSendRing > 0.5) {
      float ra = uTime * 0.85 * uCapsuleTint;
      vec2 rel = pos.xy - uCapsuleRing.xy;
      float cr = cos(ra), sr = sin(ra);
      pos.xy = uCapsuleRing.xy + vec2(rel.x * cr - rel.y * sr, rel.x * sr + rel.y * cr);
    }
    float pp = fract(pathT);

    /* Hourglass gradient: amber upper bulb, thin cyan-white neck, ice-blue pile */
    vec3 funnelCol = pathT < 0.36
      ? mix(gold * 0.94, warmW, smoothstep(0.04, 0.36, pathT) * 0.35)
      : pathT < 0.56
        ? mix(cyan, ice, smoothstep(0.38, 0.52, pathT) * 0.45)
        : mix(ice, steel * 1.18, smoothstep(0.58, 0.96, pathT));
    vec3 closingCol = mix(mix(gold, warmW, 0.55) * 1.25, warmW, smoothstep(-2.9, -0.95, pos.x));
    closingCol = mix(closingCol, cyan, smoothstep(-0.95, 0.95, pos.x));
    closingCol = mix(closingCol, ice, smoothstep(0.95, 2.9, pos.x));
    /* Closing scan: travelling luminous band across the particle letters */
    float closingScan = uClosingTint * uClosingHover
      * exp(-pow((pos.x - sin(uTime * 1.65) * 2.6) / 0.58, 2.0)) * step(0.0, pathT);

    /* Travelling light pulses along the capsule perimeter / send ring / chain */
    if (uCapsuleTint > 0.001) {
      /* Reference 一句话开始: two bright white-hot stars gliding along the
         top and bottom edges of the blue crystalline particle outline. */
      float b1 = pow(max(0.0, sin(pp * 12.56637 - uTime * 1.25)), 14.0);
      float b2 = pow(max(0.0, sin(pp * 12.56637 + uTime * 0.95 + 3.14159)), 16.0);
      float shimmer = pow(max(0.0, sin(pp * 62.83185 + uTime * 2.4)), 8.0) * 0.42;
      float ringPulse = isSendRing > 0.5
        ? pow(max(0.0, sin(pp * 12.56637 + uTime * 2.2)), 4.0) * 1.20 : 0.0;
      pulse = uCapsuleTint * (b1 * 2.15 + b2 * 1.95 + shimmer + ringPulse);
    } else if (uChainTint > 0.001) {
      /* Reference 智能体: three crisp electric-blue light beads flowing from
         01 to 07 along the whole chain, plus a tight repeating pulse train. */
      float head2 = fract(chainHead + 0.34);
      float head3 = fract(chainHead + 0.67);
      float bead  = exp(-pow((chainPath - chainHead) * 19.0, 2.0));
      float bead2 = exp(-pow((chainPath - head2) * 21.0, 2.0));
      float bead3 = exp(-pow((chainPath - head3) * 21.0, 2.0));
      float train = pow(max(0.0, sin(chainPath * 24.0 - uTime * 3.0)), 12.0);
      pulse = uChainTint * chainFg * (bead * 2.00 + bead2 * 1.35 + bead3 * 1.20
                                    + train * 0.85 * chainStream);
    } else if (uBookTint > 0.001) {
      pulse = uBookTint * pow(max(0.0, sin(pathT * 18.84955 - uTime * 2.2)), 6.0);
    }

    if (uLayer < 0.5) {
      col = mix(vec3(0.26, 0.40, 0.66), vec3(0.70, 0.84, 0.98), aTone * 0.50);
      vAlpha = aAlpha * (0.68 + 0.32 * sin(uTime * 0.60 + ph * 1.7));
    } else if (uLayer < 1.5) {
      /* Outer halo / thick blue & dark-gold ring bands with clear dark gaps */
      col = mix(violet, steel, smoothstep(1.10, 2.25, r));
      float blueRing = exp(-pow((r - 1.65) / 0.115, 2.0));
      float goldRing = exp(-pow((r - 2.05) / 0.105, 2.0));
      col = mix(col, ice * 0.98, blueRing * 0.90);
      col = mix(col, gold * 0.92, goldRing * 0.90);
      col *= depthShade;
      col *= 1.0 + uOrbitTint * 0.24;
      /* Hero outer halo: sparse deep-blue / dark-gold star envelope only */
      if (uHeroTint > 0.001) {
        vec3 haloCol = mix(violet, steel, smoothstep(1.65, 2.25, rHero) * 0.62);
        haloCol = mix(haloCol, gold * 0.70, exp(-pow((rHero - 2.06) / 0.16, 2.0)) * 0.45);
        col = mix(col, haloCol, uHeroTint * 0.94);
      }
      /* Music galaxy: warm gold inner ring -> cyan outer spiral arms -> deep blue rim */
      vec3 musicTone = r < 1.05 ? mix(gold, warmW, smoothstep(0.10, 1.05, r))
                     : r < 1.95 ? mix(cyan, ice, smoothstep(1.05, 1.95, r))
                     : mix(ice, steel * 1.25, smoothstep(1.85, 2.80, r));
      col = mix(col, musicTone * 1.12, uMusicTint * 0.94);
      /* Galaxy tunnel outer dust: deep-blue curved band with faint gold streaks */
      col = mix(col, mix(steel, ice, 0.28 + 0.30 * sin(pos.z * 0.8 + ph)), uTunnelTint * 0.88);
      if (uOrbitTint > 0.001) {
        /* Warm 20% (core + gold ring) · cyan 50% (mid rings) · deep blue 30% */
        vec3 oc = r < 0.75 ? gold * 0.96
                : r < 1.26 ? mix(cyan, warmW, 0.10)
                : r < 1.70 ? mix(cyan, ice, 0.48)
                : mix(ice * 0.90, steel, smoothstep(1.70, 2.35, r));
        oc = mix(oc, gold * 0.66, exp(-pow((r - 2.22) / 0.16, 2.0)) * 0.28);
        col = mix(col, oc, uOrbitTint * 0.96);
      }
      col = mix(col, funnelCol * 0.84, uFunnelTint * 0.94);
      /* Chain background stays deep blue; closing background fades to dim indigo */
      col = mix(col, vec3(0.20, 0.44, 0.92), uChainTint * (1.0 - chainFg) * 0.92);
      col = mix(col, mix(steel * 1.15, violet, 0.35), uClosingTint * (1.0 - step(0.0, pathT)) * 0.90);
      col = mix(col, closingCol * 0.90, uClosingTint * step(0.0, pathT) * 0.96);
      col = mix(col, mix(white, gold, 0.45), closingScan * 0.65);
      float sBand = exp(-pow((pos.y + 0.45 - sin(pos.x * 0.55) * 0.42) / 0.78, 2.0));
      vec3 soundCol = mix(vec3(0.09, 0.20, 0.48), mix(ice, cyan, 0.48) * 1.55, sBand);
      soundCol = mix(soundCol, gold * 1.10,
                     exp(-pow((pos.x + 0.15) / 1.45, 2.0)) * sBand * 0.40);
      col = mix(col, soundCol, uSoundTint * 0.92);
      float twinkle = 0.82 + 0.18 * sin(uTime * 0.85 + ph * 2.3);
      float voidMask = 1.0 - uVoid * (1.0 - smoothstep(uVoidSize * 0.55, uVoidSize, r));
      float falloff = mix(0.70 + 0.30 * exp(-r * r * 0.22), 1.0, uClosingTint);
      float chainBgAlpha = mix(1.0, (1.0 - chainFg) * 0.42 + chainStream * 0.66
                             + chainNode * (0.72 + nodeGlow * 0.08), uChainTint);
      float closingBgAlpha = mix(1.0, mix(0.50, 1.0, step(0.0, pathT)), uClosingTint);
      float soundBand = exp(-pow((pos.y + 0.45 - sin(pos.x * 0.55) * 0.42) / 0.82, 2.0));
      float streamMask = 1.0 - uFunnelTint * 0.48
        * smoothstep(0.34, 0.38, pathT) * (1.0 - smoothstep(0.54, 0.58, pathT));
      vAlpha = aAlpha * uOpacity * twinkle * voidMask * falloff * gapMask * depthShade
             * chainBgAlpha * closingBgAlpha * nodeBreath * streamMask * (1.0 + closingScan * 0.70)
             * mix(1.0, 0.35 + 1.55 * soundBand, uSoundTint)
             * (1.0 - uHeroTint * 0.04)
             * (1.0 + uOrbitTint * 0.48 + uMusicTint * 0.14);
    } else if (uLayer < 2.5) {
      /* Inner spiral arms / shell: bright cyan-white to ice blue, warm only at core */
      float warmCore = exp(-pow(r / 0.20, 2.0));
      col = mix(cyan, ice, smoothstep(0.42, 1.35, r));
      col = mix(col, steel, smoothstep(1.35, 2.05, r));
      col = mix(col, mix(warmW, gold, 0.30), warmCore * 0.72);
      float blueRing = exp(-pow((r - 1.65) / 0.090, 2.0));
      float goldRing = exp(-pow((r - 2.05) / 0.080, 2.0));
      col = mix(col, cyan, blueRing * 0.85);
      col = mix(col, gold, goldRing * 0.85);
      /* Hero middle layer: regular cyan-white / ice-blue spherical body;
         beyond the dark gap it recedes into the dim outer halo palette. */
      col = mix(col, mix(cyan, ice, smoothstep(0.42, 1.34, rHero)), uHeroTint * 0.86);
      col = mix(col, mix(steel, violet, 0.45), uHeroTint * smoothstep(1.40, 1.72, rHero) * 0.85);
      col = mix(col, warmW, uHeroTint * exp(-pow(rHero / 0.24, 2.0)) * 0.42);
      col *= depthShade;
      col *= 1.0 + uOrbitTint * 0.20;
      if (uOrbitTint > 0.001) {
        /* Warm 20% (core + gold ring) · cyan 50% (mid rings) · deep blue 30% */
        vec3 oc = r < 0.26 ? warmW
                : r < 0.75 ? mix(warmW, gold, smoothstep(0.28, 0.75, r))
                : r < 1.26 ? mix(cyan, ice, 0.18)
                : r < 1.70 ? mix(cyan, ice, 0.52)
                : mix(ice, steel, smoothstep(1.70, 2.32, r));
        col = mix(col, oc, uOrbitTint * 0.98);
      }
      col = mix(col, funnelCol, uFunnelTint * 0.96);
      /* Music inner spiral: gold nucleus & inner ring, cyan-white outer arms */
      vec3 musicTone = r < 0.85 ? mix(warmW, gold, smoothstep(0.08, 0.85, r))
                     : mix(cyan, ice, smoothstep(0.85, 2.35, r));
      col = mix(col, musicTone * 1.10, uMusicTint * 0.96);
      col = mix(col, mix(ice, cyan, 0.45 + 0.35 * sin(pos.z * 0.7)), uTunnelTint * 0.86);
      float sBand2 = exp(-pow((pos.y + 0.45 - sin(pos.x * 0.55) * 0.42) / 0.78, 2.0));
      vec3 soundCol2 = mix(vec3(0.09, 0.22, 0.52), mix(cyan, ice, 0.42) * 1.55, sBand2);
      soundCol2 = mix(soundCol2, gold * 1.10,
                      exp(-pow((pos.x + 0.15) / 1.45, 2.0)) * sBand2 * 0.42);
      col = mix(col, soundCol2, uSoundTint * 0.94);
      /* Open book: subtle cool page sheets, bright thin borders & warm spine */
      col = mix(col, mix(cyan, ice, 0.38), uBookTint * (1.0 - smoothstep(0.20, 0.42, pathT)) * 0.50);
      col = mix(col, gold * 0.82, uBookTint * smoothstep(0.42, 0.62, pathT) * (1.0 - smoothstep(0.88, 0.96, pathT)) * 0.72);
      col = mix(col, warmW, uBookTint * smoothstep(0.90, 0.98, pathT) * 0.70);
      col = mix(col, warmW, clamp(pulse, 0.0, 1.0) * 0.32);
      col = mix(col, mix(ice, cyan, 0.5), uTiltTint * (0.08 + aTone * 0.12));
      /* Crisp CatmullRom blue stream, compact node cores, dim spiral background */
      col = mix(col, vec3(0.20, 0.44, 0.92), uChainTint * (1.0 - chainFg) * 0.94);
      col = mix(col, mix(cyan, ice, 0.48), uChainTint * chainStream * (1.0 - nodeGlow) * 0.96);
      col = mix(col, mix(warmW, white, 0.55), uChainTint * chainNode * 0.85);
      col = mix(col, mix(white, warmW, 0.42), nodeGlow * 0.28);
      col = mix(col, mix(ice, white, 0.28), clamp(pulse, 0.0, 1.0) * uChainTint * 0.42);
      /* Capsule thin cyan-blue outline + travelling warm/cyan light streaks */
      col = mix(col, mix(ice, cyan, 0.42), uCapsuleTint * 0.92);
      col = mix(col, mix(white, warmW, 0.42), clamp(pulse, 0.0, 1.0) * 0.94);
      col = mix(col, closingCol, uClosingTint * step(0.0, pathT) * 0.96);
      col = mix(col, mix(steel * 1.15, violet, 0.32), uClosingTint * (1.0 - step(0.0, pathT)) * 0.92);
      col = mix(col, mix(white, gold, 0.30), closingScan * 0.80);
      float twinkle = 0.84 + 0.16 * sin(uTime * 1.35 + ph * 3.1);
      float voidMask = 1.0 - uVoid * (1.0 - smoothstep(uVoidSize * 0.58, uVoidSize, r));
      float chainAlpha = mix(1.0, (1.0 - chainFg) * 0.40 + chainStream * 0.72
                           + chainNode * (0.74 + nodeGlow * 0.08), uChainTint);
      float closingAlpha = mix(1.0, mix(0.46, 1.0, step(0.0, pathT)), uClosingTint);
      float bookFill = mix(1.0, 0.58 + 0.42 * smoothstep(0.40, 0.62, pathT), uBookTint);
      float capsulePulse = 1.0 + clamp(pulse, 0.0, 2.4) * 2.30 + isSendRing * uCapsuleTint * 1.20;
      float alphaGain = mix(1.0 + clamp(pulse, 0.0, 1.6) * (0.60 - uChainTint * 0.42), capsulePulse, uCapsuleTint);
      float soundBand2 = exp(-pow((pos.y + 0.45 - sin(pos.x * 0.55) * 0.42) / 0.82, 2.0));
      float streamMask2 = 1.0 - uFunnelTint * 0.24
        * smoothstep(0.34, 0.38, pathT) * (1.0 - smoothstep(0.54, 0.58, pathT));
      float heroBody = uHeroTint * (1.0 - smoothstep(1.42, 1.78, rHero));
      float heroHalo = uHeroTint * smoothstep(1.42, 1.78, rHero);
      vAlpha = aAlpha * uOpacity * twinkle * voidMask * gapMask * depthShade
             * chainAlpha * nodeBreath * alphaGain * bookFill * bookFade * streamMask2
             * mix(1.0, 0.30 + 1.75 * soundBand2, uSoundTint)
             * closingAlpha * (1.0 + closingScan * 0.85) * mix(1.0, 0.78, uCapsuleTint)
             * (1.0 + heroBody * 0.85 + heroHalo * 0.30 + uOrbitTint * 0.78 + uBookTint * 0.30)
             * (1.0 + uMusicTint * 0.02);
    } else {
      /* Small warm platinum / gold core: luminous, never a white slab */
      col = mix(warmW, gold, 0.25 + aTone * 0.58);
      col = mix(col, mix(gold, warmW, 0.24), (uHeroTint + uOrbitTint) * 0.82);
      col = mix(col, gold, uMorphFlow * 0.48);
      col = mix(col, cyan, uChainTint * 0.30 + uCapsuleTint * pulse * 0.45);
      col = mix(col, funnelCol, uFunnelTint * 0.82);
      col = mix(col, closingCol, uClosingTint * step(0.0, pathT) * 0.90);
      col = mix(col, mix(white, gold, 0.30), closingScan * 0.75);
      float twinkle = 0.78 + 0.22 * sin(uTime * 1.70 + ph * 4.0);
      float coreMask = mix(1.0, mix(0.35, 1.0, step(0.0, pathT)), uClosingTint)
                     * mix(1.0, (1.0 - chainFg) * 0.06 + chainStream * 0.10 + chainNode * 0.24, uChainTint);
      vAlpha = aAlpha * uOpacity * twinkle * coreMask * bookFade
             * (0.62 + clamp(pulse, 0.0, 1.0) * 0.90 + closingScan * 0.60);
    }

    /* Per-particle reference palette: exact colour + intensity authored by
       each shape builder (aBright < 0 keeps the legacy chapter palette). */
    vec3 exCol = mix(aCol, aColTarget, uMorph);
    float exB = mix(aBright, aBrightTarget, uMorph);
    float exact = smoothstep(-0.05, 0.05, exB);
    col = mix(col, exCol, exact);
    /* Reference-grade crisp luminosity for the hero orb and accretion disc:
       restrained so the dark negative space and fine grains stay visible. */
    col *= 1.0 + uHeroTint * 0.46 + uOrbitTint * 0.41;
    vAlpha *= 1.0 + uHeroTint * 0.26 + uOrbitTint * 0.23;
    /* Travelling pulse / hover scan stay luminous with exact per-particle palette */
    col = mix(col, mix(vec3(0.96, 0.98, 1.00), vec3(0.45, 0.86, 1.00), 0.38),
              clamp(pulse, 0.0, 1.0) * uChainTint * chainFg * 0.38);
    col += vec3(0.24, 0.72, 1.00) * clamp(pulse, 0.0, 1.6) * uChainTint * chainFg * 0.24;
    col = mix(col, mix(vec3(0.96, 0.98, 1.00), vec3(1.00, 0.80, 0.46), 0.30), closingScan * 0.70);
    vAlpha *= mix(1.0, clamp(exB, 0.0, 1.85), exact);
    vAlpha *= 1.0 + clamp(pulse, 0.0, 2.0) * uChainTint * chainFg * 0.32;
    vAlpha *= 1.0 + uMorphFlow * (uLayer > 2.5 ? -0.92 : -0.30);

    /* User light tone & colour temperature (applies to every particle layer) */
    float wm = clamp(uWarmth, -1.0, 1.0);
    vec3 toneTint = wm >= 0.0
      ? mix(vec3(1.0), vec3(1.28, 0.96, 0.68), wm)
      : mix(vec3(1.0), vec3(0.70, 0.92, 1.26), -wm);
    col *= toneTint * uLightGain;
    vAlpha *= clamp(0.72 + 0.28 * uLightGain, 0.50, 1.20);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vec4 clip = projectionMatrix * mvPosition;
    vec2 ndc = clip.xy / max(0.001, clip.w);

    vec2 disp = liquidField(ndc, uMouseNdc, uPush);
    clip.xy += disp * clip.w * uPushScale;
    gl_Position = clip;
    /* Fine star-dust aura around the cursor: silky, bound, never a bright blob */
    float cursorD = length((ndc - uMouseNdc) * vec2(uAspect, 1.0));
    float cursorAura = exp(-cursorD * cursorD * 18.0) * uPush;
    vAlpha *= 1.0 + cursorAura * 0.42;
    col += vec3(0.20, 0.62, 1.00) * cursorAura * 0.14;

    /* sizeAttenuation: near particles larger, far particles smaller; fine discs */
    gl_PointSize = aSize * uSizeFactor * mix(1.0, 0.94, uCapsuleTint)
                 * (1.0 + max(uHeroTint, uOrbitTint) * 0.02
                    + (1.0 - max(uHeroTint, uOrbitTint)) * 0.22
                    + uChainTint * 0.12 + uMusicTint * 0.04 + uMorphFlow * 0.14)
                 * mix(1.0, clamp(exB, 0.55, 1.30), exact)
                 * (1.0 + clamp(pulse, 0.0, 1.8) * uChainTint * chainFg * 0.25)
                 / max(0.6, -mvPosition.z) * uPixelRatio;
    vColor = col;
    vSeed = aSeed;
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uDisperse;
  uniform float uTime;

  varying vec3  vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord;
    float center = texture2D(uTexture, uv).a;
    if (center < 0.004) discard;

    /* Chromatic micro-offset at the soft rim + per-particle breathing */
    float o = 0.010 + 0.010 * sin(uTime * 1.5 + vSeed * 24.0);
    float aR = texture2D(uTexture, uv + vec2(o * uDisperse, 0.0)).a;
    float aB = texture2D(uTexture, uv - vec2(o * uDisperse, 0.0)).a;
    vec3 mask = clamp(vec3(aR / max(center, 0.001), 1.0, aB / max(center, 0.001)), 0.62, 1.42);
    vec3 col = vColor * mix(vec3(1.0), mask, uDisperse);

    float twinkle = 1.0 - uDisperse * (0.14 - 0.14 * sin(uTime * 1.9 + vSeed * 37.0));
    float alpha = center * vAlpha * twinkle;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const SKELETON_VERTEX_SHADER = `
  attribute vec3 aTarget;
  attribute float aTone;
  attribute float aToneTarget;
  uniform float uMorph;
  uniform float uWeight;
  uniform float uOpacity;
  uniform float uBookFlip;
  varying float vAlpha;
  varying float vTone;
  void main() {
    vec3 p = mix(position, aTarget, uMorph);
    float bt = abs(uBookFlip);
    float fade = 1.0;
    if (bt > 0.001) {
      float turning = step(0.0, uBookFlip * p.x);
      float u = clamp(abs(p.x) / 1.78, 0.0, 1.0);
      float ang = uBookFlip * 1.62 * (0.34 + 0.66 * u) * turning;
      float cb = cos(ang), sb = sin(ang);
      float bend = sin(bt * 3.14159265) * sin(u * 3.14159265) * 0.36 * turning;
      float zz = p.z + bend;
      vec3 turned = vec3(p.x * cb + zz * sb, p.y + sin(bt * 3.14159265) * 0.055 * u * turning,
                         -p.x * sb + zz * cb);
      p = mix(p, turned, turning);
      fade = 1.0 - 0.50 * sin(bt * 3.14159265) * turning;
    }
    float tone = mix(aTone, aToneTarget, uMorph);
    vTone = max(0.0, tone);
    vAlpha = step(0.0, tone) * uWeight * uOpacity * fade;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const SKELETON_FRAGMENT_SHADER = `
  varying float vAlpha;
  varying float vTone;
  void main() {
    if (vAlpha < 0.01) discard;
    vec3 blue = vec3(0.14, 0.50, 1.00);
    vec3 cyan = vec3(0.55, 0.92, 1.00);
    vec3 gold = vec3(1.00, 0.82, 0.46);
    vec3 col = vTone < 0.5
      ? mix(blue, cyan, clamp(vTone * 2.0, 0.0, 1.0))
      : mix(cyan, gold, clamp((vTone - 0.5) * 2.0, 0.0, 1.0));
    gl_FragColor = vec4(col, vAlpha);
  }
`;

if (chapters.length) {
  let THREE = null;
  let renderer = null, scene = null, camera = null;
  let dustGroup = null, nebGroup = null, outerGroup = null, innerGroup = null, coreGroup = null;
  let dustGeo = null, coreGeo = null;
  let layers = [];           // { geo, shapes, uniforms, key }
  let materials = [], textures = [], glowSprites = [];
  let COMMON = null, DUST_U = null, OUTER_U = null, INNER_U = null, CORE_U = null;
  let intersectionObserver = null, resizeObserver = null;

  let rafId = 0, running = false, inView = true, lastTime = 0;
  let composer = null, bloomPass = null;
  let skeletonGeo = null, skeletonMat = null, skeletonShapes = null, skeletonIdx = -1;
  let nebCount = 15000, dustCount = 3000, coreCount = 3500;
  let pixelRatio = 1, perfFactor = 1, isMobile = false;
  let fpsFrames = 0, fpsWindowStart = 0, slowWindows = 0;

  let targetProgress = 0, smoothProgress = 0, progressVel = 0;
  let currentIdx = -1;

  const mouse = { x: 0, y: 0 };
  const pointerNdc = { x: 0, y: 0 };
  const smoothNdc = { x: 0, y: 0 };
  const trail = [{ x: 0, y: 0, strength: 0 }, { x: 0, y: 0, strength: 0 }];
  let pointerSpeed = 0, scrollImpulse = 0, push = 0, pushVel = 0, hoverEnergy = 0;
  let heroSpin = 0, orbitSpin = 0;
  let lastPointerAt = 0, lastTrailAt = 0, pointerInsideStage = false;

  /* ------------------- Shared full-screen parallax stardust -------------------
     ~4800 micro particles in 3 cached depth planes, continuously drifting
     behind every chapter (no per-chapter background swap). */
  let starCtx = null, starWidth = 0, starHeight = 0;
  let starLayers = [], twinkleStars = [];
  const STAR_PAD = 72;

  function buildStars() {
    if (!starCanvas) return;
    starCtx = starCanvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    starWidth = Math.max(1, window.innerWidth);
    starHeight = Math.max(1, window.innerHeight);
    starCanvas.width = Math.round(starWidth * dpr);
    starCanvas.height = Math.round(starHeight * dpr);
    starCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const perLayer = starWidth < 768 ? 900 : 1600;
    const palette = ['#dbeafe', '#bae6fd', '#a5f3fc', '#93c5fd', '#f5d08a', '#7fa8e8'];
    starLayers = [];
    twinkleStars = [];
    for (let l = 0; l < 3; l++) {
      const w = starWidth + STAR_PAD * 2, h = starHeight + STAR_PAD * 2;
      const off = document.createElement('canvas');
      off.width = Math.round(w * dpr);
      off.height = Math.round(h * dpr);
      const c = off.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < perLayer; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const r = (0.28 + Math.pow(Math.random(), 2.2) * 0.78) * (0.75 + l * 0.16);
        const alpha = (0.10 + Math.random() * 0.24) * (0.70 + l * 0.15);
        c.fillStyle = palette[Math.floor(Math.random() * palette.length)];
        c.globalAlpha = alpha;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      starLayers.push({ canvas: off, w: w, h: h, depth: 0.25 + l * 0.32, drift: 0.7 + l * 0.6 });
    }
    const twinkleCount = starWidth < 768 ? 30 : 70;
    for (let i = 0; i < twinkleCount; i++) {
      twinkleStars.push({
        x: Math.random() * starWidth, y: Math.random() * starHeight,
        r: 0.8 + Math.random() * 1.1, alpha: 0.16 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2, depth: 0.4 + Math.random() * 0.6,
        drift: 0.8 + Math.random() * 1.4,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function renderStars(now) {
    if (!starCtx || !starLayers.length) return;
    const app = window.__quietAppearance || {};
    if (starCanvas) {
      starCanvas.style.opacity = clamp(typeof app.light === 'number' ? 0.55 + app.light * 0.45 : 1, 0.35, 1.25).toFixed(3);
    }
    starCtx.clearRect(0, 0, starWidth, starHeight);
    const t = now * 0.001;
    const ox = mouse.x * -26, oy = mouse.y * 18;
    for (let l = 0; l < starLayers.length; l++) {
      const L = starLayers[l];
      let dx = -STAR_PAD + ox * L.depth + (t * L.drift) % L.w;
      let dy = -STAR_PAD + oy * L.depth + (t * L.drift * 0.42) % L.h;
      dx = ((dx % L.w) + L.w) % L.w - L.w;
      dy = ((dy % L.h) + L.h) % L.h - L.h;
      for (let tx = dx; tx < starWidth; tx += L.w) {
        for (let ty = dy; ty < starHeight; ty += L.h) {
          starCtx.drawImage(L.canvas, tx, ty, L.w, L.h);
        }
      }
    }
    const starDensity = typeof app.density === 'number' ? clamp(app.density, 0.40, 1.40) : 1.0;
    const twinkleLimit = Math.floor(twinkleStars.length * clamp(starDensity * 0.78, 0.25, 1.0));
    for (let i = 0; i < twinkleLimit; i++) {
      const s = twinkleStars[i];
      let x = s.x + ox * s.depth + t * s.drift;
      let y = s.y + oy * s.depth;
      x = ((x % starWidth) + starWidth) % starWidth;
      y = ((y % starHeight) + starHeight) % starHeight;
      starCtx.globalAlpha = s.alpha * (0.55 + 0.45 * Math.sin(t * 0.9 + s.phase));
      starCtx.fillStyle = s.color;
      starCtx.beginPath();
      starCtx.arc(x, y, s.r, 0, Math.PI * 2);
      starCtx.fill();
    }
    starCtx.globalAlpha = 1;
  }

  /* ------------------------------ Helpers -------------------------------- */
  const TAU = Math.PI * 2;
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function gaussian() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  /* Small radial soft-edge disc: no hard white centre, clean falloff */
  function makeParticleTexture(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const h = size / 2;
    const g = ctx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255,255,255,1.00)');
    g.addColorStop(0.15, 'rgba(255,255,255,0.90)');
    g.addColorStop(0.34, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.64, 'rgba(255,255,255,0.055)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  function makeHaloTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,242,215,0.34)');
    g.addColorStop(0.14, 'rgba(245,205,140,0.18)');
    g.addColorStop(0.36, 'rgba(110,195,255,0.06)');
    g.addColorStop(0.70, 'rgba(48,104,210,0.015)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  function lerpArray(arr, p) {
    const i = Math.max(0, Math.min(arr.length - 1, Math.floor(p)));
    const j = Math.min(arr.length - 1, i + 1);
    const f = p - i;
    const s = f * f * (3 - 2 * f);
    return arr[i] + (arr[j] - arr[i]) * s;
  }

  /* Stable per-particle random identity so morphs read as travelling points */
  let RAND = null;
  function makeRand(count) {
    RAND = new Float32Array(count * 6);
    for (let i = 0; i < RAND.length; i++) RAND[i] = Math.random();
  }
  function rnd(i, k) { return RAND[i * 6 + k]; }

  function nodeCenter(k) {
    const nx = -2.05 + k * (4.10 / 6);
    return { x: nx, y: Math.sin(nx * 1.18) * 0.64, z: Math.cos(nx * 0.85) * 0.16 };
  }
  const NODE_RADII = [0.19, 0.17, 0.18, 0.20, 0.18, 0.17, 0.19];

  /* Smooth CatmullRomCurve3 passing exactly through all 7 node centres.
     Arc-length LUT keeps the luminous particle stream and its travelling
     pulse evenly spaced from node 01 所见 to node 07 光影. */
  const CHAIN_LUT_N = 512;
  let CHAIN_LUT = null;
  function buildChainCurve() {
    if (CHAIN_LUT || !THREE) return CHAIN_LUT;
    const pts = [];
    for (let n = 0; n < 7; n++) {
      const c = nodeCenter(n);
      pts.push(new THREE.Vector3(c.x, c.y, c.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const arr = new Float32Array((CHAIN_LUT_N + 1) * 3);
    for (let s = 0; s <= CHAIN_LUT_N; s++) {
      const p = curve.getPointAt(s / CHAIN_LUT_N);
      arr[s * 3] = p.x; arr[s * 3 + 1] = p.y; arr[s * 3 + 2] = p.z;
    }
    CHAIN_LUT = arr;
    return arr;
  }
  function sampleChain(t, out3) {
    const lut = CHAIN_LUT || buildChainCurve();
    const f = clamp(t, 0, 1) * CHAIN_LUT_N;
    const a = Math.min(CHAIN_LUT_N - 1, Math.floor(f));
    const b = a + 1, k = f - a;
    out3[0] = lerp(lut[a * 3], lut[b * 3], k);
    out3[1] = lerp(lut[a * 3 + 1], lut[b * 3 + 1], k);
    out3[2] = lerp(lut[a * 3 + 2], lut[b * 3 + 2], k);
  }

  /* Measure the real prompt capsule DOM box and project it into world units
     at z = 0 so the particle outline coincides with the glass input box. */
  let capsuleMetrics = null;
  function measureCapsule() {
    const promptEl = document.querySelector('.prompt-capsule');
    const fallback = { cx: 0, cy: 0, w: 3.05, h: 0.44, nx: 1.16, ny: 0, nr: 0.22 };
    if (!promptEl || !camera) return fallback;
    const cam = camera.clone();
    cam.position.set(0, 0.28, 6);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    function unprojectZ0(clientX, clientY) {
      const v = new THREE.Vector3(
        (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        -((clientY / Math.max(1, window.innerHeight)) * 2 - 1),
        0.5
      ).unproject(cam);
      const dir = v.sub(cam.position).normalize();
      const dist = -cam.position.z / dir.z;
      return cam.position.clone().addScaledVector(dir, dist);
    }
    const pRect = promptEl.getBoundingClientRect();
    const tl = unprojectZ0(pRect.left, pRect.top);
    const br = unprojectZ0(pRect.right, pRect.bottom);
    const w = br.x - tl.x, h = tl.y - br.y;
    const pad = w * (3 / Math.max(1, pRect.width)); /* 3px outside the glass edge */
    const cx = (tl.x + br.x) / 2, cy = (tl.y + br.y) / 2;
    const nodeEl = promptEl.querySelector('.prompt-node');
    let nx = w / 2 - h / 2 - 0.10, ny = 0, nr = h * 0.22 + pad;
    if (nodeEl) {
      const nRect = nodeEl.getBoundingClientRect();
      const nc = unprojectZ0(nRect.left + nRect.width / 2, nRect.top + nRect.height / 2);
      nx = nc.x - cx; ny = nc.y - cy;
      nr = nRect.width * (w / Math.max(1, pRect.width)) * 0.5 + pad * 1.1;
    }
    return { cx: cx, cy: cy, w: w + pad * 2, h: h + pad * 2, nx: nx, ny: ny, nr: nr };
  }

  /* Capsule perimeter concentric with the glass input, plus glowing send ring.
     Writes a 0..1 path parameter for travelling light pulses. */
  function capsulePoint(s, L, R) {
    if (s < 2 * L) return [-L + s, -R];
    if (s < 2 * L + Math.PI * R) {
      const ang = -Math.PI / 2 + (s - 2 * L) / R;
      return [L + Math.cos(ang) * R, Math.sin(ang) * R];
    }
    if (s < 4 * L + Math.PI * R) return [L - (s - 2 * L - Math.PI * R), R];
    const ang = Math.PI / 2 + (s - 4 * L - Math.PI * R) / R;
    return [-L + Math.cos(ang) * R, Math.sin(ang) * R];
  }
  function buildCapsuleShape(out, pathOut, i, j, m, colOut, brightOut) {
    const cfg = m || { cx: 0, cy: 0, w: 3.05, h: 0.44, nx: 1.16, ny: 0, nr: 0.22 };
    const L = cfg.w / 2 - cfg.h / 2, R = cfg.h / 2;
    const perim = 4 * L + TAU * R;
    const k = rnd(i, 0), a = rnd(i, 1) * TAU;
    let x, y, z, path = 0, col = null, bright = 1.0;
    if (k < 0.70) {
      /* Bright crystalline cyan-blue particle rim along the capsule edge */
      const s = ((i * 0.61803398875 + rnd(i, 2) * 0.003) % 1) * perim;
      const p = capsulePoint(s, L, R);
      x = p[0] + gaussian() * 0.0032;
      y = p[1] + gaussian() * 0.0032;
      z = gaussian() * 0.008;
      path = s / perim;
      const spark = rnd(i, 3) < 0.10;
      const f = Math.min(1, Math.max(0, (p[0] + L) / (2 * L)));
      col = spark ? mulC(REF_C.white, 1.40)
                  : mulC(mixC(REF_C.cyan, REF_C.sky, f * 0.85), 0.92 + rnd(i, 4) * 0.36);
      bright = spark ? 1.65 : 1.16 + rnd(i, 4) * 0.22;
    } else if (k < 0.90) {
      /* Soft outward stardust bloom around the rim (reference luminous halo) */
      const s = ((i * 0.61803398875 + rnd(i, 2) * 0.008) % 1) * perim;
      const p = capsulePoint(s, L, R);
      const nrm = Math.hypot(p[0], p[1]) > 0.001 ? 1 : 0;
      const dx = Math.cos(a) * (0.012 + rnd(i, 5) * 0.048);
      const dy = Math.sin(a) * (0.012 + rnd(i, 5) * 0.048);
      x = p[0] + dx * (0.6 + 0.4 * nrm);
      y = p[1] + dy * (0.6 + 0.4 * nrm);
      z = -0.02 + gaussian() * 0.03;
      path = s / perim;
      col = mulC(mixC(REF_C.ice, REF_C.cyan, rnd(i, 3)), 0.55 + rnd(i, 4) * 0.45);
      bright = 0.90 + rnd(i, 5) * 0.25;
    } else if (k < 0.975) {
      /* Bright rotating white particle ring hugging the send button */
      const ra = (i * GOLDEN_ANGLE) % TAU;
      const rr = cfg.nr + gaussian() * 0.0036;
      x = cfg.nx + Math.cos(ra) * rr;
      y = cfg.ny + Math.sin(ra) * rr;
      z = gaussian() * 0.006;
      path = 1.0 + ra / TAU;
      col = mulC(mixC(REF_C.white, REF_C.warm, rnd(i, 4) * 0.28), 1.20 + rnd(i, 3) * 0.35);
      bright = 1.60;
    } else {
      /* Faint inner rim for glass depth */
      const s = ((i * 0.61803398875 + rnd(i, 2) * 0.006) % 1) * perim;
      const p = capsulePoint(s, L, R);
      x = p[0] * 0.988 + gaussian() * 0.004;
      y = p[1] * 0.968 + gaussian() * 0.004;
      z = -0.03 + rnd(i, 5) * 0.03;
      path = s / perim;
      col = mulC(REF_C.blue, 0.42);
      bright = 0.70;
    }
    out[j] = x + cfg.cx; out[j + 1] = y + cfg.cy; out[j + 2] = z;
    if (pathOut) pathOut[i] = path;
    if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
  }

  /* -------------------- 11 unique particle sculptures -------------------- */
  /* Offscreen heavy-glyph sampling for the closing Past · Present · Future
     typography. Returns canvas-space points so rebuildClosingShape() can fit
     the final particle letters to ~80% of the live viewport width. */
  let CLOSING_GLYPHS = null;
  function sampleClosingText() {
    if (CLOSING_GLYPHS) return CLOSING_GLYPHS;
    const c = document.createElement('canvas');
    c.width = 2200; c.height = 340;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 182;
    const label = 'PAST · PRESENT · FUTURE';
    const family = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.font = '900 ' + size + 'px ' + family;
    const measured = Math.max(1, ctx.measureText(label).width);
    if (measured > 2060) {
      size = Math.floor(size * 2060 / measured);
      ctx.font = '900 ' + size + 'px ' + family;
    }
    const fitWidth = ctx.measureText(label).width;
    ctx.fillText(label, c.width / 2, c.height / 2 + 4);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const pts = [];
    for (let y = 6; y < c.height - 6; y += 2) {
      for (let x = 6; x < c.width - 6; x += 2) {
        if (data[(y * c.width + x) * 4 + 3] > 105) {
          pts.push([x - c.width / 2, -(y - c.height / 2)]);
        }
      }
    }
    CLOSING_GLYPHS = {
      pts: pts.length ? pts : [[0, 0]],
      halfW: Math.max(1, fitWidth / 2),
      halfH: c.height / 2
    };
    return CLOSING_GLYPHS;
  }

  /* Reference zeekeai particle palette (sRGB space) + exact per-particle
     colour channel authored by the hero / disc / chain shape builders. */
  const REF_C = {
    white: [0.96, 0.97, 1.00], warm: [1.00, 0.95, 0.86], gold: [1.00, 0.77, 0.42],
    amber: [1.00, 0.62, 0.24], ice:  [0.62, 0.88, 1.00], cyan: [0.31, 0.85, 1.00],
    sky:   [0.18, 0.65, 1.00], blue: [0.17, 0.42, 1.00], deep: [0.23, 0.30, 1.00],
    navy:  [0.44, 0.53, 0.79]
  };
  function mixC(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function mulC(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  function setCol(out, j, c, bright) {
    out[j] = c[0]; out[j + 1] = c[1]; out[j + 2] = c[2];
    return bright;
  }

  const SHAPE_BUILDERS = [
    /* 0 — reference zeekeai three-layer luminous orb:
       Layer 1 (inner)  r 0..0.56  : warm-platinum / gold compact light nucleus
       Layer 2 (body)   r ~1.45    : dense cyan/sky/blue spherical particle body
                                     with sinusoidal 3D surface relief + sparkling stars
       Layer 3 (outer)  r 2.09/2.44: two distinct inclined particle rings + sparse halo
       A clean dark lane at 1.45..2.09 separates the orb from the outer rings. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0), a = rnd(i, 1) * TAU;
      const u = rnd(i, 3) * 2 - 1;
      let x, y, z, col, bright = 1.0;
      if (k < 0.64) {
        /* Dense spherical body: evenly distributed directions + gentle
           3D sine relief (reference orb), never a random cloud. */
        const s = Math.sqrt(1 - u * u);
        const lx = s * Math.cos(a), ly = u, lz = s * Math.sin(a);
        const w = Math.sin(lx * 3.1 + 1.3) * Math.sin(ly * 2.7) * Math.sin(lz * 3.4 + 0.4);
        const rad = 1.45 * (1 + 0.11 * w) + gaussian() * 0.022;
        x = lx * rad; y = ly * rad; z = lz * rad;
        const f = 0.5 + 0.5 * Math.sin(ly * 2.2 + lx * 1.4 + w * 2.0);
        const base = mixC(mixC(REF_C.cyan, REF_C.sky, f), REF_C.blue, f * 0.55);
        const spark = rnd(i, 2) < 0.09;
        col = spark ? mulC(REF_C.white, 1.55) : mulC(base, 1.12 + rnd(i, 4) * 0.46);
        bright = spark ? 1.85 : 1.22 + rnd(i, 4) * 0.26;
      } else if (k < 0.72) {
        /* Warm platinum / gold inner light nucleus */
        const s = Math.sqrt(1 - u * u);
        const rad = 0.78 * Math.pow(rnd(i, 4), 2.0);
        x = Math.cos(a) * s * rad; y = u * rad * 0.82; z = Math.sin(a) * s * rad;
        col = mulC(mixC(REF_C.warm, REF_C.gold, rnd(i, 2) * 0.5), 1.12 + rnd(i, 3) * 0.28);
        bright = 1.45;
      } else {
        /* Two crisp, clearly visible inclined stardust rings — the reference
           orb's outermost layer. Crystalline cyan/ice dust with gold flecks and
           white sparkles, wide enough to read against the dark void. */
        const outer = (i % 2 === 0);
        const R = outer ? 2.44 : 2.09;
        const ringA = ((i * GOLDEN_ANGLE + rnd(i, 1) * 0.006) % 1) * TAU;
        const rad = R + gaussian() * 0.018;
        const tiltX = outer ? 1.20 : -1.05;
        const tiltY = outer ? 0.30 : -0.45;
        let px = Math.cos(ringA) * rad, py = gaussian() * 0.012, pz = Math.sin(ringA) * rad;
        const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
        const y1 = py * cx - pz * sx, z1 = py * sx + pz * cx;
        const cy = Math.cos(tiltY), sy = Math.sin(tiltY);
        x = px * cy + z1 * sy; y = y1; z = -px * sy + z1 * cy;
        const spark = rnd(i, 3) < 0.05;
        const gold = rnd(i, 2) < 0.12;
        col = spark ? mulC(REF_C.white, 1.42)
            : gold ? mulC(REF_C.gold, 1.22)
            : mulC(mixC(REF_C.ice, REF_C.cyan, rnd(i, 5) * 0.55), 0.92 + rnd(i, 4) * 0.36);
        bright = spark ? 1.65 : gold ? 1.28 : 1.18 + rnd(i, 4) * 0.24;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 1 — reference zeekeai accretion disc: warm-white core + 5 narrow
       concentric gold -> ice -> blue rings + 2 long outer logarithmic arms
       in deep navy. Differential rotation comes from the shader. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0), a = rnd(i, 1) * TAU;
      const bands = [0.72, 1.15, 1.58, 2.06, 2.54];
      let x, y, z, col, bright = 1.0;
      if (k < 0.10) {
        /* Compact warm-platinum luminous nucleus */
        const u = rnd(i, 3) * 2 - 1, s = Math.sqrt(1 - u * u);
        const rad = 0.48 * Math.pow(rnd(i, 4), 1.35);
        x = Math.cos(a) * s * rad; y = u * rad * 0.72; z = Math.sin(a) * s * rad;
        col = mulC(REF_C.warm, 1.50);
        bright = 1.75;
      } else if (k < 0.72) {
        /* Five separated ring lanes with crisp radial width and dark gaps */
        const R = bands[Math.floor(rnd(i, 4) * bands.length)];
        const rad = R + gaussian() * (0.085 + R * 0.030);
        const ang = ((i * GOLDEN_ANGLE + rnd(i, 1) * 0.02) % 1) * TAU;
        x = Math.cos(ang) * rad;
        y = gaussian() * 0.024 + Math.sin(ang * 2) * 0.004;
        z = Math.sin(ang) * rad;
        const f = (R - 0.72) / 1.82;
        const base = f < 0.5 ? mixC(REF_C.gold, REF_C.ice, f * 2)
                             : mixC(REF_C.ice, REF_C.blue, f * 2 - 1);
        const spark = rnd(i, 2) < 0.065;
        col = spark ? mulC(REF_C.white, 1.55) : mulC(base, 1.28 + rnd(i, 3) * 0.50);
        bright = spark ? 1.85 : 1.35 + rnd(i, 3) * 0.26;
      } else {
        /* Two long outer spiral arms in dim deep-blue dust */
        const arm = i % 2;
        const t = (i * 0.61803398875 + rnd(i, 4) * 0.002) % 1;
        const rad = (0.8 + 5.2 * Math.sqrt(t)) * 0.48;
        const ang = (arm ? Math.PI : 0) + Math.log(1 + rad / 0.48) * 2.3 + gaussian() * 0.30;
        x = Math.cos(ang) * rad;
        y = gaussian() * 0.048;
        z = Math.sin(ang) * rad;
        col = mulC(REF_C.navy, 0.58 + rnd(i, 3) * 0.22);
        bright = 0.96;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = a / TAU;
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 2 — exact DOM-aligned prompt capsule outline + arrow ring */
    function (out, pathOut, i, j, colOut, brightOut) {
      buildCapsuleShape(out, pathOut, i, j, capsuleMetrics, colOut, brightOut);
    },

    /* 3 — reference zeekeai 7-node star network: 7 dense sparkling particle
       spheres at fixed node centres, 6 main CatmullRom / quadratic links plus
       3 cross links in bright sky-blue, floating in a dim elliptical halo.
       Topology is fully deterministic; only fixed-phase light pulses move. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0), a = rnd(i, 1) * TAU;
      let x, y, z, path, col, bright = 1.0;
      if (k < 0.34) {
        /* Granular white sparkling node clusters — reference 智能体 nodes
           read as crisp star-knotted beads, never blown-out blobs. */
        const ni = i % 7, node = nodeCenter(ni);
        const u = rnd(i, 2) * 2 - 1, s = Math.sqrt(1 - u * u);
        const rad = 0.36 * Math.sqrt(rnd(i, 4)) * (0.78 + 0.34 * rnd(i, 5));
        x = node.x + Math.cos(a) * s * rad;
        y = node.y + u * rad * 0.92;
        z = node.z + Math.sin(a) * s * rad;
        path = ni / 6;
        const spark = rnd(i, 3) < 0.16;
        col = spark ? mulC(REF_C.white, 1.25)
                    : mulC(mixC(REF_C.white, REF_C.cyan, rnd(i, 5) * 0.62), 0.76 + 0.24 * rnd(i, 4));
        bright = spark ? 1.34 : 0.98 + rnd(i, 4) * 0.16;
      } else if (k < 0.88) {
        /* Thick braided electric-blue ribbon: 3 fine parallel strands along
           the 6 main CatmullRom-like links + 3 cross arcs. Global arc
           parameter (1 + seg/6 + t/6) keeps the flowing light beads continuous
           from node 01 to node 07 with zero topology drift. */
        const cross = rnd(i, 5) < 0.24;
        const t = (i * 0.61803398875 + rnd(i, 4) * 0.002) % 1;
        let p0, p1, cx, cy, cz, arcPos;
        if (cross) {
          const edges = [[1, 3], [2, 4], [4, 6]];
          const e = edges[i % 3];
          p0 = nodeCenter(e[0]); p1 = nodeCenter(e[1]);
          cx = (p0.x + p1.x) / 2;
          cy = (p0.y + p1.y) / 2 - 0.36;
          cz = (p0.z + p1.z) / 2 + 0.16;
          arcPos = (e[0] + t * (e[1] - e[0])) / 6;
        } else {
          const seg = Math.min(5, i % 6);
          p0 = nodeCenter(seg); p1 = nodeCenter(seg + 1);
          cx = (p0.x + p1.x) / 2;
          cy = (p0.y + p1.y) / 2 + 0.12;
          cz = (p0.z + p1.z) / 2 + 0.05;
          arcPos = (seg + t) / 6;
        }
        const h = 1 - t;
        const bx = h * h * p0.x + 2 * h * t * cx + t * t * p1.x;
        const by = h * h * p0.y + 2 * h * t * cy + t * t * p1.y;
        const bz = h * h * p0.z + 2 * h * t * cz + t * t * p1.z;
        const strand = (i % 3) - 1;
        const tube = strand * 0.032 + gaussian() * 0.020;
        x = bx + Math.cos(a) * tube * 0.55;
        y = by + Math.sin(a) * tube;
        z = bz + gaussian() * 0.020 + strand * 0.008;
        path = 1.0 + arcPos;
        const spark = rnd(i, 3) < 0.045;
        col = spark ? mulC(REF_C.white, 1.30)
                    : mulC(mixC(REF_C.sky, REF_C.ice, 0.14 + 0.32 * rnd(i, 2)), 1.05 + 0.28 * rnd(i, 3));
        bright = spark ? 1.45 : 1.30;
      } else {
        /* Dim, evenly spread elliptical galaxy halo — no bright vertical
           arms competing with the deterministic 7-node S curve. */
        const rad = 0.30 + 2.55 * Math.sqrt(rnd(i, 4));
        const ang = a + rad * 0.28;
        x = Math.cos(ang) * rad * 1.22;
        y = Math.sin(ang) * rad * 0.66 - 0.04;
        z = -1.15 + gaussian() * 0.16;
        path = -1.0;
        col = mulC(REF_C.blue, 0.20);
        bright = 0.40;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = path;
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 4 — curved galaxy tunnel: 3 helical star bands + sparse inner dust
       receding along Z into a dark suction vortex; scroll drives forward flow. */
    function (out, pathOut, i, j) {
      const t = rnd(i, 1);
      const z = -5.9 + t * 7.4;
      const arm = i % 3;
      const band = rnd(i, 0) < 0.76;
      const radius = band
        ? 0.62 + 1.52 * Math.pow(rnd(i, 3), 0.72) + 0.18 * Math.sin(z * 1.1 + arm * TAU / 3)
        : 0.14 + rnd(i, 3) * 0.54;
      const ang = band
        ? arm * TAU / 3 + z * 0.84 + gaussian() * 0.14
        : rnd(i, 2) * TAU + z * 0.92;
      out[j] = Math.cos(ang) * radius + gaussian() * 0.025;
      out[j + 1] = Math.sin(ang) * radius * 0.76 + gaussian() * 0.025;
      out[j + 2] = z + gaussian() * 0.06;
      if (pathOut) pathOut[i] = t;
    },

    /* 5 — concentric vinyl resonance aligned with the 3D turntable:
       warm-gold record label centre + fine circular sound grooves in ice/cyan
       + a soft radial halo. Shares the turntable's tilted perspective so the
       particle field reads as the record's own aura, not a competing galaxy. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0), a = rnd(i, 1) * TAU;
      const grooves = [0.34, 0.56, 0.82, 1.10, 1.40, 1.72, 2.06];
      let x, y, z, col, bright = 1.0;
      if (k < 0.10) {
        /* Warm gold label core */
        const rad = 0.24 * Math.pow(rnd(i, 4), 0.62);
        x = Math.cos(a) * rad;
        y = Math.sin(a) * rad;
        z = -0.30 + gaussian() * 0.012;
        col = mulC(mixC(REF_C.warm, REF_C.gold, rnd(i, 2) * 0.5), 0.90 + rnd(i, 3) * 0.18);
        bright = 0.95;
      } else if (k < 0.78) {
        /* Seven fine circular record grooves with even golden-angle azimuth */
        const R = grooves[Math.floor(rnd(i, 4) * grooves.length)];
        const ang = ((i * GOLDEN_ANGLE + rnd(i, 1) * 0.008) % 1) * TAU;
        const rad = R + gaussian() * (0.012 + R * 0.004);
        x = Math.cos(ang) * rad;
        y = Math.sin(ang) * rad;
        z = -0.30 + gaussian() * 0.010;
        const f = (R - 0.34) / 1.72;
        const base = f < 0.45 ? mixC(REF_C.gold, REF_C.ice, f / 0.45)
                              : mixC(REF_C.ice, REF_C.blue, (f - 0.45) / 0.55);
        const spark = rnd(i, 2) < 0.03;
        col = spark ? mulC(REF_C.white, 1.15) : mulC(base, 0.72 + rnd(i, 3) * 0.22);
        bright = spark ? 1.35 : 0.92 - f * 0.22;
      } else {
        /* Soft airy soundwave dust fading outward (no dense dark arcs) */
        const rad = 0.30 + 2.35 * Math.pow(rnd(i, 3), 0.72);
        const ang = a + Math.sin(rad * 1.6) * 0.18;
        x = Math.cos(ang) * rad + gaussian() * 0.025;
        y = Math.sin(ang) * rad + gaussian() * 0.025;
        z = -0.42 + gaussian() * 0.12;
        col = mulC(mixC(REF_C.ice, REF_C.blue, rnd(i, 2)), 0.34 + rnd(i, 5) * 0.18);
        bright = 0.60;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = clamp(Math.hypot(x, y) / 2.4, 0, 1);
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 6 — deep, open galaxy band + sparse star dust; no rings or central
       sculpture. Meteors streak across this field on a separate canvas. */
    function (out, pathOut, i, j) {
      const k = rnd(i, 0);
      let x, y, z, path;
      if (k < 0.58) {
        /* Wide gently undulating galactic band across the whole viewport */
        const u = (i * 0.61803398875 + rnd(i, 2) * 0.004) % 1;
        x = -3.55 + u * 7.10;
        const bandY = -0.45 + Math.sin(x * 0.55) * 0.42;
        y = bandY + gaussian() * (0.30 + 0.20 * (0.5 + 0.5 * Math.sin(x * 0.9)));
        z = -1.15 + gaussian() * 0.36;
        path = 0.10 + u * 0.45;
      } else if (k < 0.86) {
        /* Two faint density waves woven into the band (no concentric circles) */
        const arm = i % 2;
        const rad = 0.45 + 2.75 * Math.pow(rnd(i, 3), 0.78);
        const ang = arm * Math.PI + Math.log(1 + rad * 2.0) * 1.85 + gaussian() * 0.16;
        x = Math.cos(ang) * rad * 1.18;
        y = Math.sin(ang) * rad * 0.36 - 0.45;
        z = -1.45 + gaussian() * 0.24;
        path = 0.30 + rad / 4.0;
      } else {
        /* Sparse 3D star dust halo */
        x = (rnd(i, 3) - 0.5) * 7.6;
        y = (rnd(i, 4) - 0.5) * 4.5;
        z = -1.65 + rnd(i, 5) * 1.9;
        path = 0.92;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = path;
    },

    /* 7 — curved film-reel particle arc behind the 3D poster wall */
    function (out, pathOut, i, j) {
      const k = rnd(i, 0);
      let x, y, z;
      if (k < 0.78) {
        const a = (rnd(i, 1) - 0.5) * 2.30;
        const r = 1.30 + (rnd(i, 2) - 0.5) * 0.24;
        x = Math.sin(a) * r;
        y = Math.cos(a) * r * 0.68 - 0.08 + gaussian() * 0.04;
        z = Math.cos(a) * 0.56 + gaussian() * 0.16;
      } else if (k < 0.94) {
        /* Sprocket holes along the curved film edge */
        const a = (rnd(i, 3) - 0.5) * 2.15;
        const r = 1.46;
        x = Math.sin(a) * r;
        y = Math.cos(a) * r * 0.68 - 0.08;
        z = Math.cos(a) * 0.56 - 0.12 + gaussian() * 0.03;
      } else {
        x = (rnd(i, 3) - 0.5) * 4.4;
        y = (rnd(i, 4) - 0.5) * 2.6;
        z = -1.0 + rnd(i, 5) * 0.6;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
    },

    /* 8 — elegant double-bulb 3D hourglass: curved glass profile (waist at
       the centre, rounded caps top & bottom), warm amber sand draining from
       the upper bulb, a thin luminous grain stream, and a smooth ice-blue
       accumulation mound in the lower bulb. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0), a = ((i * GOLDEN_ANGLE + rnd(i, 1) * 0.004) % 1) * TAU;
      const profile = function (u) {
        return 0.046 + 1.02 * Math.pow(Math.sin(clamp(u, 0, 1) * Math.PI * 0.78), 0.82);
      };
      let x, y, z, path, col, bright = 1.0;
      if (k < 0.31) {
        /* Upper bulb: warm sand occupying the lower 2/3 with a concave top */
        const u = 0.02 + 0.82 * Math.pow(rnd(i, 2), 0.85);
        const wall = profile(u);
        const r = wall * (0.14 + 0.80 * Math.sqrt(rnd(i, 3))) + gaussian() * 0.008;
        const ang = a + (1 - u) * 1.85 + u * 0.75;
        x = Math.cos(ang) * r;
        y = 0.06 + u * 1.16 - Math.pow(r / Math.max(0.12, wall), 2.0) * 0.09;
        z = Math.sin(ang) * r;
        path = 0.04 + (1 - u) * 0.28;
        col = mulC(mixC(REF_C.gold, REF_C.warm, (1 - u) * 0.45), 1.05 + rnd(i, 5) * 0.28);
        bright = 1.28 + rnd(i, 4) * 0.24;
      } else if (k < 0.36) {
        /* Thin falling golden-to-ice grain stream (gravity in shader) */
        const aa = rnd(i, 1) * TAU;
        const r = 0.010 + Math.abs(gaussian()) * 0.010;
        x = Math.cos(aa) * r; y = 0.08 - rnd(i, 2) * 1.20; z = Math.sin(aa) * r;
        path = 0.38 + rnd(i, 2) * 0.16;
        col = mulC(mixC(REF_C.warm, REF_C.ice, rnd(i, 3)), 1.05);
        bright = 1.20;
      } else if (k < 0.82) {
        /* Lower bulb: smooth accumulation mound rising toward the centre,
           nested inside the curved glass wall. */
        const u = Math.pow(rnd(i, 2), 0.76);
        const wall = profile(u);
        const rr = wall * (0.10 + 0.86 * Math.sqrt(rnd(i, 3)));
        const mound = (1 - rr / Math.max(0.10, wall)) * 0.20 * (1 - u * 0.35);
        x = Math.cos(a) * rr;
        y = -0.06 - u * 1.16 + mound;
        z = Math.sin(a) * rr;
        path = 0.58 + u * 0.36;
        col = mulC(mixC(REF_C.ice, REF_C.blue, u * 0.65), 0.95 + rnd(i, 5) * 0.28);
        bright = 1.15 + rnd(i, 4) * 0.20;
      } else if (k < 0.95) {
        /* Twelve delicate glass meridian curves trace the hourglass silhouette */
        const m = Math.floor(rnd(i, 3) * 12) * TAU / 12 + gaussian() * 0.018;
        const upper = rnd(i, 2) > 0.5;
        const u = rnd(i, 5);
        const r = profile(u) + gaussian() * 0.008;
        x = Math.cos(m) * r;
        y = upper ? 0.06 + u * 1.16 : -0.06 - u * 1.16;
        z = Math.sin(m) * r;
        path = upper ? 0.12 : 0.88;
        col = mulC(REF_C.ice, 0.85 + rnd(i, 4) * 0.20);
        bright = 1.05;
      } else {
        /* Fine glass cap rims at the very top and bottom (not floating rings) */
        const upper = i % 2 === 0;
        const r = profile(1.0) + gaussian() * 0.006;
        x = Math.cos(a) * r;
        y = upper ? 1.22 : -1.22;
        z = Math.sin(a) * r;
        path = upper ? 0.10 : 0.90;
        col = mulC(REF_C.ice, 0.95);
        bright = 1.05;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = path;
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 9 — dimensional 3D open book: gently arched page sheets with real
       thickness, layered page-block edges, a hardcover rim + warm spine and
       fine text rows. Exact per-particle palette gives paper/glass质感 while
       pathT still drives the interactive 3D page-turn arc. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const k = rnd(i, 0);
      let x, y, z, path = 0.18, col, bright = 1.0;
      const side = (i % 2 === 0) ? -1 : 1;
      const arch = function (px, py) {
        const ax = Math.abs(px);
        return 0.20 - ax * 0.145 - Math.pow(Math.abs(py) / 0.82, 2.0) * 0.045
             + Math.sin(ax * 2.2) * 0.018;
      };
      if (k < 0.46) {
        /* Arched left & right page surfaces with subtle paper grain */
        const u = (i * 0.61803398875 + rnd(i, 2) * 0.002) % 1;
        const v = (i * 0.75487766624 + rnd(i, 4) * 0.002) % 1;
        x = side * (0.035 + u * 1.72);
        y = -0.78 + v * 1.56;
        z = arch(x, y) + gaussian() * 0.004;
        path = 0.10 + v * 0.18;
        col = mulC(mixC(REF_C.ice, REF_C.white, 0.28 + v * 0.16), 0.62 + rnd(i, 3) * 0.20);
        bright = 1.15;
      } else if (k < 0.68) {
        /* Crisp page borders + luminous central spine crease */
        const edge = rnd(i, 4), t = rnd(i, 5);
        if (edge < 0.30) {
          x = side * (0.03 + t * 1.76);
          y = edge < 0.15 ? 0.78 - t * 0.03 : -0.80 + t * 0.03;
          z = arch(x, y);
          path = 0.50;
          col = mulC(REF_C.ice, 1.00 + rnd(i, 3) * 0.18);
          bright = 1.75;
        } else if (edge < 0.62) {
          x = side * 1.79;
          y = -0.80 + t * 1.58;
          z = arch(x, y) - 0.02;
          path = 0.62;
          col = mulC(REF_C.ice, 0.95);
          bright = 1.55;
        } else {
          x = gaussian() * 0.005;
          y = -0.80 + t * 1.58;
          z = 0.22 + gaussian() * 0.004;
          path = 0.96;
          col = mulC(REF_C.warm, 1.18);
          bright = 1.85;
        }
      } else if (k < 0.84) {
        /* Thick stacked page block along bottom & outer fore-edges */
        const layer = Math.floor(rnd(i, 4) * 7) * 0.034;
        if (rnd(i, 5) < 0.66) {
          x = side * (0.04 + rnd(i, 2) * 1.76);
          y = -0.81 - layer;
          z = -0.04 - layer * 0.55 + gaussian() * 0.004;
        } else {
          x = side * (1.80 + layer * 0.20);
          y = -0.80 + rnd(i, 2) * 1.56 - layer;
          z = -0.04 - layer * 0.55 + gaussian() * 0.004;
        }
        path = 0.74;
        col = mulC(mixC(REF_C.ice, REF_C.gold, 0.32 + layer * 1.4), 0.85 + rnd(i, 3) * 0.20);
        bright = 1.35;
      } else if (k < 0.93) {
        /* Hardcover boards slightly larger than the pages, dark steel-blue */
        const t = rnd(i, 2);
        if (rnd(i, 5) < 0.5) {
          x = side * (0.05 + t * 1.90);
          y = -0.89 - Math.floor(rnd(i, 4) * 3) * 0.020;
        } else {
          x = side * 1.92;
          y = -0.89 + t * 1.74;
        }
        z = -0.22 + gaussian() * 0.006;
        path = 0.80;
        col = mulC(REF_C.blue, 0.88 + rnd(i, 3) * 0.22);
        bright = 1.15;
      } else if (k < 0.985) {
        /* Fine text rules across the arched pages */
        const row = Math.floor(rnd(i, 4) * 8) / 8;
        x = side * (0.16 + rnd(i, 2) * (0.56 + ((row * 8) % 3) * 0.30));
        y = -0.58 + row * 1.18;
        z = arch(x, y) + 0.008 + gaussian() * 0.002;
        path = 0.32;
        col = mulC(mixC(REF_C.cyan, REF_C.ice, 0.5), 0.90 + rnd(i, 3) * 0.18);
        bright = 1.35;
      } else {
        /* Warm bookmark ribbon + soft grounding halo beneath the book */
        const aa = ((i * GOLDEN_ANGLE) % 1) * TAU;
        const rr = 0.45 + Math.sqrt(rnd(i, 3)) * 1.45;
        x = Math.cos(aa) * rr;
        y = -1.12 + Math.sin(aa) * rr * 0.07 + gaussian() * 0.025;
        z = -0.30 + gaussian() * 0.05;
        path = 0.02;
        col = mulC(REF_C.gold, 0.34);
        bright = 0.48;
      }
      out[j] = x; out[j + 1] = y; out[j + 2] = z;
      if (pathOut) pathOut[i] = path;
      if (colOut) brightOut[i] = setCol(colOut, j, col, bright);
    },

    /* 10 — bold particle-typed "PAST · PRESENT · FUTURE" evenly distributed
       over sampled glyph pixels (pathT 0..1), plus a low-density spiral
       galaxy behind it (pathT = -1). Coordinates are normalised by glyph
       half-width; rebuildClosingShape() fits them to the live viewport. */
    function (out, pathOut, i, j, colOut, brightOut) {
      const g = sampleClosingText();
      const pts = g.pts;
      const k = rnd(i, 0);
      if (k < 0.87) {
        const p = pts[Math.floor(((i * 0.61803398875 + rnd(i, 5) * 0.002) % 1) * pts.length)];
        out[j]     = p[0] / g.halfW + gaussian() * 0.0012;
        out[j + 1] = p[1] / g.halfW + gaussian() * 0.0012;
        out[j + 2] = (rnd(i, 2) - 0.5) * 0.012;
        const t = Math.max(0, Math.min(1, (p[0] / g.halfW + 1) / 2));
        if (pathOut) pathOut[i] = t;
        /* Bright warm-platinum -> white -> ice-blue particle typography */
        const c = t < 0.5 ? mixC(REF_C.warm, REF_C.white, t * 2)
                          : mixC(REF_C.white, REF_C.ice, (t - 0.5) * 2);
        const spark = rnd(i, 4) < 0.06;
        const leftBoost = t < 0.36 ? 1.55 : 1.0;
        if (colOut) brightOut[i] = setCol(colOut, j,
          mulC(spark ? REF_C.white : c, (spark ? 1.60 : 1.48 + rnd(i, 3) * 0.26) * leftBoost),
          spark ? 1.60 : 1.32);
      } else {
        /* Dim tilted spiral galaxy behind the particle letters */
        const arm = i % 3;
        const rad = 0.12 + 0.90 * Math.pow(rnd(i, 3), 0.78);
        const ang = arm * TAU / 3 + Math.log(1 + rad * 4.0) * 1.85 + gaussian() * 0.14;
        out[j]     = Math.cos(ang) * rad * 1.15;
        out[j + 1] = Math.sin(ang) * rad * 0.48 - 0.08;
        out[j + 2] = -0.32 + gaussian() * 0.05;
        if (pathOut) pathOut[i] = -1.0;
        if (colOut) brightOut[i] = setCol(colOut, j, mulC(REF_C.blue, 0.20), 0.42);
      }
    }
  ];

  function buildShapes(count) {
    return SHAPE_BUILDERS.map(function (fn) {
      const arr = new Float32Array(count * 3);
      const paths = new Float32Array(count);
      const cols = new Float32Array(count * 3);
      const brights = new Float32Array(count);
      brights.fill(-1); // negative = use legacy chapter shader palette
      for (let i = 0; i < count; i++) fn(arr, paths, i, i * 3, cols, brights);
      return { pos: arr, path: paths, col: cols, bright: brights };
    });
  }

  /* ---------------- Crisp 3D line skeletons for structured chapters ----------------
     Each shape owns exactly SEG_COUNT segments so the wireframe morphs smoothly
     in lockstep with the particles; tone 0 = cyan-white, 1 = warm gold, -1 = hidden. */
  const SEG_COUNT = 384;
  function emitArc(list, cx, cy, cz, rx, ry, tilt, a0, a1, n, tone, zWave) {
    for (let s = 0; s < n; s++) {
      const t0 = a0 + (a1 - a0) * s / n, t1 = a0 + (a1 - a0) * (s + 1) / n;
      const lx0 = Math.cos(t0) * rx, ly0 = Math.sin(t0) * ry;
      const lx1 = Math.cos(t1) * rx, ly1 = Math.sin(t1) * ry;
      const z0 = cz + (zWave ? Math.sin(t0 * 3) * zWave : 0);
      const z1 = cz + (zWave ? Math.sin(t1 * 3) * zWave : 0);
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      list.push(cx + lx0 * ct - ly0 * st, cy + lx0 * st + ly0 * ct, z0,
                cx + lx1 * ct - ly1 * st, cy + lx1 * st + ly1 * ct, z1, tone, tone);
    }
  }
  function emitLine(list, x0, y0, z0, x1, y1, z1, tone) {
    list.push(x0, y0, z0, x1, y1, z1, tone, tone);
  }
  const SKELETON_BUILDERS = [
    null, null, null,
    /* 3 — crisp electric-blue S-curve backbone + braided parallel strand
       and cross arcs matching the 7-node 智能体 chain (reference clarity). */
    function (list) {
      function pt(p0, p1, cy, cz, yOff, t) {
        const h = 1 - t;
        return [
          h * h * p0.x + 2 * h * t * (p0.x + p1.x) / 2 + t * t * p1.x,
          h * h * p0.y + 2 * h * t * cy + t * t * p1.y + yOff,
          h * h * p0.z + 2 * h * t * cz + t * t * p1.z
        ];
      }
      for (let seg = 0; seg < 6; seg++) {
        const p0 = nodeCenter(seg), p1 = nodeCenter(seg + 1);
        const cy = (p0.y + p1.y) / 2 + 0.12, cz = (p0.z + p1.z) / 2 + 0.05;
        for (let s = 0; s < 24; s++) {
          const a = pt(p0, p1, cy, cz, 0, s / 24);
          const b = pt(p0, p1, cy, cz, 0, (s + 1) / 24);
          emitLine(list, a[0], a[1], a[2], b[0], b[1], b[2], 0.06);
        }
        for (let s = 0; s < 16; s++) {
          const a = pt(p0, p1, cy, cz, -0.045, s / 16);
          const b = pt(p0, p1, cy, cz, -0.045, (s + 1) / 16);
          emitLine(list, a[0], a[1], a[2], b[0], b[1], b[2], 0.28);
        }
      }
      [[1, 3], [2, 4], [4, 6]].forEach(function (e) {
        const p0 = nodeCenter(e[0]), p1 = nodeCenter(e[1]);
        const cy = (p0.y + p1.y) / 2 - 0.36, cz = (p0.z + p1.z) / 2 + 0.16;
        for (let s = 0; s < 16; s++) {
          const a = pt(p0, p1, cy, cz, 0, s / 16);
          const b = pt(p0, p1, cy, cz, 0, (s + 1) / 16);
          emitLine(list, a[0], a[1], a[2], b[0], b[1], b[2], 0.34);
        }
      });
    },
    null, null, null, null, null,
    /* 9 — crisp straight open-book frames, stacked page edges, text rules */
    function (list) {
      [-1, 1].forEach(function (side) {
        const L = side * 0.03, R = side * 1.81;
        const topL = 0.78, botL = -0.86, topR = 0.70, botR = -0.86;
        /* Straight outer page border, split into 4 segments per edge */
        for (let s = 0; s < 4; s++) {
          const t0 = s / 4, t1 = (s + 1) / 4;
          emitLine(list, L + (R - L) * t0, topL + (topR - topL) * t0, 0.08 - 0.16 * t0,
                   L + (R - L) * t1, topL + (topR - topL) * t1, 0.08 - 0.16 * t1, 0.10);
          emitLine(list, L + (R - L) * t0, botL, -0.14,
                   L + (R - L) * t1, botL, -0.14, 0.86);
        }
        for (let s = 0; s < 4; s++) {
          const y0 = botL + 1.64 * s / 4, y1 = botL + 1.64 * (s + 1) / 4;
          emitLine(list, R, y0, -0.08, R, y1, -0.08, 0.86);
        }
        /* Straight text rules across the page */
        for (let k = 0; k < 9; k++) {
          const y = -0.62 + k * 0.155;
          emitLine(list, side * 0.18, y, 0.03, side * (0.52 + (k % 3) * 0.38), y, 0.00, 0.12);
        }
        /* Stacked page bottom layers */
        for (let k = 1; k <= 6; k++) {
          emitLine(list, side * 0.05, -0.86 - k * 0.045, -0.14,
                   side * 1.81, -0.86 - k * 0.045, -0.14, 0.90);
        }
      });
      /* Bright spine + bookmark */
      for (let s = 0; s < 6; s++) {
        const y0 = -0.86 + 1.64 * s / 6, y1 = -0.86 + 1.64 * (s + 1) / 6;
        emitLine(list, 0, y0, 0.10, 0, y1, 0.10, 0.98);
      }
      emitLine(list, 0, 0.60, 0.14, 0.16, 0.78, 0.16, 0.98);
      emitLine(list, 0.16, 0.78, 0.16, 0.02, 0.96, 0.14, 0.98);
    },
    null /* 10 — pure particle typography, no wireframe competing with glyphs */
  ];

  function buildSkeletonShapes() {
    return SKELETON_BUILDERS.map(function (fn) {
      const segs = [];
      if (fn) fn(segs);
      const pos = new Float32Array(SEG_COUNT * 6);
      const tones = new Float32Array(SEG_COUNT * 2);
      const count = Math.min(SEG_COUNT, Math.floor(segs.length / 8));
      for (let s = 0; s < count; s++) {
        const o = s * 8;
        pos[s * 6] = segs[o]; pos[s * 6 + 1] = segs[o + 1]; pos[s * 6 + 2] = segs[o + 2];
        pos[s * 6 + 3] = segs[o + 3]; pos[s * 6 + 4] = segs[o + 4]; pos[s * 6 + 5] = segs[o + 5];
        tones[s * 2] = segs[o + 6]; tones[s * 2 + 1] = segs[o + 7];
      }
      for (let s = count; s < SEG_COUNT; s++) { tones[s * 2] = -1; tones[s * 2 + 1] = -1; }
      return { pos: pos, tone: tones };
    });
  }

  function hash(i, salt) {
    const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /* Outer halo: thick spherical envelope around the inner sculpture.
     Structured chapters keep more of the underlying silhouette. */
  const HALO_WEIGHT = [0.00, 0.00, 0.05, 0.00, 0.55, 0.00, 0.10, 0.10, 0.12, 0.10, 0.00];
  function deriveOuter(src, chapter, count) {
    const out = new Float32Array(count * 3);
    const w = HALO_WEIGHT[chapter % HALO_WEIGHT.length];
    /* Capsule, book and closing typography keep every layer bound tightly
       to the exact silhouette — no halo cloud around the page sheets. */
    if (chapter === 2 || chapter === 9 || chapter === 10) {
      for (let i = 0; i < count * 3; i++) out[i] = src[i];
      return out;
    }
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      let dx = src[j], dy = src[j + 1], dz = src[j + 2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.08) {
        const a = hash(i, 1) * TAU, u = hash(i, 2) * 2 - 1, s = Math.sqrt(1 - u * u);
        dx = Math.cos(a) * s; dy = u; dz = Math.sin(a) * s;
      } else { dx /= len; dy /= len; dz /= len; }
      const r = 0.90 + Math.pow(hash(i, 3 + chapter * 0.1), 0.72) * 0.62;
      const hx = dx * r + (hash(i, 7) - 0.5) * 0.18;
      const hy = dy * r * 0.94 + (hash(i, 8) - 0.5) * 0.18;
      const hz = dz * r * 0.90 + (hash(i, 9) - 0.5) * 0.24;
      const spread = (chapter === 0 || chapter === 1 || chapter === 3) ? 1.0 : 1.16;
      out[j]     = src[j]     * spread * (1 - w) + hx * w;
      out[j + 1] = src[j + 1] * spread * (1 - w) + hy * w;
      out[j + 2] = src[j + 2] * spread * (1 - w) + hz * w;
    }
    return out;
  }

  /* Compact warm-gold core; structured chapters keep the core on the silhouette */
  function deriveCore(src, chapter, count, nebCount) {
    const out = new Float32Array(count * 3);
    const follow = chapter === 2 || chapter === 5 || chapter === 6
                || chapter === 7 || chapter === 8 || chapter === 9 || chapter === 10;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const sj = Math.floor(i * nebCount / count) * 3;
      if (chapter === 3) {
        /* Soft warm centre inside each of the 7 S-curve nodes (no white blob) */
        const node = nodeCenter(i % 7), nr = NODE_RADII[i % 7] * 0.52;
        const a = hash(i, 1) * TAU, rr = nr * Math.sqrt(hash(i, 2));
        out[j]     = node.x + Math.cos(a) * rr;
        out[j + 1] = node.y + Math.sin(a) * rr;
        out[j + 2] = node.z + (hash(i, 3) - 0.5) * 0.04;
      } else if (chapter === 0 || chapter === 1) {
        /* Compact warm-platinum nucleus, tight enough to stay dimensional */
        out[j]     = src[sj]     * 0.052 + gaussian() * 0.042;
        out[j + 1] = src[sj + 1] * 0.052 + gaussian() * 0.042;
        out[j + 2] = src[sj + 2] * 0.052 + gaussian() * 0.042;
      } else if (chapter === 8 && i % 10 === 0) {
        /* Faint warm spot at the hourglass neck (never a bright white column) */
        const rr = 0.045 * Math.pow(hash(i, 4), 0.55);
        const a = hash(i, 1) * TAU, u = hash(i, 2) * 2 - 1, s = Math.sqrt(1 - u * u);
        out[j]     = Math.cos(a) * s * rr;
        out[j + 1] = u * rr + (chapter === 8 ? 0.02 : 0);
        out[j + 2] = Math.sin(a) * s * rr;
      } else if (follow) {
        out[j]     = src[sj]     + gaussian() * 0.012;
        out[j + 1] = src[sj + 1] + gaussian() * 0.012;
        out[j + 2] = src[sj + 2] + gaussian() * 0.016;
      } else {
        /* Compact warm-white / gold nucleus with soft falloff: luminous,
           dimensional, never a blown-out white disc. */
        out[j]     = src[sj]     * 0.14 + gaussian() * 0.085;
        out[j + 1] = src[sj + 1] * 0.14 + gaussian() * 0.080;
        out[j + 2] = src[sj + 2] * 0.14 + gaussian() * 0.085;
      }
    }
    return out;
  }

  /* ------------------------- Geometry construction ------------------------- */
  function makeAttributes(count, opts) {
    const pos = new Float32Array(count * 3);
    const target = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const seeds = new Float32Array(count);
    const tones = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      if (opts.kind === 'dust') {
        pos[j] = (Math.random() - 0.5) * 24;
        pos[j + 1] = (Math.random() - 0.5) * 15;
        pos[j + 2] = -5 + Math.random() * 7;
      }
      target[j] = pos[j]; target[j + 1] = pos[j + 1]; target[j + 2] = pos[j + 2];
      sizes[i] = opts.size[0] + Math.random() * (opts.size[1] - opts.size[0]);
      alphas[i] = opts.alpha[0] + Math.random() * (opts.alpha[1] - opts.alpha[0]);
      seeds[i] = Math.random() * 0.95;
      tones[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(target, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aTone', new THREE.BufferAttribute(tones, 1));
    geo.setDrawRange(0, count);
    return geo;
  }

  function makeMorphGeo(count, shapes, opts) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shapes[0].pos), 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(new Float32Array(shapes[1].pos), 3));
    geo.setAttribute('aResidual', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aPath', new THREE.BufferAttribute(new Float32Array(shapes[0].path), 1));
    geo.setAttribute('aPathTarget', new THREE.BufferAttribute(new Float32Array(shapes[1].path), 1));
    geo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(shapes[0].col), 3));
    geo.setAttribute('aColTarget', new THREE.BufferAttribute(new Float32Array(shapes[1].col), 3));
    geo.setAttribute('aBright', new THREE.BufferAttribute(new Float32Array(shapes[0].bright), 1));
    geo.setAttribute('aBrightTarget', new THREE.BufferAttribute(new Float32Array(shapes[1].bright), 1));
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const seeds = new Float32Array(count);
    const tones = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      sizes[i] = opts.size[0] + Math.pow(Math.random(), opts.bias || 1) * (opts.size[1] - opts.size[0]);
      alphas[i] = opts.alpha[0] + Math.random() * (opts.alpha[1] - opts.alpha[0]);
      seeds[i] = Math.random() * 0.95;
      tones[i] = Math.random();
    }
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aTone', new THREE.BufferAttribute(tones, 1));
    geo.setDrawRange(0, count);
    return geo;
  }

  function makeMaterial(layerU) {
    const mat = new THREE.ShaderMaterial({
      uniforms: layerU,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    materials.push(mat);
    return mat;
  }

  function buildScene() {
    const tex = makeParticleTexture(64, 0.86);
    textures.push(tex);

    COMMON = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uAspect: { value: 1 },
      uMorph: { value: 0 },
      uMorphFlow: { value: 0 },
      uResidual: { value: 0 },
      uMouseNdc: { value: new THREE.Vector2(0, 0) },
      uTrail0: { value: new THREE.Vector2(0, 0) },
      uTrail1: { value: new THREE.Vector2(0, 0) },
      uPush: { value: 0 },
      uTrailPush0: { value: 0 },
      uTrailPush1: { value: 0 },
      uTexture: { value: tex },
      uSpinY: { value: SPIN_Y[0] },
      uHeroSpin: { value: 0 },
      uOrbitSpin: { value: 0 },
      uLightGain: { value: 1 },
      uWarmth: { value: 0 },
      uSpinZ: { value: SPIN_Z[0] },
      uFlowAmp: { value: FLOW_AMP[0] },
      uBreath: { value: BREATH[0] },
      uVoid: { value: VOID[0] },
      uVoidSize: { value: VOID_SIZE[0] },
      uCoreGlow: { value: CORE_GLOW[0] },
      uCorePos: { value: new THREE.Vector2(CORE_X[0], CORE_Y[0]) },
      uTiltTint: { value: TILT_TINT[0] },
      uWaveTint: { value: WAVE_TINT[0] },
      uMusicTint: { value: MUSIC_TINT[0] },
      uBookTint: { value: BOOK_TINT[0] },
      uBookFlip: { value: 0 },
      uBookScatter: { value: 0 },
      uOrbitTint: { value: ORBIT_TINT[0] },
      uChainTint: { value: CHAIN_TINT[0] },
      uFunnelTint: { value: FUNNEL_TINT[0] },
      uClosingTint: { value: CLOSING_TINT[0] },
      uClosingHover: { value: 0 },
      uClosingZone: { value: 0 },
      uTunnelTint: { value: TUNNEL_TINT[0] },
      uTunnelP: { value: 0 },
      uSoundTint: { value: SOUND_TINT[0] },
      uCapsuleTint: { value: 0 },
      uCapsuleRing: { value: new THREE.Vector3(0, 0, 0.22) },
      uHeroTint: { value: HERO_TINT[0] }
    };
    const layer = function (extra) { return Object.assign({}, COMMON, extra); };

    DUST_U = layer({
      uLayer: { value: 0 }, uSizeFactor: { value: 6.5 }, uPushScale: { value: 0.20 },
      uOpacity: { value: 0.20 }, uDisperse: { value: 0.03 }
    });
    OUTER_U = layer({
      uLayer: { value: 1 }, uSizeFactor: { value: 19.0 }, uPushScale: { value: 0.85 },
      uOpacity: { value: 0.24 * OPACITY[0] }, uDisperse: { value: 0.08 }
    });
    INNER_U = layer({
      uLayer: { value: 2 }, uSizeFactor: { value: 22.5 }, uPushScale: { value: 0.78 },
      uOpacity: { value: 0.82 * OPACITY[0] }, uDisperse: { value: 0.10 }
    });
    CORE_U = layer({
      uLayer: { value: 3 }, uSizeFactor: { value: 18.0 }, uPushScale: { value: 0.52 },
      uOpacity: { value: 0.62 * CORE_GLOW[0] }, uDisperse: { value: 0.08 }
    });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0.28, 6);

    /* Layer 0 — full-screen dim star dust */
    dustGroup = new THREE.Group();
    dustGeo = makeAttributes(dustCount, { kind: 'dust', size: [0.14, 0.40], alpha: [0.06, 0.20] });
    const dustPoints = new THREE.Points(dustGeo, makeMaterial(DUST_U));
    dustPoints.frustumCulled = false;
    dustGroup.add(dustPoints);
    scene.add(dustGroup);

    /* Build the 11 shared chapter shapes once for the inner spiral layer */
    makeRand(nebCount);
    buildChainCurve();
    const innerShapes = buildShapes(nebCount);
    const outerShapes = innerShapes.map(function (s, ci) {
      let bright = s.bright;
      if (ci === 0 || ci === 1) {
        /* Reference hero/disc are single-pool sculptures: mute the duplicate
           halo layer so rings and dark lanes stay crisp, never double-drawn. */
        bright = new Float32Array(s.bright);
        bright.fill(-1);
      }
      return { pos: deriveOuter(s.pos, ci, nebCount), path: s.path, col: s.col, bright: bright };
    });
    const coreShapes = innerShapes.map(function (s, ci) {
      const pos = deriveCore(s.pos, ci, coreCount, nebCount);
      const paths = new Float32Array(coreCount);
      const cols = new Float32Array(coreCount * 3);
      const brights = new Float32Array(coreCount);
      brights.fill(-1);
      for (let i = 0; i < coreCount; i++) {
        const sj = Math.floor(i * nebCount / coreCount);
        paths[i] = s.path[sj];
        const j = i * 3;
        if (ci === 0 || ci === 1) {
          /* Warm-platinum glowing nucleus sized to the reference orb / disc */
          const R = ci === 0 ? 0.68 : 0.36;
          const u = hash(i, 1) * 2 - 1, a = hash(i, 2) * TAU, s2 = Math.sqrt(1 - u * u);
          const rad = R * Math.pow(hash(i, 3), 1.8);
          pos[j] = Math.cos(a) * s2 * rad;
          pos[j + 1] = u * rad * 0.82;
          pos[j + 2] = Math.sin(a) * s2 * rad;
          const c = mulC(mixC(REF_C.warm, REF_C.gold, hash(i, 4) * 0.55), 0.82 + hash(i, 5) * 0.28);
          brights[i] = setCol(cols, j, c, 0.95);
        } else {
          cols[j] = s.col[sj * 3]; cols[j + 1] = s.col[sj * 3 + 1]; cols[j + 2] = s.col[sj * 3 + 2];
          if (ci === 10) brights[i] = s.bright[sj];
        }
      }
      return { pos: pos, path: paths, col: cols, bright: brights };
    });

    nebGroup = new THREE.Group();
    outerGroup = new THREE.Group();
    innerGroup = new THREE.Group();
    coreGroup = new THREE.Group();

    const outerGeo = makeMorphGeo(nebCount, outerShapes, {
      size: [0.30, 0.72], alpha: [0.32, 0.62], bias: 1.25
    });
    const outerPoints = new THREE.Points(outerGeo, makeMaterial(OUTER_U));
    outerPoints.frustumCulled = false;
    outerGroup.add(outerPoints);

    const innerGeo = makeMorphGeo(nebCount, innerShapes, {
      size: [0.30, 0.74], alpha: [0.36, 0.68], bias: 1.15
    });
    const innerPoints = new THREE.Points(innerGeo, makeMaterial(INNER_U));
    innerPoints.frustumCulled = false;
    innerGroup.add(innerPoints);

    coreGeo = makeMorphGeo(coreCount, coreShapes, {
      size: [0.28, 0.62], alpha: [0.28, 0.54], bias: 1.1
    });
    const corePoints = new THREE.Points(coreGeo, makeMaterial(CORE_U));
    corePoints.frustumCulled = false;
    coreGroup.add(corePoints);

    /* Crisp morphing wireframe skeleton for structured chapters */
    skeletonShapes = buildSkeletonShapes();
    skeletonGeo = new THREE.BufferGeometry();
    skeletonGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(skeletonShapes[0].pos), 3));
    skeletonGeo.setAttribute('aTarget', new THREE.BufferAttribute(new Float32Array(skeletonShapes[1].pos), 3));
    skeletonGeo.setAttribute('aTone', new THREE.BufferAttribute(new Float32Array(skeletonShapes[0].tone), 1));
    skeletonGeo.setAttribute('aToneTarget', new THREE.BufferAttribute(new Float32Array(skeletonShapes[1].tone), 1));
    skeletonMat = new THREE.ShaderMaterial({
      uniforms: { uMorph: { value: 0 }, uWeight: { value: 0 }, uOpacity: { value: 0.60 }, uBookFlip: { value: 0 } },
      vertexShader: SKELETON_VERTEX_SHADER,
      fragmentShader: SKELETON_FRAGMENT_SHADER,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    materials.push(skeletonMat);
    const skeletonLines = new THREE.LineSegments(skeletonGeo, skeletonMat);
    skeletonLines.frustumCulled = false;
    innerGroup.add(skeletonLines);

    const haloTex = makeHaloTexture();
    textures.push(haloTex);
    const wideHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, color: 0x3b82f6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.018
    }));
    wideHalo.scale.set(4.6, 4.6, 1);
    outerGroup.add(wideHalo);
    glowSprites.push({ sprite: wideHalo, base: 0.055, ambient: true });

    [[1.42, 0.20, 0xffe8b8], [1.75, 0.048, 0x8fd8ff]].forEach(function (cfg) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex, color: cfg[2], transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: cfg[1]
      }));
      sprite.scale.set(cfg[0], cfg[0], 1);
      glowSprites.push({ sprite: sprite, base: cfg[1] });
      coreGroup.add(sprite);
    });

    /* Restrained halo around each of the 7 compact network nodes */
    for (let n = 0; n < 7; n++) {
      const c = nodeCenter(n);
      const nodeSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex, color: n % 2 === 0 ? 0xfff2d2 : 0xa5f3ff,
        transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: 0
      }));
      const s = NODE_RADII[n] * 1.60;
      nodeSprite.scale.set(s, s, 1);
      nodeSprite.position.set(c.x, c.y, c.z);
      glowSprites.push({ sprite: nodeSprite, base: 0.018, node: true, nodeIdx: n });
      nebGroup.add(nodeSprite);
    }

    /* Three luminous blue light beads travelling along the 7-node chain */
    [0, 0.34, 0.67].forEach(function (offset) {
      const bead = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex, color: 0x7fe3ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
      }));
      bead.scale.set(0.30, 0.30, 1);
      glowSprites.push({ sprite: bead, base: 0.20, travel: true, offset: offset });
      nebGroup.add(bead);
    });

    layers = [
      { geo: outerGeo, shapes: outerShapes, u: OUTER_U, key: 'outer' },
      { geo: innerGeo, shapes: innerShapes, u: INNER_U, key: 'inner' },
      { geo: coreGeo,  shapes: coreShapes,  u: CORE_U,  key: 'core' }
    ];
    outerGroup.add(coreGroup);
    nebGroup.add(outerGroup, innerGroup);
    scene.add(nebGroup);
  }

  /* -------------------- Unified scroll-driven MorphSystem -------------------
     One global particle pool for every chapter. `position` holds currentShape,
     `aTarget` holds nextShape, and `aResidual` carries a bounded, decaying
     ghost of the outgoing morphology into the next one — no hard cut, no
     origin reset, no fade-out/in between chapters. */
  const MorphSystem = {
    residual: 0,
    flow: 0,
    handoff: function (prev, ci, morphT) {
      if (prev < 0 || !layers.length) return;
      const pi = Math.max(0, Math.min(SHAPE_COUNT - 1, prev));
      for (let k = 0; k < layers.length; k++) {
        const L = layers[k];
        const resAttr = L.geo.attributes.aResidual;
        const res = resAttr.array;
        const prevPos = L.shapes[pi].pos;
        const curPos = L.shapes[ci].pos;
        const fromPos = L.shapes[pi].pos;
        const toPos = L.shapes[Math.min(SHAPE_COUNT - 1, pi + 1)].pos;
        for (let n = 0; n < res.length; n++) {
          const carry = (prevPos[n] - curPos[n]) * 0.085;
          const delta = (lerp(fromPos[n], toPos[n], morphT) - curPos[n]) * 0.12;
          res[n] = clamp(carry + delta, -0.40, 0.40);
        }
        resAttr.needsUpdate = true;
      }
      this.residual = 1;
    },
    setPair: function (idx) {
      if (idx === currentIdx || !layers.length) return;
      const prev = currentIdx;
      const morphT = COMMON ? COMMON.uMorph.value : 0;
      currentIdx = idx;
      const ci = Math.max(0, Math.min(SHAPE_COUNT - 1, idx));
      const cj = Math.min(SHAPE_COUNT - 1, ci + 1);
      for (let k = 0; k < layers.length; k++) {
        const L = layers[k];
        L.geo.attributes.position.array.set(L.shapes[ci].pos);
        L.geo.attributes.position.needsUpdate = true;
        L.geo.attributes.aTarget.array.set(L.shapes[cj].pos);
        L.geo.attributes.aTarget.needsUpdate = true;
        L.geo.attributes.aPath.array.set(L.shapes[ci].path);
        L.geo.attributes.aPath.needsUpdate = true;
        L.geo.attributes.aPathTarget.array.set(L.shapes[cj].path);
        L.geo.attributes.aPathTarget.needsUpdate = true;
        L.geo.attributes.aCol.array.set(L.shapes[ci].col);
        L.geo.attributes.aCol.needsUpdate = true;
        L.geo.attributes.aColTarget.array.set(L.shapes[cj].col);
        L.geo.attributes.aColTarget.needsUpdate = true;
        L.geo.attributes.aBright.array.set(L.shapes[ci].bright);
        L.geo.attributes.aBright.needsUpdate = true;
        L.geo.attributes.aBrightTarget.array.set(L.shapes[cj].bright);
        L.geo.attributes.aBrightTarget.needsUpdate = true;
      }
      if (skeletonGeo && skeletonShapes) {
        skeletonGeo.attributes.position.array.set(skeletonShapes[ci].pos);
        skeletonGeo.attributes.position.needsUpdate = true;
        skeletonGeo.attributes.aTarget.array.set(skeletonShapes[cj].pos);
        skeletonGeo.attributes.aTarget.needsUpdate = true;
        skeletonGeo.attributes.aTone.array.set(skeletonShapes[ci].tone);
        skeletonGeo.attributes.aTone.needsUpdate = true;
        skeletonGeo.attributes.aToneTarget.array.set(skeletonShapes[cj].tone);
        skeletonGeo.attributes.aToneTarget.needsUpdate = true;
      }
      if (prev >= 0) this.handoff(prev, ci, morphT);
    }
  };
  function setShapePair(idx) { MorphSystem.setPair(idx); }

  /* Project the 7 live 3D node centres to viewport pixels so the DOM
     capsules always sit just outside their rings, never crossing the line. */
  window.__quietNodePositions = function () {
    if (!THREE || !camera || !nebGroup) return null;
    nebGroup.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const out = [];
    const v = new THREE.Vector3();
    for (let n = 0; n < 7; n++) {
      const c = nodeCenter(n);
      v.set(c.x, c.y, c.z).applyMatrix4(nebGroup.matrixWorld).project(camera);
      out.push({
        x: (v.x * 0.5 + 0.5) * window.innerWidth,
        y: (-v.y * 0.5 + 0.5) * window.innerHeight
      });
    }
    return out;
  };

  /* ------------------------------ Interaction ------------------------------ */
  function rebuildCapsuleShape() {
    if (!layers.length) return;
    const next = measureCapsule();
    if (capsuleMetrics && Math.abs(next.cy - capsuleMetrics.cy) < 0.002
        && Math.abs(next.cx - capsuleMetrics.cx) < 0.002) return;
    capsuleMetrics = next;
    const arr = new Float32Array(nebCount * 3);
    const paths = new Float32Array(nebCount);
    const cols = new Float32Array(nebCount * 3);
    const brights = new Float32Array(nebCount);
    for (let i = 0; i < nebCount; i++) SHAPE_BUILDERS[2](arr, paths, i, i * 3, cols, brights);
    const shape2 = { pos: arr, path: paths, col: cols, bright: brights };
    layers.forEach(function (L) {
      if (L.key === 'inner') L.shapes[2] = shape2;
      else if (L.key === 'outer') L.shapes[2] = {
        pos: deriveOuter(shape2.pos, 2, nebCount), path: shape2.path, col: cols, bright: brights
      };
      else {
        const cp = new Float32Array(coreCount), cc = new Float32Array(coreCount * 3);
        const cb = new Float32Array(coreCount);
        for (let i = 0; i < coreCount; i++) {
          const src = Math.floor(i * nebCount / coreCount);
          cp[i] = paths[src]; cb[i] = brights[src];
          cc[i * 3] = cols[src * 3]; cc[i * 3 + 1] = cols[src * 3 + 1]; cc[i * 3 + 2] = cols[src * 3 + 2];
        }
        L.shapes[2] = {
          pos: deriveCore(shape2.pos, 2, coreCount, nebCount), path: cp, col: cc, bright: cb
        };
      }
    });
    currentIdx = -1;
    setShapePair(Math.floor(smoothProgress));
  }

  /* Fit the particle letters to ~80% of the live viewport width, compensating
     for the nebula group scale so the headline stays bold on any aspect ratio. */
  let closingScale = 1;
  function rebuildClosingShape() {
    if (!layers.length || !camera) return;
    const baseScale = isMobile ? 0.36 : 1.0;
    const groupScale = baseScale * SCALE[10];
    const viewW = 2 * 6 * Math.tan(45 * Math.PI / 360) * camera.aspect;
    const g = sampleClosingText();
    /* Glyph coordinates are normalised by halfW, so closingScale maps
       [-1, 1] to 80% (desktop) / 84% (mobile) of the viewport width. */
    closingScale = viewW * (isMobile ? 0.42 : 0.40) / groupScale;
    const screenH = (g.halfH * 2 / g.halfW) * closingScale * groupScale
                  / (2 * 6 * Math.tan(45 * Math.PI / 360)) * window.innerHeight;
    const maxH = window.innerHeight * (isMobile ? 0.14 : 0.26);
    if (screenH > maxH) closingScale *= maxH / screenH;
    const arr = new Float32Array(nebCount * 3);
    const paths = new Float32Array(nebCount);
    const cols = new Float32Array(nebCount * 3);
    const brights = new Float32Array(nebCount).fill(-1);
    for (let i = 0; i < nebCount; i++) SHAPE_BUILDERS[10](arr, paths, i, i * 3, cols, brights);
    for (let n = 0; n < arr.length; n++) arr[n] *= closingScale;
    const shape10 = { pos: arr, path: paths, col: cols, bright: brights };
    layers.forEach(function (L) {
      if (L.key === 'inner') L.shapes[10] = shape10;
      else if (L.key === 'outer') L.shapes[10] = {
        pos: deriveOuter(shape10.pos, 10, nebCount), path: shape10.path, col: cols, bright: brights
      };
      else {
        const cp = new Float32Array(coreCount), cc = new Float32Array(coreCount * 3);
        const cb = new Float32Array(coreCount).fill(-1);
        for (let i = 0; i < coreCount; i++) {
          const sj = Math.floor(i * nebCount / coreCount);
          cp[i] = paths[sj]; cb[i] = brights[sj];
          cc[i * 3] = cols[sj * 3]; cc[i * 3 + 1] = cols[sj * 3 + 1]; cc[i * 3 + 2] = cols[sj * 3 + 2];
        }
        L.shapes[10] = {
          pos: deriveCore(shape10.pos, 10, coreCount, nebCount), path: cp, col: cc, bright: cb
        };
      }
    });
    window.__closingScale = closingScale;
    if (currentIdx === 10) { currentIdx = -1; setShapePair(10); }
  }

  function onResize() {
    if (renderer && camera && COMMON) {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      isMobile = width < 768;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      if (composer) {
        composer.setPixelRatio(pixelRatio);
        composer.setSize(width, height);
      }
      COMMON.uPixelRatio.value = pixelRatio;
      COMMON.uAspect.value = width / height;
      rebuildCapsuleShape();
      rebuildClosingShape();
    }
    buildStars();
  }

  function onPointerPosition(clientX, clientY, now, boost) {
    const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    const dt = Math.max(8, now - lastPointerAt);
    const speed = Math.hypot(nx - pointerNdc.x, ny - pointerNdc.y) / (dt / 16.667);
    pointerNdc.x = nx; pointerNdc.y = ny;
    pointerInsideStage = clientX > window.innerWidth * (isMobile ? 0.05 : 0.40);
    lastPointerAt = now;
    /* Only a very small, fast-decaying shimmer — never a spreading blast
       under the cursor or a persistent trail along the swipe path. */
    pointerSpeed = Math.min(0.45, pointerSpeed * 0.25 + speed * boost * 0.16);
  }
  function onPointerMove(e) { onPointerPosition(e.clientX, e.clientY, performance.now(), 1.6); }
  function onTouchMove(e) {
    if (e.touches && e.touches.length) {
      const t = e.touches[0];
      onPointerPosition(t.clientX, t.clientY, performance.now(), 2.0);
    }
  }
  function onScrollImpulse() { scrollImpulse = Math.min(1, scrollImpulse + 0.35); }

  let tagVec = null, tagCam = null;
  function updateTags(now) {
    if (!tagsWrap || !tagGroups.length || !tagsWrap.classList.contains('is-ready') || !THREE) return;
    if (!tagVec) { tagVec = new THREE.Vector3(); tagCam = new THREE.Vector3(); }
    const width = window.innerWidth, height = window.innerHeight;
    const scrollP = typeof window.__quietProgress === 'number' ? window.__quietProgress : smoothProgress;
    nebGroup.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const spinRate = typeof window.__quietSpinRate === 'number' ? window.__quietSpinRate : 1.0;
    for (let g = 0; g < tagGroups.length; g++) {
      const group = tagGroups[g];
      const ci = parseInt(group.getAttribute('data-chapter-tags'), 10) || 0;
      /* Strict non-overlapping handoff: no duplicate capsules between chapters */
      const weight = ci === 0 ? Math.max(0, Math.min(1, (0.62 - scrollP) / 0.22))
                   : ci === 1 ? Math.max(0, Math.min(1, (scrollP - 0.62) / 0.20, (1.82 - scrollP) / 0.28))
                   : 0;
      group.style.opacity = weight.toFixed(3);
      group.style.visibility = weight < 0.01 ? 'hidden' : 'visible';
      group.style.pointerEvents = weight < 0.35 ? 'none' : '';
      if (weight < 0.01) continue;
      const els = group.children;
      const anchors = TAG_ANCHORS[ci];
      const spin = ci === 0 ? heroSpin : orbitSpin;
      for (let k = 0; k < els.length; k++) {
        const el = els[k];
        const a = anchors[k];
        if (!a) continue;
        /* Exact same differential rotation as the vertex shader */
        const rXZ = Math.hypot(a[0], a[2]);
        const ang = spin * (1.40 / (0.50 + rXZ * 0.45));
        const c = Math.cos(ang), s = Math.sin(ang);
        tagVec.set(a[0] * c - a[2] * s, a[1], a[0] * s + a[2] * c);
        nebGroup.localToWorld(tagVec);
        tagCam.copy(tagVec).applyMatrix4(camera.matrixWorldInverse);
        tagVec.project(camera);
        const depth = Math.max(1.0, -tagCam.z);
        const x = (tagVec.x * 0.5 + 0.5) * width;
        const y = (-tagVec.y * 0.5 + 0.5) * height;
        const behind = tagCam.z > -0.2 || tagVec.z > 1;
        /* Reference depth cue: near chips slightly larger, far chips dim */
        const depthScale = clamp(15.5 / depth, 0.66, 1.10);
        const leftMask = clamp((x - width * 0.39) / (width * 0.07), 0, 1);
        const edgeMask = clamp((width * 0.96 - x) / (width * 0.06), 0, 1);
        const vis = behind ? 0 : weight * leftMask * edgeMask
                  * clamp((depth - 3.0) / 1.8, 0.30, 1);
        el.style.opacity = vis.toFixed(3);
        el.style.pointerEvents = vis < 0.25 ? 'none' : 'auto';
        el.style.zIndex = String(Math.round(1000 - depth * 10));
        el.style.setProperty('--tag-scale', depthScale.toFixed(3));
        el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1)
          + 'px,0) translate(-50%,-50%) scale(calc(var(--tag-scale, 1) * var(--tag-hover, 1)))';
      }
    }
  }

  function measureFps(now) {
    if (!fpsWindowStart) fpsWindowStart = now;
    fpsFrames++;
    if (now - fpsWindowStart < 1000) return;
    const fps = fpsFrames * 1000 / (now - fpsWindowStart);
    fpsFrames = 0; fpsWindowStart = now;
    if (fps < 32) {
      slowWindows++;
      if (slowWindows >= 1) {
        slowWindows = 0;
        if (pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio * 0.75); onResize(); }
        else if (perfFactor > 0.55) perfFactor = Math.max(0.55, perfFactor * 0.78);
      }
    } else {
      slowWindows = 0;
      if (fps > 52 && perfFactor < 1) perfFactor = Math.min(1, perfFactor * 1.06);
    }
  }

  function frame(now) {
    if (!running) return;
    const elapsed = lastTime ? Math.max(0, now - lastTime) : 16.667;
    const delta = Math.min(elapsed / 16.667, 2);
    lastTime = now;

    mouse.x += (pointerNdc.x - mouse.x) * 0.055 * delta;
    mouse.y += (pointerNdc.y - mouse.y) * 0.055 * delta;
    smoothNdc.x += (pointerNdc.x - smoothNdc.x) * 0.16 * delta;
    smoothNdc.y += (pointerNdc.y - smoothNdc.y) * 0.16 * delta;

    /* Silky fluid diffusion bound to the live cursor: energy rises smoothly
       while hovering / moving and decays back to zero on leave. No trail
       fields => never a smeared diffusion path across the sculpture. */
    const hovering = pointerInsideStage && (now - lastPointerAt < 1400);
    hoverEnergy += ((hovering ? 1 : 0) - hoverEnergy) * (hovering ? 0.11 : 0.12) * delta;
    const targetPush = Math.min(0.85, hoverEnergy * 0.46 + pointerSpeed * 0.55 + scrollImpulse * 0.12);
    push += (targetPush - push) * (targetPush > push ? 0.12 : 0.055) * delta;
    pointerSpeed *= Math.pow(0.90, delta);
    scrollImpulse *= Math.pow(0.80, delta);

    targetProgress = typeof window.__quietProgress === 'number' ? window.__quietProgress : 0;
    targetProgress = Math.max(0, Math.min(CHAPTER_COUNT - 1, targetProgress));
    /* Real-time driven spring with substeps: stable and responsive at any FPS */
    const pTotal = Math.min(elapsed / 16.667, 16);
    const subSteps = Math.max(1, Math.ceil(pTotal / 1.5));
    const pStep = pTotal / subSteps;
    for (let sp = 0; sp < subSteps; sp++) {
      progressVel += (targetProgress - smoothProgress) * 0.024 * pStep;
      progressVel *= Math.pow(0.76, pStep);
      smoothProgress += progressVel * pStep;
    }
    if (Math.abs(targetProgress - smoothProgress) < 0.045 && Math.abs(progressVel) < 0.020) {
      smoothProgress = targetProgress; progressVel = 0;
    }

    const p = Math.max(0, Math.min(SHAPE_COUNT - 1, smoothProgress));
    const idx = Math.max(0, Math.min(SHAPE_COUNT - 1, Math.floor(p)));
    const f = p - idx;
    const s = f * f * (3 - 2 * f);
    setShapePair(idx);
    const capsuleLock = Math.exp(-Math.pow((p - 2) / 0.36, 2));
    if (capsuleLock > 0.02) rebuildCapsuleShape();
    const pushScale = 1 - capsuleLock;
    const heroBoost = Math.exp(-Math.pow((p - 0.25) / 0.60, 2));
    const orbitBoost = Math.exp(-Math.pow((p - 1) / 0.55, 2));
    const musicBoost = Math.exp(-Math.pow((p - 5) / 0.45, 2));
    const closingBoost = Math.exp(-Math.pow((p - 10) / 0.45, 2));
    const spinRate = typeof window.__quietSpinRate === 'number' ? window.__quietSpinRate : 1.0;
    heroSpin += delta * 0.0085 * heroBoost * spinRate;
    orbitSpin += delta * 0.0110 * orbitBoost * spinRate;
    const mobileDim = isMobile ? (1 - Math.max(heroBoost, orbitBoost) * 0.42) : 1;

    /* Organic transition energy peaks mid-morph; previous-shape residual
       decays smoothly so particles never snap or reset at chapter boundaries. */
    MorphSystem.flow = Math.pow(Math.sin(f * Math.PI), 1.35);
    MorphSystem.residual *= Math.exp(-Math.max(0, elapsed) / 620);
    if (MorphSystem.residual < 0.003) MorphSystem.residual = 0;
    COMMON.uTime.value = now * 0.001;
    COMMON.uMorph.value = s;
    COMMON.uMorphFlow.value = MorphSystem.flow * (1 - capsuleLock * 0.92);
    COMMON.uResidual.value = MorphSystem.residual * (1 - capsuleLock);
    COMMON.uMouseNdc.value.set(smoothNdc.x, smoothNdc.y);
    COMMON.uTrail0.value.set(trail[0].x, trail[0].y);
    COMMON.uTrail1.value.set(trail[1].x, trail[1].y);
    const chainCalm = 1 - lerpArray(CHAIN_TINT, p) * 0.45;
    COMMON.uPush.value = push * pushScale * (1 + heroBoost * 0.20) * chainCalm;
    COMMON.uTrailPush0.value = 0;
    COMMON.uTrailPush1.value = 0;
    COMMON.uSpinY.value = lerpArray(SPIN_Y, p);
    COMMON.uSpinZ.value = lerpArray(SPIN_Z, p);
    COMMON.uHeroSpin.value = heroSpin;
    COMMON.uOrbitSpin.value = orbitSpin;
    const app = window.__quietAppearance || {};
    COMMON.uLightGain.value = typeof app.light === 'number' ? app.light : 1;
    COMMON.uWarmth.value = typeof app.warmth === 'number' ? app.warmth : 0;
    COMMON.uFlowAmp.value = lerpArray(FLOW_AMP, p);
    COMMON.uBreath.value = lerpArray(BREATH, p);
    COMMON.uVoid.value = lerpArray(VOID, p);
    COMMON.uVoidSize.value = lerpArray(VOID_SIZE, p);
    COMMON.uCoreGlow.value = lerpArray(CORE_GLOW, p);
    COMMON.uCorePos.value.set(lerpArray(CORE_X, p), lerpArray(CORE_Y, p));
    COMMON.uTiltTint.value = lerpArray(TILT_TINT, p);
    COMMON.uWaveTint.value = lerpArray(WAVE_TINT, p);
    COMMON.uMusicTint.value = lerpArray(MUSIC_TINT, p);
    COMMON.uBookTint.value = lerpArray(BOOK_TINT, p);
    COMMON.uBookFlip.value = typeof window.__quietBookFlip === 'number' ? window.__quietBookFlip : 0;
    COMMON.uBookScatter.value = typeof window.__quietBookScatter === 'number' ? window.__quietBookScatter : 0;
    COMMON.uOrbitTint.value = lerpArray(ORBIT_TINT, p);
    COMMON.uChainTint.value = lerpArray(CHAIN_TINT, p);
    COMMON.uFunnelTint.value = lerpArray(FUNNEL_TINT, p);
    COMMON.uClosingTint.value = lerpArray(CLOSING_TINT, p);
    COMMON.uClosingHover.value += ((typeof window.__closingHover === 'number' ? window.__closingHover : 0)
      - COMMON.uClosingHover.value) * (COMMON.uClosingHover.value < (window.__closingHover || 0) ? 0.22 : 0.07) * delta;
    COMMON.uClosingZone.value = typeof window.__closingZone === 'number' ? window.__closingZone : 0;
    COMMON.uTunnelTint.value = lerpArray(TUNNEL_TINT, p);
    COMMON.uTunnelP.value = typeof window.__quietTunnelProgress === 'number' ? window.__quietTunnelProgress : 0;
    COMMON.uSoundTint.value = lerpArray(SOUND_TINT, p);
    COMMON.uHeroTint.value = lerpArray(HERO_TINT, p);
    const glow = lerpArray(CORE_GLOW, p);
    const density = lerpArray(DENSITY, p);
    const inTunnel = Math.max(0, 1 - Math.abs(p - 4) * 1.4);
    const filmWeight = Math.exp(-Math.pow((p - 7) / 0.34, 2));
    const chainWeight = Math.exp(-Math.pow((p - 3) / 0.52, 2));
    const funnelWeight = Math.exp(-Math.pow((p - 8) / 0.45, 2));
    /* Chapter 2 particle outline must stay locked to the glass input box */
    COMMON.uCapsuleTint.value = capsuleLock;
    if (capsuleMetrics) COMMON.uCapsuleRing.value.set(
      capsuleMetrics.cx + capsuleMetrics.nx, capsuleMetrics.cy + capsuleMetrics.ny, capsuleMetrics.nr
    );
    const parallax = 1 - capsuleLock;
    const refSculpture = Math.max(Math.exp(-Math.pow(p / 0.55, 2)), orbitBoost);
    OUTER_U.uOpacity.value = ((0.29 - refSculpture * 0.06 + musicBoost * 0.08) * lerpArray(OPACITY, p)
                           + closingBoost * (isMobile ? 0.04 : 0.12)) * mobileDim;
    INNER_U.uOpacity.value = ((0.46 + refSculpture * 0.38 + musicBoost * 0.07) * lerpArray(OPACITY, p)
                           + closingBoost * (isMobile ? 0.07 : 0.20)) * mobileDim;
    CORE_U.uOpacity.value = (0.24 + refSculpture * 0.29) * (0.20 + glow * 0.80)
                          + closingBoost * (isMobile ? 0.04 : 0.12);
    DUST_U.uOpacity.value = 0.20 - filmWeight * 0.10 + inTunnel * 0.10;
    if (skeletonMat) {
      skeletonMat.uniforms.uMorph.value = COMMON.uMorph.value;
      skeletonMat.uniforms.uBookFlip.value = COMMON.uBookFlip.value;
      skeletonMat.uniforms.uWeight.value = lerpArray(SKELETON, p) * (1 - capsuleLock);
    }
    if (bloomPass) {
      const bloomScale = typeof app.bloom === 'number' ? app.bloom : 1;
      bloomPass.strength = lerpArray(BLOOM_STRENGTH, p) * bloomScale
        * (isMobile ? 0.72 : 1.0) * (1 - MorphSystem.flow * 0.28);
    }
    /* Particle pool stays alive in every chapter; only glow sprites recede
       behind the film poster wall so no bright blob competes with the posters. */
    nebGroup.visible = true;

    /* Camera FOV / position smoothed with the pointer => real 3D parallax */
    const targetFov = 45 + (Math.abs(mouse.x) * 1.8 + mouse.y * 0.8) * parallax;
    camera.fov += (targetFov - camera.fov) * 0.05 * delta;
    camera.position.x += (mouse.x * 0.48 * parallax - camera.position.x) * 0.06 * delta;
    camera.position.y += ((0.28 - mouse.y * 0.34 * parallax) * parallax - camera.position.y) * 0.06 * delta;
    camera.position.z += ((6 - Math.abs(mouse.x) * 0.20 * parallax) - camera.position.z) * 0.05 * delta;
    camera.lookAt(mouse.x * 0.10 * parallax, -mouse.y * 0.07 * parallax, 0);
    camera.updateProjectionMatrix();

    dustGroup.position.x = -mouse.x * 0.60 - smoothNdc.x * 0.18;
    dustGroup.position.y = mouse.y * 0.42;

    let mobileScale = 1.0;
    if (isMobile) {
      mobileScale = lerp(0.72, 0.50, Math.max(heroBoost, orbitBoost));
      mobileScale = lerp(mobileScale, 0.60, Math.exp(-Math.pow((p - 9) / 0.45, 2)));
      mobileScale = lerp(mobileScale, 0.36, Math.exp(-Math.pow((p - 10) / 0.45, 2)));
    }
    const scale = mobileScale * lerpArray(SCALE, p);
    const ownYWeight = isMobile ? clamp((p - 5.2) / 0.6, 0, 1) : 1;
    /* Whole-group liquid parallax follows the pointer; never carves out a hole.
       Near chapter 2 the group returns to identity so the outline is pixel-aligned. */
    nebGroup.position.x = (isMobile ? 0 : lerpArray(OFF_X, p)) * (1 - capsuleLock)
                        + mouse.x * 0.24 * parallax;
    const mobileClosingLift = isMobile ? 0.34 * Math.exp(-Math.pow((p - 10) / 0.45, 2)) : 0;
    nebGroup.position.y = (lerp(-0.35, lerpArray(OFF_Y, p), ownYWeight) + mobileClosingLift)
                        * (1 - capsuleLock) + mouse.y * 0.14 * parallax;
    nebGroup.scale.setScalar(lerp(scale, 1, capsuleLock));
    nebGroup.rotation.x = lerpArray(ROT_X, p) * (1 - capsuleLock)
                        + mouse.y * (0.22 + heroBoost * 0.08) * parallax;
    const vinylWeight = Math.max(0, 1 - Math.abs(p - 5) * 1.25);
    nebGroup.rotation.y = lerpArray(ROT_Y, p) * (1 - capsuleLock)
                        + mouse.x * (0.32 + heroBoost * 0.10) * parallax
                        + Math.sin(now * 0.00042) * 0.12 * vinylWeight;
    nebGroup.rotation.z = -mouse.x * 0.07 * parallax
                        + Math.sin(now * 0.00055) * 0.026 * funnelWeight;

    coreGroup.position.set(
      COMMON.uCorePos.value.x * (1 - capsuleLock),
      COMMON.uCorePos.value.y * (1 - capsuleLock),
      0.36 * (1 - capsuleLock)
    );
    const chainHeadNow = (now * 0.000115) % 1;
    const travelPt = [0, 0, 0];
    glowSprites.forEach(function (g) {
      if (g.travel) {
        const t = (chainHeadNow + g.offset) % 1;
        sampleChain(t, travelPt);
        g.sprite.position.set(travelPt[0], travelPt[1], travelPt[2] + 0.04);
        g.sprite.material.opacity = g.base * chainWeight * (0.75 + 0.25 * Math.sin(now * 0.006 + g.offset * 8));
        return;
      }
      g.sprite.material.opacity = g.node
        ? g.base * chainWeight * (0.72 + 0.90 * Math.exp(-Math.pow((g.nodeIdx / 6 - chainHeadNow) * 7.0, 2)))
        : (g.ambient ? g.base * lerpArray(OPACITY, p)
                     : g.base * (0.25 + glow * 0.75) * (1 - lerpArray(CLOSING_TINT, p))
                       * (1 - MorphSystem.flow * 0.55));
    });

    /* User particle density (0.40..1.40, default 1.0) scales the live draw
       range; 0.78 pool headroom lets the slider go both sparser and denser. */
    const userDensity = typeof window.__quietAppearance === 'object'
      && typeof window.__quietAppearance.density === 'number'
      ? clamp(window.__quietAppearance.density, 0.40, 1.40) : 1.0;
    const densitySpring = clamp(density * 0.78 * userDensity * perfFactor, 0.02, 1.0);
    for (let k = 0; k < layers.length; k++) {
      const L = layers[k];
      const factor = L.key === 'core' ? clamp((0.40 + glow * 0.60) * 0.78 * userDensity * perfFactor, 0.02, 1.0)
                                     : densitySpring;
      L.geo.setDrawRange(0, Math.max(60, Math.floor(L.geo.attributes.position.count * factor)));
    }
    dustGeo.setDrawRange(0, Math.max(100, Math.floor(dustCount * clamp(0.78 * userDensity * perfFactor, 0.02, 1.0))));

    window.__quietDebug = {
      push: +COMMON.uPush.value.toFixed(3), mouseX: +mouse.x.toFixed(3), mouseY: +mouse.y.toFixed(3),
      heroBoost: +heroBoost.toFixed(3), scale: +scale.toFixed(3), p: +p.toFixed(3),
      spinRate: +spinRate.toFixed(2),
      tiltX: +nebGroup.rotation.x.toFixed(3), tiltY: +nebGroup.rotation.y.toFixed(3)
    };
    renderStars(now);
    updateTags(now);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
    measureFps(now);
  }

  function start() {
    if (running || !renderer || !inView || document.hidden) return;
    running = true; lastTime = 0;
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  function onVisibilityChange() { if (document.hidden) stop(); else start(); }

  function destroy() {
    stop();
    if (intersectionObserver) intersectionObserver.disconnect();
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('scroll', onScrollImpulse);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (dustGeo) dustGeo.dispose();
    if (skeletonGeo) skeletonGeo.dispose();
    if (bloomPass) bloomPass.dispose();
    if (composer) composer.dispose();
    layers.forEach(function (L) { L.geo.dispose(); });
    materials.forEach(function (m) { m.dispose(); });
    textures.forEach(function (t) { t.dispose(); });
    glowSprites.forEach(function (g) { g.sprite.material.dispose(); });
    if (renderer) { renderer.dispose(); renderer.setSize(0, 0, false); }
    if (tagsWrap) tagsWrap.classList.remove('is-3d');
    if (nodeLabels) nodeLabels.classList.remove('is-3d');
    scene = camera = dustGroup = nebGroup = outerGroup = innerGroup = coreGroup = null;
    dustGeo = null;
    layers = [];
    materials = []; textures = []; glowSprites = [];
    COMMON = DUST_U = OUTER_U = INNER_U = CORE_U = null;
    composer = null; bloomPass = null; skeletonGeo = null; skeletonMat = null; skeletonShapes = null;
    renderer = null; intersectionObserver = resizeObserver = null;
    currentIdx = -1;
  }

  async function init() {
    if (motionQuery.matches || renderer) return;
    try {
      if (!THREE) THREE = await loadThree();
      const bloomApi = await loadBloom();
      if (motionQuery.matches) return;

      isMobile = window.innerWidth < 768;
      capsuleMetrics = measureCapsule();
      nebCount = isMobile ? 30000 : 112000;  // fine-grained inner sculpture + outer halo layers
      dustCount = isMobile ? 900 : 1900;     // subtle stage-depth dust
      coreCount = isMobile ? 2400 : 5800;    // compact warm-white / gold nucleus
      pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
      perfFactor = 1; slowWindows = 0; fpsFrames = 0; fpsWindowStart = 0;

      renderer = new THREE.WebGLRenderer({ canvas: spaceCanvas, alpha: true, antialias: false });
      renderer.setClearColor(0x000000, 0);
      buildScene();
      if (bloomApi) {
        try {
          composer = new bloomApi.EffectComposer(renderer);
          composer.addPass(new bloomApi.RenderPass(scene, camera));
          bloomPass = new bloomApi.UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            BLOOM_STRENGTH[0], 0.42, 0.44
          );
          composer.addPass(bloomPass);
          /* Transparent final composite: derives alpha from luminance so the
             deep-space body background shows through with no black rectangle. */
          const finalPass = new bloomApi.ShaderPass({
            uniforms: { tDiffuse: { value: null } },
            vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); float l=max(c.r,max(c.g,c.b)); float a=clamp(l*2.20,0.0,1.0); vec3 rgb=min(c.rgb/max(a,0.001),vec3(1.0)); gl_FragColor=vec4(rgb,a); }'
          });
          finalPass.material.transparent = true;
          composer.addPass(finalPass);
        } catch (e) { composer = null; bloomPass = null; }
      }
      buildStars();
      onResize();
      document.documentElement.classList.add('webgl-ready');
      targetProgress = typeof window.__quietProgress === 'number' ? window.__quietProgress : 0;
      smoothProgress = targetProgress;
      progressVel = 0;
      setShapePair(Math.floor(smoothProgress));
      rebuildClosingShape();

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: true });
      window.addEventListener('scroll', onScrollImpulse, { passive: true });
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVisibilityChange);

      intersectionObserver = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView) start(); else stop();
      }, { threshold: 0 });
      intersectionObserver.observe(document.body);

      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(onResize);
        resizeObserver.observe(document.body);
      }
      if (tagsWrap) { tagsWrap.classList.add('is-ready'); tagsWrap.classList.add('is-3d'); }
      if (nodeLabels) nodeLabels.classList.add('is-3d');
      start();
    } catch (error) {
      console.error('[hero-3d] initialization failed', error);
      destroy();
    }
  }

  function onMotionChange() { if (motionQuery.matches) destroy(); else init(); }
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
  else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);

  init();
}
