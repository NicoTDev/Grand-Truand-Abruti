import * as Phaser from 'phaser';

// Filtre « cinéma » maison (shader GLSL, WebGL seulement), appliqué à toute la caméra :
//   onde de choc (explosions), flou radial de vitesse, aberration chromatique,
//   étalonnage teal/orange, saturation, pluie (image mouillée), lueur de sirène sur les bords,
//   vignette, grain de pellicule, désaturation quand on va mourir.
// Tous les réglages sont des propriétés du contrôleur, modifiées à chaque image par Effects.js.

const NAME = 'FilterGTACinematic';

const FRAG = [
  '#pragma phaserTemplate(shaderName)',
  'precision highp float;',
  'uniform sampler2D uMainSampler;',
  'uniform vec2 uResolution;',
  'uniform float uTime;',
  'uniform float uAberration;',
  'uniform float uGrain;',
  'uniform float uRadial;',
  'uniform float uSamples;',
  'uniform vec2 uCenter;',
  'uniform vec4 uShock;',
  'uniform float uDesat;',
  'uniform float uExposure;',
  'uniform vec3 uEdgeTint;',
  'uniform float uVignette;',
  'uniform float uWet;',
  'uniform float uGrade;',
  'varying vec2 outTexCoord;',

  'float hash(vec2 p) {',
  '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
  '  p3 += dot(p3, p3.yzx + 33.33);',
  '  return fract((p3.x + p3.y) * p3.z);',
  '}',

  'vec3 sampleCA(vec2 p, vec2 off) {',
  '  return vec3(',
  '    texture2D(uMainSampler, p + off).r,',
  '    texture2D(uMainSampler, p).g,',
  '    texture2D(uMainSampler, p - off).b);',
  '}',

  'void main() {',
  '  vec2 uv = outTexCoord;',
  '  vec2 asp = vec2(uResolution.x / uResolution.y, 1.0);',
  '  float alpha = texture2D(uMainSampler, uv).a;',

  // onde de choc : un anneau qui pousse les pixels vers l'extérieur
  '  if (uShock.w > 0.001) {',
  '    vec2 d = (uv - uShock.xy) * asp;',
  '    float ring = length(d) - uShock.z;',
  '    float k = 1.0 - smoothstep(0.0, 0.09, abs(ring));',
  '    uv -= normalize(d + 0.00001) / asp * k * 0.035 * uShock.w;',
  '  }',

  '  vec2 cc = (uv - 0.5) * asp;',
  '  float r = length(cc);',
  '  vec2 caOff = (uv - 0.5) * uAberration * (0.5 + r * 2.5);',

  // flou radial (vitesse) + aberration chromatique : jusqu'à 16 x 3 lectures de texture par pixel
  '  vec3 col = vec3(0.0);',
  '  float total = 0.0;',
  '  vec2 toC = uv - uCenter;',
  '  for (int i = 0; i < 16; i++) {',
  '    if (float(i) >= uSamples) break;',
  '    float t = float(i) / max(uSamples - 1.0, 1.0);',
  '    vec2 p = uCenter + toC * (1.0 - uRadial * t);',
  '    float w = 1.0 - t * 0.6;',
  '    col += sampleCA(p, caOff) * w;',
  '    total += w;',
  '  }',
  '  col /= total;',

  // étalonnage : ombres bleu-vert, hautes lumières orangées, courbe en S, saturation
  '  col *= uExposure;',
  '  col = clamp(col, 0.0, 1.0);',
  '  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));',
  '  vec3 tone = mix(vec3(0.82, 0.96, 1.12), vec3(1.12, 1.0, 0.84), smoothstep(0.15, 0.75, l));',
  '  col *= mix(vec3(1.0), tone, uGrade);',
  '  col = clamp(col, 0.0, 1.0);',
  '  col = mix(col, col * col * (3.0 - 2.0 * col), 0.4 * uGrade);',
  '  l = dot(col, vec3(0.2126, 0.7152, 0.0722));',
  '  col = mix(vec3(l), col, (1.0 + 0.3 * uGrade + 0.15 * uWet) * (1.0 - uDesat));',
  '  col *= mix(vec3(1.0), vec3(0.86, 0.94, 1.1), uWet);',

  // sirène sur les bords, vignette, grain
  '  col += uEdgeTint * smoothstep(0.45, 1.0, r);',
  '  col *= 1.0 - uVignette * smoothstep(0.35, 1.05, r);',
  '  col += (hash(outTexCoord * uResolution + fract(uTime * 7.13) * 500.0) - 0.5) * uGrain;',
  '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);',
  '}',
].join('\n');

class CinematicNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager) {
    super(NAME, manager, null, FRAG);
  }

  setupUniforms(c, drawingContext) {
    const pm = this.programManager;
    pm.setUniform('uResolution', [drawingContext.width, drawingContext.height]);
    pm.setUniform('uTime', c.time);
    pm.setUniform('uAberration', c.aberration);
    pm.setUniform('uGrain', c.grain);
    pm.setUniform('uRadial', c.radial);
    pm.setUniform('uSamples', c.samples);
    pm.setUniform('uCenter', [c.centerX, c.centerY]);
    pm.setUniform('uShock', [c.shockX, c.shockY, c.shockRadius, c.shockStrength]);
    pm.setUniform('uDesat', c.desat);
    pm.setUniform('uExposure', c.exposure);
    pm.setUniform('uEdgeTint', c.edgeTint);
    pm.setUniform('uVignette', c.vignette);
    pm.setUniform('uWet', c.wet);
    pm.setUniform('uGrade', c.grade);
  }
}

export class CinematicController extends Phaser.Filters.Controller {
  constructor(camera) {
    super(camera, NAME);
    this.time = 0;
    this.aberration = 0.002;
    this.grain = 0.05;
    this.radial = 0;
    this.samples = 1;
    this.centerX = 0.5;
    this.centerY = 0.5;
    this.shockX = 0.5;
    this.shockY = 0.5;
    this.shockRadius = 0;
    this.shockStrength = 0;
    this.desat = 0;
    this.exposure = 1;
    this.edgeTint = [0, 0, 0];
    this.vignette = 0.55;
    this.wet = 0;
    this.grade = 1;
  }
}

// Ajoute le filtre (en espace écran) à une caméra. Renvoie null si pas de WebGL.
export function addCinematic(camera) {
  const renderer = camera.scene.sys.game.renderer;
  if (!renderer?.renderNodes || !camera.filters) return null;
  if (!renderer.renderNodes._nodeConstructors?.[NAME]) {
    renderer.renderNodes.addNodeConstructor(NAME, CinematicNode);
  }
  const controller = new CinematicController(camera);
  camera.filters.external.add(controller);
  return controller;
}
