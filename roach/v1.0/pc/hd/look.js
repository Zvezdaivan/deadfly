// 材質同光影：一個補丁加落全部 MeshStandardMaterial。
// 1. 離線計好嘅反射光（立體格點）代替單一環境光；2. 掃描返嚟嘅表面細節；3. 反光按客廳四壁校正位置
import * as T from '../vendor/three.module.js';
import { LITE, surfOf } from '../js/kit.js';
import { blob, get } from './net.js';
import { DEF, SCENE } from '../js/scene.js';
const GF = DEF ? 'gi_' + SCENE : 'gi', cut = (s) => DEF ? s.replace(/vec3 giLamp\(vec3 p, vec3 n\) \{[^\n]*\n/, 'vec3 giLamp(vec3 p, vec3 n) { return vec3(0.); }\n').replace(/ if \(p\.x > -48\.4[^;]*;/, '').replace(/ if \(vWP\.x > -48\.4[^}]*\}/, '').replace('max(.12, 3.14159', 'max(.85, 3.14159').replace('return a * max(', 'return vec3(.15, .14, .132) + a * max(') : s; // 廁所燈、枱燈淨係屋企有
const base = new URL(LITE ? 'tex/s/' : 'tex/', import.meta.url), U = { giA: { value: null }, giB: { value: null }, giO: { value: new T.Vector3() }, giS: { value: new T.Vector3() }, giD: { value: new T.Vector3() }, giM: { value: 1 }, giBath: { value: 1 }, sfA: { value: null }, sfN: { value: null }, giL: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, giC: { value: [0, 1, 2, 3].map(() => new T.Vector4()) } }; export const look = U;
const bits = async (n) => { const b = await createImageBitmap(await blob(new URL(n, base)), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
// 層：0 批盪 1 木 2 粗布 3 皮／膠 4 金屬 5 瓷同光面膠 6 石屎地磚 7 棉；[層, 每單位重複, 顏色深淺, 粗糙度, 凹凸]
const KIND = { wall: [0, .085, .3, .2, .55], wood: [1, .13, .55, .5, .5], linen: [2, .42, .45, .3, .9], leather: [3, .3, .25, .3, .8], metal: [5, .2, .12, .7, .15], gloss: [5, .16, .28, .5, .35], stone: [6, .07, .35, .5, .5], cotton: [7, .8, .5, .3, .8], skin: [3, 1.1, .1, .25, .35], none: [0, 0, 0, 0, 0] };
export const surface = (m, k) => { m.userData.surf = k; };
const kind = (m) => KIND[surfOf(m)] || KIND.none;
const VP = `varying vec3 vWP; varying vec3 vLP; varying vec3 vLN;
`, VS = `
{ vec4 w0 = vec4(transformed, 1.); 
#ifdef USE_INSTANCING
 w0 = instanceMatrix * w0;
#endif
 vWP = (modelMatrix * w0).xyz; vLP = position; vLN = normal; }
`;
const FP = `varying vec3 vWP; varying vec3 vLP; varying vec3 vLN; uniform vec4 sfK; uniform float sfL;
uniform mediump sampler3D giA; uniform mediump sampler3D giB; uniform highp sampler2DArray sfA; uniform highp sampler2DArray sfN; uniform vec3 giO, giS, giD; uniform float giM, giBath;
#ifdef PHONE
uniform vec4 giL[4], giC[4]; // 手機：電視、枱燈、電腦、廁所燈直接加入漫射光，唔使逐盞計反光
vec3 one(vec4 L, vec4 C, vec3 p, vec3 n) { vec3 l = L.xyz - p; float d2 = dot(l, l), i = inversesqrt(d2 + .01), k = max(0., 1. - d2 * d2 / (L.w * L.w * L.w * L.w)); return C.rgb * (max(0., dot(n, l) * i) * k * k * i * sqrt(i) * C.a); }
vec3 giLamp(vec3 p, vec3 n) { if (p.x > -23.5) return p.z < 18.8 ? one(giL[0], giC[0], p, n) + one(giL[1], giC[1], p, n) : vec3(0.); return p.z > 18.8 ? one(giL[3], giC[3], p, n) : one(giL[2], giC[2], p, n); }
#endif
vec3 giAt(vec3 p, vec3 n) { vec3 q = clamp((p + n * .6 - giO) / giS + .5 / giD, .5 / giD, 1. - .5 / giD); vec3 a = texture(giA, q).rgb, d = (texture(giB, q).rgb - .5) * 4.; a *= a * giM; float k = giBath; if (p.x > -48.4 && p.x < -24.4 && p.z > 18.8 && p.z < 38.4) a *= k; return a * max(.12, 3.14159 + 2.0944 * dot(d, n)); }
`;
const SURF = `
if (sfK.x > 0.) { vec3 an = abs(vLN); vec3 sp = vLP * sfK.x; vec2 uv = an.y > max(an.x, an.z) ? sp.xz : an.x > an.z ? sp.zy : sp.xy; vec3 dx = dFdx(sp), dy = dFdy(sp); vec2 ux = an.y > max(an.x, an.z) ? dx.xz : an.x > an.z ? dx.zy : dx.xy, uy = an.y > max(an.x, an.z) ? dy.xz : an.x > an.z ? dy.zy : dy.xy;
 
#ifdef PHONE
 vec4 sa = texture(sfA, vec3(uv, sfL)); vec2 sn = texture(sfN, vec3(uv, sfL)).xy * 2. - 1.;
#else
 vec4 sa = textureGrad(sfA, vec3(uv, sfL), ux, uy); vec2 sn = textureGrad(sfN, vec3(uv, sfL), ux, uy).xy * 2. - 1.;
#endif
 diffuseColor.rgb *= 1. + (sa.r - .5) * 2. * sfK.y; roughnessFactor = clamp(roughnessFactor + (sa.g - .5) * sfK.z, .04, 1.);
 vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), c0 = cross(q1, normal), c1 = cross(normal, q0); vec3 tt = c0 * ux.x + c1 * uy.x, bb = c0 * ux.y + c1 * uy.y; float dt = max(dot(tt, tt), dot(bb, bb)); if (dt > 0.) { float iv = inversesqrt(dt); normal = normalize(normal + (tt * sn.x + bb * sn.y) * iv * sfK.w); } }
`;
const GI = `
{ vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 gi = giAt(vWP, wn); float gl = dot(gi, vec3(.3, .55, .15));
#ifdef PHONE
 gi += giLamp(vWP, wn);
#endif
 irradiance = gi; if (vWP.x > -48.4 && vWP.x < -24.4 && vWP.z > 18.8 && vWP.z < 38.4) { reflectedLight.directDiffuse *= giBath; reflectedLight.directSpecular *= giBath; } radiance *= clamp(gl * .55, .06, 1.6); }
`;
let ENV = null;
const f1 = (v) => v.toFixed(2), envChunk = () => ENV ??= box(T.ShaderChunk.envmap_physical_pars_fragment.replace(/(reflectVec = transformDirectionByInverseViewMatrix\( reflectVec, viewMatrix \);)/, `$1
 if (vWP.x > -23.5 && vWP.z < 18.7) { vec3 bx = mix(vec3(-23., 0., -18.), vec3(33., 25., 18.), step(vec3(0.), reflectVec)); vec3 tt = (bx - vWP) / (reflectVec + sign(reflectVec) * 1e-4 + 1e-5); float t0 = max(0., min(tt.x, min(tt.y, tt.z))); reflectVec = normalize(vWP + reflectVec * t0 - vec3(4., 12., 11.)); }`));
const box = (s) => { if (!DEF) return s; const [a, b, c, d, e, f] = DEF.envBox.map(f1), p = DEF.probe.map(f1).join(); return s.replace('vWP.x > -23.5 && vWP.z < 18.7', `vWP.x > ${a} - .8 && vWP.x < ${d} + .8 && vWP.z > ${c} - .8 && vWP.z < ${f} + .8`).replace('vec3(-23., 0., -18.)', `vec3(${a}, ${b}, ${c})`).replace('vec3(33., 25., 18.)', `vec3(${d}, ${e}, ${f})`).replace('vec3(4., 12., 11.)', `vec3(${p})`); };
export async function loadLook(gl) {
  const [a, n, g, j] = await Promise.all([bits('surf_a.webp'), bits('surf_n.webp'), bits(GF + '.webp'), get(new URL(GF + '.json', base)).then((r) => r.json())]);
  const arr = (d) => { const t = new T.DataArrayTexture(new Uint8Array(d.data.buffer), d.width, d.width, 8); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 1 : 8; t.needsUpdate = true; return t; }; U.sfA.value = arr(a); U.sfN.value = arr(n);
  const [W, H, D] = j.dim, vol = (off) => { const o = new Uint8Array(W * H * D * 4); for (let i = 0; i < W * H * D; i++) { const y = (i / W) | 0, x = i % W, s = (y * W * 2 + x + off) * 4; o[i * 4] = g.data[s]; o[i * 4 + 1] = g.data[s + 1]; o[i * 4 + 2] = g.data[s + 2]; o[i * 4 + 3] = 255; } const t = new T.Data3DTexture(o, W, H, D); t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  U.giA.value = vol(0); U.giB.value = vol(W); U.giO.value.set(...j.org); U.giD.value.set(W, H, D); U.giS.value.set(W, H, D).multiplyScalar(j.st); U.giM.value = j.max;
  const P = T.MeshStandardMaterial.prototype; P.onBeforeCompile = function (s) {
    const k = kind(this); Object.assign(s.uniforms, U, { sfK: { value: new T.Vector4(k[1], k[2], k[3], k[4]) }, sfL: { value: k[0] } });
    s.vertexShader = VP + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (LITE ? '#define PHONE\n' : '') + cut(FP)).replace('#include <envmap_physical_pars_fragment>', envChunk()).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SURF).replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '') + cut(GI));
  }; P.customProgramCacheKey = () => 'hd11';
}
export const refresh = (scene) => scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) m.needsUpdate = true; });
