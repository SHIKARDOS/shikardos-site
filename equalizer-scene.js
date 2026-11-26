import * as THREE from './vendor/three.min.js?v=20261029-r4';
import { sampleCurves } from './equalizer-math.js?v=20261029-r4';

// The graph is a view of one EQ state. No audio is decoded or processed here.
// Spectrum motion is a deterministic demonstration clock, not a measurement.
const W = 13.2;
const H = 6.35;
const GRAPH = { left: -5.63, right: 5.18, bottom: -1.89, top: 2.04 };
GRAPH.width = GRAPH.right - GRAPH.left;
GRAPH.height = GRAPH.top - GRAPH.bottom;
const COUNT = 256;
const MIN_F = 20;
const LOG_RANGE = Math.log(1000);
const COLORS = {
  bell: '#42c9d6', lowShelf: '#3e7bff', highShelf: '#b98bff',
  gravity: '#ff9250', crystal: '#cfeffa', selected: '#ffcf66',
};
const CURVE_STOPS = ['#3e7bff', '#42c9d6', '#57d6a8', '#daa520', '#e0a516', '#e0673f'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const frequencyX = (f) => GRAPH.left + clamp(Math.log(Math.max(MIN_F, f) / MIN_F) / LOG_RANGE, 0, 1) * GRAPH.width;
const gainY = (g) => GRAPH.bottom + (clamp(finite(g), -12, 12) + 12) / 24 * GRAPH.height;
const frequencyText = (f) => f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)} kHz` : `${Math.round(f)} Hz`;
const gainText = (g) => `${g > 0 ? '+' : ''}${finite(g).toFixed(1)} dB`;

function stateCopy(state = {}) {
  return {
    bands: (state.bands || []).map((b, i) => ({ ...b, id: b.id ?? `band-${i}`, frequency: finite(b.frequency, 1000), gain: finite(b.gain), q: finite(b.q, 1), enabled: b.enabled !== false })),
    gravity: clamp(finite(state.gravity), 0, 1),
    crystal: clamp(finite(state.crystal), 0, 1),
    bypass: Boolean(state.bypass),
    graphic: Boolean(state.graphic),
    selected: Number.isInteger(state.selected) ? state.selected : 0,
  };
}

function valueAt(values, frequency) {
  if (!values?.length) return 0;
  const at = clamp(Math.log(Math.max(MIN_F, frequency) / MIN_F) / LOG_RANGE, 0, 1) * (values.length - 1);
  const i = Math.floor(at);
  return finite(values[i]) + (finite(values[Math.min(i + 1, values.length - 1)]) - finite(values[i])) * (at - i);
}

function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function shapeOutline(shape, color, opacity) {
  const pts = shape.getPoints(16).map((p) => new THREE.Vector3(p.x, p.y, 0));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function disposeTree(object) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    const all = child.material ? (Array.isArray(child.material) ? child.material : [child.material]) : [];
    for (const material of all) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      for (const uniform of Object.values(material.uniforms || {})) if (uniform.value?.isTexture) textures.add(uniform.value);
    }
  });
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

/** Five views of the same graph. External HTML controls own the EQ state. */
export class EqualizerScene {
  constructor(canvas, { state, onBandChange = () => {}, onSelect = () => {} } = {}) {
    if (!canvas) throw new TypeError('EqualizerScene needs a canvas.');
    this.canvas = canvas;
    this.onBandChange = onBandChange;
    this.onSelect = onSelect;
    this.state = stateCopy(state);
    this.view = 'assembled';
    this.playing = true;
    this.time = 0;
    this.disposed = false;
    this.contextLost = false;
    this.visible = true;
    this.raf = 0;
    this.lastStamp = null;
    this.dirty = true;
    this.drag = null;
    this.viewProgress = 0;
    this.targetProgress = 0;
    this.orbit = new THREE.Vector2();
    this.targetOrbit = new THREE.Vector2();
    this.look = new THREE.Vector3();
    this.targetLook = new THREE.Vector3();
    this.zoom = 1;
    this.targetZoom = 1;
    this.cleanups = [];
    this.layerTextures = [];
    this.reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = this.reducedQuery.matches;
    this.mobile = window.matchMedia('(max-width: 680px)').matches;
    this.textureWidth = this.mobile ? 1280 : 2048;
    this.textureHeight = this.mobile ? 616 : 986;
    this.spectrumInput = new Float32Array(COUNT);
    this.spectrumOutput = new Float32Array(COUNT);
    this.peaks = new Float32Array(COUNT);
    this.curves = sampleCurves(this.state, COUNT);
    this.curveKey = '';
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.rayPlane = new THREE.Plane();
    this.worldPoint = new THREE.Vector3();
    this.localPoint = new THREE.Vector3();
    this.normal = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.oldTouchAction = canvas.style.touchAction;
    this.oldCursor = canvas.style.cursor;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.renderer.setClearColor(0x070a10, 0);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      this.root = new THREE.Group();
      this.scene.add(this.root);
      this.scene.add(new THREE.HemisphereLight(0xe2f6ff, 0x171522, 2.1));
      const key = new THREE.DirectionalLight(0xe6f7ff, 3.1);
      key.position.set(-3, 5, 8); this.scene.add(key);
      const warm = new THREE.DirectionalLight(0xffd59b, 1.4);
      warm.position.set(5, -2, 4); this.scene.add(warm);
      this.createLayers();
      this.createSpectrum();
      this.createNodes();
      this.createMeters();
      this.createConnections();
      this.createProbe();
      this.bind();
      this.resize();
      this.setState(this.state);
      this.setView('assembled');
      canvas.dataset.eqSceneReady = 'true';
      this.invalidate();
    } catch (error) {
      this.reportError('initialization', error);
      this.dispose();
      throw error;
    }
  }

  listen(target, name, fn, options) {
    target.addEventListener(name, fn, options);
    this.cleanups.push(() => target.removeEventListener(name, fn, options));
  }

  createLayer(name, label, color) {
    const group = new THREE.Group();
    group.name = name;
    this.root.add(group);
    const c = document.createElement('canvas');
    c.width = this.textureWidth; c.height = this.textureHeight;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas textures are unavailable.');
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), material);
    group.add(mesh);
    const layer = { name, group, canvas: c, ctx, texture, mesh, label, color, key: '' };
    this.layerTextures.push(layer);
    if (label) {
      layer.tag = this.makeLabel(label, color, 2.28, 0.27);
      layer.tag.position.set(-4.35, -2.58, 0.07);
      group.add(layer.tag);
      layer.tag.visible = false;
    }
    return layer;
  }

  makeLabel(text, color = '#d4e2e9', width = 2.1, height = 0.3) {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 80;
    const c = canvas.getContext('2d');
    c.font = '500 30px "Segoe UI", sans-serif'; c.textBaseline = 'middle';
    c.fillStyle = color; c.fillText(text, 10, 40);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    mesh.renderOrder = 15;
    return mesh;
  }

  createLayers() {
    this.base = this.createLayer('interface', '', '#b8c8d2');
    this.grid = this.createLayer('grid', '01  СЕТКА', '#8aa1b6');
    this.spectrum = this.createLayer('spectrum', '02  ДЕМОСПЕКТР', '#bdcedd');
    this.bandLayers = [];
    this.gravity = this.createLayer('gravity', '04  GRAVITY', '#ffae6b');
    this.crystal = this.createLayer('crystal', '05  CRYSTAL', '#cfeffa');
    this.total = this.createLayer('total', '06  СУММАРНЫЙ ОТКЛИК', '#f3d49a');
    this.base.group.position.z = -0.12;
    this.grid.group.position.z = -0.07;
    this.spectrum.group.position.z = -0.01;
    this.gravity.group.position.z = 0.045;
    this.crystal.group.position.z = 0.06;
    this.total.group.position.z = 0.08;

    const shape = roundedShape(W, H, 0.23);
    this.sheet = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), new THREE.MeshPhysicalMaterial({ color: 0x0c1420, transparent: true, opacity: 0.7, metalness: 0.28, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.14, side: THREE.DoubleSide, depthWrite: false }));
    this.sheet.position.z = -0.04; this.base.group.add(this.sheet);
    this.sheet.renderOrder = -5;
    const edge = shapeOutline(shape, 0x8eafc5, 0.31);
    edge.position.z = 0.012; this.base.group.add(edge);
    const fine = shapeOutline(roundedShape(W - 0.065, H - 0.065, 0.21), 0xd4e9f8, 0.08);
    fine.position.z = 0.02; this.base.group.add(fine);
    this.drawGrid();
  }

  begin(layer) {
    const c = layer.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    // Texture coordinates use an abstract 1320 × 635 design canvas.
    c.scale(layer.canvas.width / 1320, layer.canvas.height / 635);
    return c;
  }

  point(x, y) { return [(x + W / 2) * 100, (H / 2 - y) * 100]; }

  drawGrid() {
    const c = this.begin(this.grid);
    const [left, top] = this.point(GRAPH.left, GRAPH.top);
    const [right, bottom] = this.point(GRAPH.right, GRAPH.bottom);
    c.font = '500 14px "Segoe UI", sans-serif'; c.textBaseline = 'middle';
    for (let gain = -12; gain <= 12; gain += 3) {
      const y = this.point(0, gainY(gain))[1];
      c.beginPath(); c.moveTo(left, y); c.lineTo(right, y);
      c.strokeStyle = gain === 0 ? 'rgba(159,183,202,.45)' : 'rgba(123,145,164,.13)';
      c.lineWidth = gain === 0 ? 1.15 : 0.75; c.stroke();
      if (gain % 6 === 0) { c.fillStyle = gain === 0 ? '#c7d6e0' : '#8796a6'; c.textAlign = 'right'; c.fillText(`${gain > 0 ? '+' : ''}${gain}`, left - 22, y); }
    }
    const major = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    for (const f of major) {
      const x = this.point(frequencyX(f), 0)[0];
      c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom); c.strokeStyle = 'rgba(122,147,170,.17)'; c.lineWidth = 0.8; c.stroke();
      c.textAlign = 'center'; c.fillStyle = '#8a9bad'; c.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x, bottom + 23);
    }
    c.textAlign = 'left'; c.fillStyle = '#607d91'; c.font = '600 11px "Segoe UI", sans-serif';
    c.fillText('dB', left - 35, top - 17); c.textAlign = 'right'; c.fillText('Hz', right + 30, bottom + 23);
    this.grid.texture.needsUpdate = true;
  }

  drawInterface() {
    const c = this.begin(this.base);
    c.save();
    c.beginPath(); c.roundRect(3, 3, 1314, 629, 23); c.clip();
    let g = c.createLinearGradient(0, 0, 1320, 635);
    g.addColorStop(0, 'rgba(18,18,36,.93)'); g.addColorStop(0.48, 'rgba(6,13,22,.92)'); g.addColorStop(1, 'rgba(10,23,26,.95)'); c.fillStyle = g; c.fillRect(0, 0, 1320, 635);
    for (const [x, y, r, color] of [[210, 160, 470, 'rgba(65,47,111,.18)'], [1090, 340, 510, 'rgba(35,116,129,.13)'], [760, 540, 430, 'rgba(163,123,48,.075)']]) {
      g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 1320, 635);
    }
    // A glass highlight, not a fictional enclosure.
    g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, 'rgba(189,223,247,.038)'); g.addColorStop(1, 'rgba(189,223,247,0)'); c.fillStyle = g; c.fillRect(0, 0, 1320, 100);
    c.font = '650 32px "Segoe UI", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#70d8e3'; c.fillText('EQ', 50, 54);
    c.font = '600 12px "Segoe UI", sans-serif'; c.fillStyle = '#a2b2c2'; c.fillText('SHIKARDOS AUDIO', 124, 53);
    c.fillStyle = this.state.bypass ? '#97a2ae' : '#d9c491'; c.fillText(this.state.bypass ? 'BYPASS' : this.state.graphic ? 'GRAPHIC' : 'PARAMETRIC', 124, 71);
    c.font = '500 13px "Segoe UI", sans-serif'; c.textAlign = 'right';
    c.fillStyle = '#cae5ed'; c.fillText(`CRYSTAL  ${Math.round(this.state.crystal * 100)}%`, 1040, 53);
    c.fillStyle = '#e5ad78'; c.fillText(`GRAVITY  ${Math.round(this.state.gravity * 100)}%`, 1244, 53);
    c.strokeStyle = 'rgba(160,192,213,.10)'; c.beginPath(); c.moveTo(48, 88); c.lineTo(1272, 88); c.stroke();
    const b = this.state.bands[this.state.selected];
    if (b) {
      const values = [['ЧАСТОТА', frequencyText(b.frequency)], ['УСИЛЕНИЕ ПОЛОСЫ', gainText(b.gain)], ['Q', finite(b.q, 1).toFixed(2)]];
      for (let i = 0; i < values.length; i++) {
        const x = 80 + i * 205;
        c.textAlign = 'left'; c.fillStyle = '#8095a9'; c.font = '600 10px "Segoe UI", sans-serif'; c.fillText(values[i][0], x, 573);
        c.fillStyle = '#dce8ef'; c.font = '600 21px "Segoe UI", sans-serif'; c.fillText(values[i][1], x, 601);
      }
      const kind = b.type === 'lowShelf' ? 'LOW SHELF' : b.type === 'highShelf' ? 'HIGH SHELF' : 'BELL';
      c.font = '600 13px "Segoe UI", sans-serif'; c.fillStyle = COLORS[b.type] || COLORS.bell; c.fillText(`●  ${kind}`, 716, 596);
      c.textAlign = 'right'; c.fillStyle = '#869bad'; c.fillText(`ПОЛОСА ${this.state.selected + 1} / ${this.state.bands.length}`, 1235, 596);
    }
    c.restore(); this.base.texture.needsUpdate = true;
  }

  curvePath(c, values) {
    c.beginPath();
    for (let i = 0; i < values.length; i++) {
      const x = GRAPH.left + i / (values.length - 1) * GRAPH.width;
      const [px, py] = this.point(x, gainY(values[i]));
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
  }

  drawCurve(layer, values, color, strength = 1, main = false) {
    const c = this.begin(layer);
    if (!values?.length || strength <= 0) { layer.texture.needsUpdate = true; return; }
    const [left, top] = this.point(GRAPH.left, GRAPH.top);
    const [right, bottom] = this.point(GRAPH.right, GRAPH.bottom);
    const zero = this.point(0, gainY(0))[1];
    c.save(); c.beginPath(); c.rect(left - 5, top - 8, right - left + 10, bottom - top + 16); c.clip();
    let lineColor = color;
    if (main) { lineColor = c.createLinearGradient(left, 0, right, 0); CURVE_STOPS.forEach((v, i) => lineColor.addColorStop(i / (CURVE_STOPS.length - 1), v)); }
    this.curvePath(c, values); c.lineTo(right, zero); c.lineTo(left, zero); c.closePath();
    c.fillStyle = lineColor; c.globalAlpha = (main ? 0.10 : 0.055) * strength; c.fill();
    for (const [width, blur, alpha] of (main ? [[11, 17, 0.22], [5, 6, 0.55], [2.1, 0, 1]] : [[7, 12, 0.16], [3, 4, 0.42], [1.3, 0, 0.92]])) {
      this.curvePath(c, values); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = lineColor; c.lineWidth = width;
      c.shadowColor = main ? '#73d5d9' : color; c.shadowBlur = blur; c.globalAlpha = alpha * strength; c.stroke();
    }
    if (main) { this.curvePath(c, values); c.shadowBlur = 0; c.strokeStyle = '#effcff'; c.globalAlpha = 0.34 * strength; c.lineWidth = 0.6; c.stroke(); }
    c.restore(); layer.texture.needsUpdate = true;
  }

  makeSpectrum(color, opacity) {
    const positions = new Float32Array(COUNT * 2 * 3), alpha = new Float32Array(COUNT * 2), indices = [];
    for (let i = 0; i < COUNT; i++) {
      alpha[i * 2] = 0; alpha[i * 2 + 1] = 1;
      if (i < COUNT - 1) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aLevel', new THREE.BufferAttribute(alpha, 1)); geometry.setIndex(indices);
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
      vertexShader: 'attribute float aLevel; varying float vLevel; void main(){vLevel=aLevel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 uColor;uniform float uOpacity;varying float vLevel;void main(){float a=pow(vLevel,2.6)*uOpacity;gl_FragColor=vec4(uColor,a);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const fill = new THREE.Mesh(geometry, material); fill.frustumCulled = false;
    const edgeGeometry = new THREE.BufferGeometry();
    edgeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(edgeGeometry, new THREE.LineBasicMaterial({ color, opacity: opacity * 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    line.frustumCulled = false;
    this.spectrum.group.add(fill, line);
    return { fill, line, positions, edge: edgeGeometry.attributes.position.array, opacity };
  }

  createSpectrum() {
    this.inputSpectrum = this.makeSpectrum('#7389a4', 0.13);
    this.outputSpectrum = this.makeSpectrum('#d7e9f8', 0.27);
    this.inputSpectrum.fill.position.z = 0.003; this.inputSpectrum.line.position.z = 0.004;
    this.outputSpectrum.fill.position.z = 0.006; this.outputSpectrum.line.position.z = 0.007;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.peakLines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.29, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.peakLines.position.z = 0.01; this.peakLines.frustumCulled = false; this.spectrum.group.add(this.peakLines);
  }

  glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.12, 'rgba(255,255,255,.40)'); g.addColorStop(0.32, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  createNodes() {
    this.nodeGroup = new THREE.Group(); this.total.group.add(this.nodeGroup);
    this.nodes = []; this.hits = [];
    this.nodeGlow = this.glowTexture();
  }

  reconcileBands() {
    const old = this.bandLayers.length;
    if (old === this.state.bands.length && this.nodes.length === old && this.reconciledGraphic===this.state.graphic) return;
    this.reconciledGraphic=this.state.graphic;
    for (const layer of this.bandLayers) {
      this.root.remove(layer.group); disposeTree(layer.group);
      this.layerTextures.splice(this.layerTextures.indexOf(layer), 1);
    }
    this.bandLayers = [];
    // Node materials share one glow texture, which belongs to the scene.
    for (const node of this.nodes) {
      this.nodeGroup.remove(node.group);
      node.group.traverse((o) => { o.geometry?.dispose(); if (o.material) o.material.dispose(); });
    }
    this.nodes = []; this.hits = [];
    this.state.bands.forEach((band, index) => {
      const layer = this.createLayer(`band-${index}`, index === 0 ? (this.state.graphic ? '03  ПОЛОСЫ GEQ' : '03  ПОЛОСЫ PEQ') : `03  ПОЛОСА ${index + 1}`, COLORS[band.type] || COLORS.bell);
      this.bandLayers.push(layer);
      const group = new THREE.Group(); this.nodeGroup.add(group);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nodeGlow, color: COLORS[band.type] || COLORS.bell, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      glow.scale.set(0.82, 0.82, 1); group.add(glow);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.014, 8, 40), new THREE.MeshBasicMaterial({ color: COLORS[band.type] || COLORS.bell, transparent: true, opacity: 0.9, toneMapped: false }));
      rim.position.z = 0.017; group.add(rim);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.093, 20, 12), new THREE.MeshPhysicalMaterial({ color: 0x173949, emissive: COLORS[band.type] || COLORS.bell, emissiveIntensity: 0.35, metalness: 0.18, roughness: 0.18, clearcoat: 1 }));
      core.scale.z = 0.42; group.add(core);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), new THREE.MeshBasicMaterial({ color: 0xe9fcff, toneMapped: false }));
      dot.position.z = 0.047; group.add(dot);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.userData.bandIndex = index; group.add(hit); this.hits.push(hit);
      this.nodes.push({ group, glow, rim, core, dot, hit });
    });
  }

  createMeters() {
    this.meters = [];
    const glowMap = this.nodeGlow;
    for (let i = 0; i < 2; i++) {
      const group = new THREE.Group(); group.position.set(5.67 + i * 0.2, GRAPH.bottom, 0.08); this.base.group.add(group);
      const track = new THREE.Mesh(new THREE.PlaneGeometry(0.078, GRAPH.height), new THREE.MeshBasicMaterial({ color: 0x364148, transparent: true, opacity: 0.55 }));
      track.position.y = GRAPH.height / 2; group.add(track);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.061, 1), new THREE.MeshBasicMaterial({ color: i ? 0xc8e57b : 0x6ed5b6, toneMapped: false }));
      bar.position.z = 0.01; group.add(bar);
      const cap = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: i ? 0xd8f297 : 0xa9ffe2, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.48, toneMapped: false }));
      cap.scale.set(0.4, 0.4, 1); group.add(cap);
      this.meters.push({ group, bar, cap });
    }
    const label = this.makeLabel('L · R', '#8fadb9', 0.55, 0.16);
    label.position.set(5.92, -2.2, 0.08); this.base.group.add(label);
  }

  createConnections() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 128), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.connections = new THREE.LineSegments(geometry, new THREE.LineDashedMaterial({ color: 0xb2ccd4, transparent: true, opacity: 0.3, dashSize: 0.06, gapSize: 0.07, depthWrite: false }));
    this.connections.frustumCulled = false; this.root.add(this.connections);
  }

  createProbe(){
    this.probeFrequency=1000;
    this.probeGroup=new THREE.Group();this.root.add(this.probeGroup);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(48),3));
    this.probeLine=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xddc493,transparent:true,opacity:.58,depthWrite:false}));this.probeLine.frustumCulled=false;this.probeGroup.add(this.probeLine);
    this.probeDots=Array.from({length:4},(_,i)=>{const dot=new THREE.Mesh(new THREE.SphereGeometry(.045,12,8),new THREE.MeshBasicMaterial({color:[0xffcf66,0xff9250,0xcfeffa,0x8ce2df][i],depthTest:false}));this.probeGroup.add(dot);return dot;});
  }
  setProbe(frequency){this.probeFrequency=clamp(frequency,20,20000);this.invalidate();}
  setSpread(value){this.view='layers';this.targetProgress=clamp(value,0,1);this.updateFocus();if(this.reduced)this.snapPose();this.invalidate();}
  updateProbe(){
    const layers=[this.bandLayers[this.state.selected],this.gravity,this.crystal,this.total],curves=[this.curves.bands[this.state.selected],this.curves.gravity,this.curves.crystal,this.curves.total];
    const x=frequencyX(this.probeFrequency),a=this.probeLine.geometry.attributes.position;let n=0;
    layers.forEach((layer,i)=>{if(!layer)return;const y=gainY(this.state.bypass?0:valueAt(curves[i],this.probeFrequency))+layer.group.position.y,z=layer.group.position.z+.06;this.probeDots[i].position.set(x,y,z);a.setXYZ(n++,x,GRAPH.bottom+layer.group.position.y,z);a.setXYZ(n++,x,GRAPH.top+layer.group.position.y,z);const sum=this.total.group;a.setXYZ(n++,x,y,z);a.setXYZ(n++,x,gainY(valueAt(this.curves.total,this.probeFrequency))+sum.position.y,sum.position.z+.06);});
    this.probeLine.geometry.setDrawRange(0,n);a.needsUpdate=true;
  }

  setState(next) {
    if (this.disposed) return;
    this.state = stateCopy(next);
    const key = JSON.stringify([this.state.bands, this.state.gravity, this.state.crystal, this.state.bypass]);
    const recalc = key !== this.curveKey;
    if (recalc) { this.curves = sampleCurves(this.state, COUNT); this.curveKey = key; }
    this.reconcileBands();
    this.state.bands.forEach((band, i) => {
      const layer = this.bandLayers[i];
      const color = COLORS[band.type] || COLORS.bell;
      const bandKey = JSON.stringify(band);
      if (layer.key !== bandKey) { this.drawCurve(layer, this.curves.bands[i], color, band.enabled ? 1 : 0.2); layer.key = bandKey; }
      const node = this.nodes[i], selected = i === this.state.selected;
      const activeColor = selected ? COLORS.selected : color;
      node.group.position.set(frequencyX(band.frequency), gainY(valueAt(this.curves.total, band.frequency)), 0.13);
      node.rim.material.color.set(activeColor); node.glow.material.color.set(activeColor); node.core.material.emissive.set(activeColor);
      node.core.material.color.set(selected ? 0x6c501a : 0x17333e);
      node.rim.scale.setScalar(selected ? 1.2 : 1);
      node.glow.material.opacity = band.enabled ? (selected ? 0.95 : 0.6) : 0.18;
      node.dot.visible = selected;
      node.core.material.emissiveIntensity = selected ? 0.62 : 0.3;
    });
    if (recalc) {
      this.drawCurve(this.gravity, this.curves.gravity, COLORS.gravity, this.state.gravity > 0 ? 1 : 0.18);
      this.drawCurve(this.crystal, this.curves.crystal, COLORS.crystal, this.state.crystal > 0 ? 1 : 0.18);
      this.drawCurve(this.total, this.curves.total, '#b5e9d7', 1, true);
    }
    this.drawInterface();
    this.updateFocus();
    this.updateSpectrum(0);
    this.invalidate();
  }

  setView(view) {
    if (this.disposed) return;
    this.view = ['assembled', 'layers', 'band', 'gravity', 'crystal'].includes(view) ? view : 'assembled';
    this.targetProgress = this.view === 'assembled' ? 0 : 1;
    const poses = { assembled: [-0.035, 0.035], layers: [-0.24, -0.24], band: [-0.16, -0.15], gravity: [-0.20, 0.17], crystal: [-0.20, -0.17] };
    const [pitch, yaw] = poses[this.view]; this.targetOrbit.set(pitch, yaw);
    this.updateFocus();
    if (this.reduced) this.snapPose();
    this.invalidate();
  }

  updateFocus() {
    const b = this.state.bands[this.state.selected];
    this.targetLook.set(0, 0, 0);
    this.targetZoom = 1;
    if (this.view === 'band' && b) { this.targetLook.set(frequencyX(b.frequency) * 0.55, gainY(valueAt(this.curves.total, b.frequency)) * 0.12, 0.25); this.targetZoom = 1.28; }
    if (this.view === 'gravity') { this.targetLook.set(-0.55, 0.08, 0.15); this.targetZoom = 1.05; }
    if (this.view === 'crystal') { this.targetLook.set(0.55, 0.08, 0.15); this.targetZoom = 1.05; }
  }

  setPlaying(playing) {
    this.playing = Boolean(playing);
    this.lastStamp = null;
    this.invalidate();
  }

  snapPose() {
    this.viewProgress = this.targetProgress;
    this.orbit.copy(this.targetOrbit);
    this.look.copy(this.targetLook);
    this.zoom = this.targetZoom;
  }

  pose(dt) {
    const a = this.reduced ? 1 : 1 - Math.exp(-dt * 7.5);
    this.viewProgress += (this.targetProgress - this.viewProgress) * a;
    this.orbit.lerp(this.targetOrbit, a); this.look.lerp(this.targetLook, a);
    this.zoom += (this.targetZoom - this.zoom) * a;
    const t = this.viewProgress;
    this.root.rotation.set(this.orbit.x, this.orbit.y, 0);
    const position = (layer, z, y) => {const start=layer===this.total?0:layer===this.crystal?.06:layer===this.gravity?.12:this.bandLayers.includes(layer)?.2:layer===this.spectrum?.4:layer===this.grid?.5:.65;const end=layer===this.total?.55:layer===this.crystal?.7:layer===this.gravity?.8:1;const u=clamp((t-start)/(end-start),0,1),phase=u*u*(3-2*u);layer.group.position.z = layer.assembledZ + (z - layer.assembledZ) * phase; layer.group.position.y = y * phase; };
    this.base.assembledZ = -0.12; position(this.base, -1.35, -0.56);
    this.grid.assembledZ = -0.07; position(this.grid, -0.88, -0.36);
    this.spectrum.assembledZ = -0.01; position(this.spectrum, -0.35, -0.15);
    this.bandLayers.forEach((layer, i) => {
      layer.assembledZ = 0.015 + i * 0.002;
      position(layer, 0.15 + i * Math.min(0.2, 0.7 / Math.max(1, this.bandLayers.length - 1)), 0.04 + i * 0.075);
    });
    this.gravity.assembledZ = 0.045; position(this.gravity, 1.10, 0.38);
    this.crystal.assembledZ = 0.06; position(this.crystal, 1.66, 0.62);
    this.total.assembledZ = 0.08; position(this.total, 2.25, 0.88);
    const focused = this.view === 'gravity' ? this.gravity : this.view === 'crystal' ? this.crystal : this.view === 'band' ? this.bandLayers[this.state.selected] : null;
    let opacityMoving = false;
    for (const layer of this.layerTextures) {
      const isBand = this.bandLayers.includes(layer);
      if (layer.tag) {
        const named = this.view === 'layers' ? !isBand || layer === this.bandLayers[0] : layer === focused || layer === this.total;
        layer.tag.visible = t > 0.16 && named;
        layer.tag.material.opacity = clamp((t - 0.16) / 0.7, 0, 1);
      }
      let opacity = 1;
      if (focused && layer !== focused && layer !== this.total && layer !== this.base) opacity = 0.25;
      if (layer === this.total && focused) opacity = 0.55;
      if (this.state.bypass && layer !== this.base && layer !== this.grid && layer !== this.total) opacity *= 0.25;
      if (isBand) {
        const selected = layer === this.bandLayers[this.state.selected];
        opacity *= t < 0.01 ? (selected ? 0.5 : 0.23) : 0.8;
      }
      layer.mesh.material.opacity += (opacity - layer.mesh.material.opacity) * a;
      if (Math.abs(opacity - layer.mesh.material.opacity) > 0.005) opacityMoving = true;
    }
    this.updateConnections(t);
    this.updateProbe();
    const aspect = Math.max(0.25, this.camera.aspect);
    const halfHeight = 3.75 + t * 0.95;
    const halfWidth = 7.28 + t * 0.3;
    const distance = Math.max(halfHeight, halfWidth / aspect) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) + 2.6 * t;
    this.camera.position.set(this.look.x, this.look.y, distance / this.zoom);
    this.camera.lookAt(this.look.x, this.look.y, this.look.z);
    return opacityMoving || Math.abs(this.targetProgress - t) > 0.001 || this.orbit.distanceToSquared(this.targetOrbit) > 0.000001 || this.look.distanceToSquared(this.targetLook) > 0.000001 || Math.abs(this.zoom - this.targetZoom) > 0.001;
  }

  updateConnections(t) {
    this.connections.visible = t > 0.2;
    if (!this.connections.visible) return;
    const attr = this.connections.geometry.attributes.position;
    let n = 0;
    for (let i = 0; i < Math.min(this.nodes.length, 128); i++) {
      const b = this.state.bands[i], layer = this.bandLayers[i], node = this.nodes[i];
      if (!b.enabled) continue;
      const x = frequencyX(b.frequency);
      attr.setXYZ(n++, x, gainY(valueAt(this.curves.bands[i], b.frequency)) + layer.group.position.y, layer.group.position.z + 0.01);
      attr.setXYZ(n++, x, node.group.position.y + this.total.group.position.y, this.total.group.position.z + 0.09);
    }
    this.connections.geometry.setDrawRange(0, n); attr.needsUpdate = true;
    this.connections.computeLineDistances(); this.connections.material.opacity = t * 0.22;
  }

  updateSpectrum(dt) {
    const time = this.time;
    const beat = Math.pow(Math.max(0, Math.sin(time * 3.3)), 7);
    const p = this.peakLines.geometry.attributes.position;
    for (let i = 0; i < COUNT; i++) {
      const x = i / (COUNT - 1);
      // Stable analytic harmonics, with broad bass and vocal resonances.
      const low = Math.exp(-Math.pow((x - 0.23 - Math.sin(time * 0.37) * 0.016) / 0.1, 2)) * (0.22 + beat * 0.26);
      const body = Math.exp(-Math.pow((x - 0.51) / 0.23, 2)) * (0.20 + 0.055 * Math.sin(time * 1.7));
      const air = Math.exp(-Math.pow((x - 0.77) / 0.12, 2)) * (0.14 + 0.07 * Math.sin(time * 0.9 + 1));
      const comb = 0.39 + 0.37 * Math.pow(Math.sin(x * 112 + Math.sin(time * 0.8) * 0.85), 6) + 0.24 * Math.pow(Math.sin(x * 219 - time * 0.48), 8);
      const envelope = Math.pow(Math.sin(Math.PI * x), 0.65);
      const input = clamp((0.025 + (low + body + air) * comb) * envelope, 0, 0.88);
      // Spectrum height uses a fixed 60 dB display span. PEq + the two
      // effect curves shift this display; the PEq control nodes use total.
      const output = clamp(input + finite(this.curves.combined?.[i] ?? this.curves.total[i]) / 60, 0, 0.94);
      this.spectrumInput[i] = input; this.spectrumOutput[i] = output;
      this.peaks[i] = !this.spectrumInitialized ? output : dt ? Math.max(output, this.peaks[i] - dt * 0.10) : this.peaks[i];
      this.writeSpectrumVertex(this.inputSpectrum, i, input);
      this.writeSpectrumVertex(this.outputSpectrum, i, output);
      const px = GRAPH.left + x * GRAPH.width, py = GRAPH.bottom + this.peaks[i] * GRAPH.height * 0.76;
      const span = this.peaks[i] - output > 0.015 ? 0.017 : 0;
      p.setXYZ(i * 2, px - span, py, 0); p.setXYZ(i * 2 + 1, px + span, py, 0);
    }
    for (const s of [this.inputSpectrum, this.outputSpectrum]) {
      s.fill.geometry.attributes.position.needsUpdate = true; s.line.geometry.attributes.position.needsUpdate = true;
    }
    p.needsUpdate = true;
    this.meters.forEach((meter, i) => {
      const level = clamp(0.26 + beat * 0.24 + 0.12 * Math.sin(time * 1.3 + i * 0.53) + 0.05 * Math.sin(time * 4 + i), 0.08, 0.79);
      const height = level * GRAPH.height;
      meter.bar.scale.y = height; meter.bar.position.y = height / 2; meter.cap.position.y = height;
    });
    this.nodes.forEach((node, i) => { const selected = i === this.state.selected; node.glow.scale.setScalar((selected ? 0.94 : 0.72) + beat * 0.06); });
    this.spectrumInitialized = true;
  }

  writeSpectrumVertex(spectrum, index, amplitude) {
    const x = GRAPH.left + index / (COUNT - 1) * GRAPH.width, y = GRAPH.bottom + amplitude * GRAPH.height * 0.76;
    const a = index * 6, b = index * 3;
    spectrum.positions[a] = x; spectrum.positions[a + 1] = GRAPH.bottom; spectrum.positions[a + 2] = 0;
    spectrum.positions[a + 3] = x; spectrum.positions[a + 4] = y; spectrum.positions[a + 5] = 0;
    spectrum.edge[b] = x; spectrum.edge[b + 1] = y; spectrum.edge[b + 2] = 0.004;
  }

  setPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    this.root.updateMatrixWorld(true); this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return true;
  }

  bind() {
    this.listen(this.canvas, 'pointerdown', (event) => {
      if (event.button !== 0 || this.drag || this.contextLost) return;
      if (!this.setPointer(event)) return;
      const hit = this.raycaster.intersectObjects(this.hits, false)[0];
      this.drag = { id: event.pointerId, kind: hit ? 'band' : 'orbit', index: hit?.object.userData.bandIndex, x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
      this.canvas.style.cursor = 'grabbing';
      if (hit) this.onSelect(this.drag.index);
      event.preventDefault(); this.invalidate();
    });
    this.listen(this.canvas, 'pointermove', (event) => {
      if (!this.drag) {
        if (!this.setPointer(event)) return;
        this.canvas.style.cursor = this.raycaster.intersectObjects(this.hits, false).length ? 'pointer' : 'grab';
        return;
      }
      if (event.pointerId !== this.drag.id) return;
      event.preventDefault();
      if (this.drag.kind === 'orbit') {
        this.targetOrbit.y = clamp(this.targetOrbit.y + (event.clientX - this.drag.x) * 0.004, -0.55, 0.55);
        this.targetOrbit.x = clamp(this.targetOrbit.x + (event.clientY - this.drag.y) * 0.003, -0.5, 0.33);
        this.drag.x = event.clientX; this.drag.y = event.clientY;
        if (this.reduced) this.snapPose();
      } else if (this.setPointer(event)) {
        // Intersect the node's own plane, so the first drag does not jump
        // from the elevated control surface down to the curve texture.
        this.worldPoint.set(0, 0, 0.13);
        this.total.group.localToWorld(this.worldPoint);
        this.total.group.getWorldQuaternion(this.quaternion);
        this.normal.set(0, 0, 1).applyQuaternion(this.quaternion);
        this.rayPlane.setFromNormalAndCoplanarPoint(this.normal, this.worldPoint);
        if (this.raycaster.ray.intersectPlane(this.rayPlane, this.localPoint)) {
          this.total.group.worldToLocal(this.localPoint);
          const ratio = clamp((this.localPoint.x - GRAPH.left) / GRAPH.width, 0, 1);
          const frequency = MIN_F * Math.exp(ratio * LOG_RANGE);
          const gain = clamp((this.localPoint.y - GRAPH.bottom) / GRAPH.height * 24 - 12, -12, 12);
          this.onBandChange(this.drag.index, frequency, gain);
        }
      }
      this.invalidate();
    });
    const release = (event) => {
      if (!this.drag || (event.pointerId != null && this.drag.id !== event.pointerId)) return;
      const id = this.drag.id; this.drag = null;
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
      this.canvas.style.cursor = 'grab'; this.invalidate();
    };
    this.listen(this.canvas, 'pointerup', release);
    this.listen(this.canvas, 'pointercancel', release);
    this.listen(this.canvas, 'lostpointercapture', release);
    this.listen(this.canvas, 'webglcontextlost', (event) => {
      event.preventDefault(); this.contextLost = true; this.stopFrames(); release({});
      this.reportError('context-lost', new Error('Графический контекст потерян. Доступен плоский вид.'), true);
    });
    this.listen(this.canvas, 'webglcontextrestored', () => {
      this.contextLost = false;
      for (const layer of this.layerTextures) layer.texture.needsUpdate = true;
      this.nodeGlow.needsUpdate = true;
      this.resize(); this.invalidate();
      this.canvas.dispatchEvent(new CustomEvent('eq-scene-restored'));
    });
    this.listen(document, 'visibilitychange', () => { if (document.hidden) this.stopFrames(); else { this.lastStamp = null; this.invalidate(); } });
    this.listen(this.reducedQuery, 'change', (event) => { this.reduced = event.matches; if (this.reduced) this.snapPose(); this.lastStamp = null; this.invalidate(); });
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(this.canvas);
    this.intersection = new IntersectionObserver((entries) => {
      this.visible = entries.some((entry) => entry.isIntersecting);
      if (this.visible) { this.lastStamp = null; this.invalidate(); } else this.stopFrames();
    }, { rootMargin: '0px', threshold: 0 });
    this.intersection.observe(this.canvas);
  }

  resize() {
    if (this.disposed || !this.renderer) return;
    const width = Math.max(1, this.canvas.clientWidth), height = Math.max(1, this.canvas.clientHeight);
    this.mobile = width < 681;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.25 : 1.5));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  invalidate() {
    if (this.disposed) return;
    this.dirty = true;
    if (!this.raf && this.visible && !document.hidden && !this.contextLost) this.raf = requestAnimationFrame((stamp) => this.frame(stamp));
  }

  stopFrames() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0; this.lastStamp = null;
  }

  frame(stamp) {
    this.raf = 0;
    if (this.disposed || !this.visible || document.hidden || this.contextLost) { this.lastStamp = null; return; }
    const interval = 1000 / (this.mobile ? 24 : 30);
    if (this.lastStamp != null && stamp - this.lastStamp < interval - 1) { this.raf = requestAnimationFrame((s) => this.frame(s)); return; }
    const dt = this.lastStamp == null ? 1 / 30 : Math.min(0.08, (stamp - this.lastStamp) / 1000);
    this.lastStamp = stamp;
    const run = this.playing && !this.reduced;
    if (run) this.time += dt;
    const moving = this.pose(dt);
    if (run || this.dirty) this.updateSpectrum(run ? dt : 0);
    try { this.renderer.render(this.scene, this.camera); }
    catch (error) { this.contextLost = true; this.reportError('render', error); return; }
    this.canvas.dataset.eqFrames=String((Number(this.canvas.dataset.eqFrames)||0)+1);this.canvas.dataset.eqViewState=this.view;this.canvas.dataset.eqSpreadProgress=this.viewProgress.toFixed(3);
    this.dirty = false;
    if (run || moving || this.drag) this.raf = requestAnimationFrame((s) => this.frame(s));
    else this.lastStamp = null;
  }

  reportError(reason, error, recoverable = false) {
    this.canvas.dispatchEvent(new CustomEvent('eq-scene-error', { detail: { reason, message: error?.message || String(error), recoverable } }));
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.stopFrames();
    this.resizeObserver?.disconnect(); this.intersection?.disconnect();
    for (const cleanup of this.cleanups) cleanup(); this.cleanups.length = 0;
    if (this.drag && this.canvas.hasPointerCapture(this.drag.id)) this.canvas.releasePointerCapture(this.drag.id);
    this.drag = null;
    if (this.scene) disposeTree(this.scene);
    this.nodeGlow?.dispose();
    this.renderer?.renderLists?.dispose(); this.renderer?.dispose();
    this.canvas.style.touchAction = this.oldTouchAction;
    this.canvas.style.cursor = this.oldCursor;
    delete this.canvas.dataset.eqSceneReady;
  }
}
