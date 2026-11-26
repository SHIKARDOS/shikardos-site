import {graphicBands,GRAPHIC_FREQUENCIES} from './graphic-eq.js?v=20261029-r4';
import {createEqInspector} from './eq-inspector.js?v=20261029-r4';
import { DEFAULT_BANDS, sampleCurves, responseAt, dragBandToGain } from './equalizer-math.js?v=20261029-r4';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const freqText = f => f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)} kHz` : `${Math.round(f)} Hz`;
const gainText = g => `${g > 0 ? '+' : ''}${g.toFixed(1)} dB`;
const viewText = {
  assembled: "The familiar screen. Glowing nodes sit on the equalizer's combined curve.",
  layers: "One screen unfolded into depth: grid, spectrum, bands, effects and the combined curve. They all use the same settings.",
  band: "A close-up of the selected band. Frequency, gain and width change its contribution to the combined curve.",
  gravity: "GRAVITY brings out bass, body and fullness. The control adjusts its actual profile.",
  crystal: "CRYSTAL brings out highs, air and detail. Its profile is shown separately from the PEq bands.",
};
const flatText = {
  assembled: "The combined band response and individual contours share one scale. You can move the nodes.",
  layers: "The band, GRAVITY and CRYSTAL contours share one scale. The 3D scene separates them in depth.",
  band: "The selected band’s contribution is highlighted. The point remains on the combined EQ curve.",
  gravity: "The GRAVITY profile is highlighted. Adjust its strength with the control in settings.",
  crystal: "The CRYSTAL profile is highlighted. Adjust its strength with the control in settings.",
};
const initialState = () => ({ bands: DEFAULT_BANDS.map(b => ({ ...b })), selected: 0, gravity: .3, crystal: .4, bypass: false });
const X = f => 60 + Math.log(f / 20) / Math.log(1000) * 880;
const Y = g => 260 - clamp(g, -12, 12) / 12 * 170;
if (typeof document !== 'undefined') document.querySelectorAll('[data-equalizer]').forEach(root => initEqualizer(root));

// Injectable loader permits lifecycle checks without WebGL or a browser.
export function initEqualizer(root, { loadScene = () => import('./equalizer-scene.js?v=20261029-r4') } = {}) {
  if (root.dataset.eqReady) return;
  const q = s => root.querySelector(s);
  const frame = q('.eq-frame'), canvas = q('canvas'), flat = q('[data-eq-flat]');
  if (!frame || !canvas || !flat) return;
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const listen = (element, event, handler) => element?.addEventListener(event, handler, { signal: events.signal });
  const put = (selector, text) => { const element = q(selector); if (element) element.textContent = text; };
  let state = initialState(), curves = sampleCurves(state), scene = null, observer = null;
  let view = 'assembled', playing = !media.matches, ready = false, generation = 0, nextBandId = 0;
  let wanted3d = new URLSearchParams(window.location.search).get('render') !== '2d';
  let mode = 'flat', disposed = false, drag = null;
  let kind='parametric',probe=1000,inspector=null,layerAmount=0;
  const bank={parametric:state,graphic:{...initialState(),bands:graphicBands(),gravity:0,crystal:0,graphic:true}};
  if(q('[data-eq-kind]')){
    inspector=createEqInspector(root,frequency=>{probe=frequency;inspector.update(state,probe);scene?.setProbe?.(probe);renderFlat();});
    const rack=document.createElement('div');rack.className='eq-graphic-rack';rack.setAttribute('aria-label',"Ten graphic equalizer bands");
    rack.innerHTML="<div class=\"eq-rack-caption\"><strong>GEq · ten fixed frequencies</strong><span>Select GEq to move the sliders.</span></div><div class=\"eq-faders\">"+GRAPHIC_FREQUENCIES.map((f,i)=>`<label><output data-geq-value="${i}">0</output><input data-geq="${i}" type="range" min="-12" max="12" step=".1" value="0" aria-label="GEq ${freqText(f)}, decibels"><span>${f>=1000?f/1000+'k':f}</span></label>`).join('')+'</div>';
    (q('[data-eq-control-stack]')||root.querySelector('.eq-theatre')).append(rack);
    rack.querySelectorAll('input').forEach(input=>listen(input,'input',()=>{if(kind!=='graphic')return;state.selected=Number(input.dataset.geq);state.bands[state.selected].gain=Number(input.value);clearPreset();update();}));
  }
  function setKind(next){
    if(!Object.hasOwn(bank,next)||next===kind)return;
    releaseDrag();bank[kind]=state;kind=next;state=bank[kind];clearPreset();update(true);setView('assembled');
  }
  root.querySelectorAll('[data-eq-kind]').forEach(button=>listen(button,'click',()=>setKind(button.dataset.eqKind)));


  function clearPreset() {
    root.querySelectorAll('[data-eq-preset]').forEach(button => button.setAttribute('aria-pressed', 'false'));
  }
  function renderFlat() {
    const path = arr => arr.map((y, i) => `${i ? 'L' : 'M'}${X(curves.frequencies[i]).toFixed(2)},${Y(y).toFixed(2)}`).join(' ');
    const colors = { bell: '#42c9d6', lowShelf: '#3e7bff', highShelf: '#b98bff' };
    const focusEffect = view === 'gravity' || view === 'crystal';
    const effect = name => `<path d="${path(curves[name])}" fill="none" stroke="${name === 'gravity' ? '#ff9250' : '#cfeffa'}" opacity="${view === name ? 1 : focusEffect || view === 'band' ? .13 : .65}" stroke-width="${view === name ? 3 : 1.5}"/>`;
    flat.innerHTML = `<svg viewBox="0 0 1000 530" role="img" aria-label="Equalizer frequency response"><rect x="15" y="30" width="970" height="465" rx="26" fill="#0c141e" stroke="#64808c"/><text x="60" y="70" fill="#7ddce7" font-size="22" font-family="Segoe UI">EQ / SHIKARDOS</text>${[-12, -6, 0, 6, 12].map(g => `<path d="M60,${Y(g)}H940" stroke="#7893a8" opacity="${g === 0 ? .35 : .12}"/><text x="30" y="${Y(g) + 5}" fill="#77919e" font-size="11">${g}</text>`).join('')}${[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map(f => `<path d="M${X(f)},90V430" stroke="#7893a8" opacity=".1"/><text x="${X(f)}" y="455" text-anchor="middle" fill="#77919e" font-size="11">${f >= 1000 ? f / 1000 + 'k' : f}</text>`).join('')}${effect('gravity')}${effect('crystal')}<path d="M${X(probe)},90V430" stroke="#ddc493" stroke-dasharray="3 6" opacity=".65"/>${curves.bands.map((a, i) => `<path d="${path(a)}" fill="none" stroke="${colors[state.bands[i].type]}" opacity="${focusEffect ? .12 : i === state.selected ? .9 : view === 'band' ? .12 : .4}" stroke-width="${i === state.selected ? 2 : 1.5}"/>`).join('')}<path d="${path(curves.total)}" fill="none" stroke="#8ce2df" stroke-width="3" opacity="${focusEffect || view === 'band' ? .4 : 1}"/>${state.bands.map((b, i) => `<g data-eq-node="${i}" class="eq-flat-node${!b.enabled || state.bypass ? ' is-inactive' : ''}"><title>Band ${i + 1}: ${freqText(b.frequency)}, ${gainText(b.gain)}${b.enabled ? '' : ", disabled"}</title><circle cx="${X(b.frequency)}" cy="${Y(responseAt(state, b.frequency))}" r="${i === state.selected ? 12 : 9}" fill="${!b.enabled ? '#14222c' : i === state.selected ? '#ffcf66' : colors[b.type]}" stroke="#e5f1ee" stroke-width="${i === state.selected ? 2 : 1}"/><circle cx="${X(b.frequency)}" cy="${Y(responseAt(state, b.frequency))}" r="25" fill="transparent"/></g>`).join('')}<text x="60" y="482" fill="#8ba1ae" font-size="12">20 Hz — 20 kHz · ±12 dB · calculated at 48 kHz</text></svg>`;
  }
  function syncPresentation() {
    const is3d = mode === '3d', active = is3d && playing && !media.matches && !document.body.classList.contains('lira-cinema-open');
    const focus = root.ownerDocument.activeElement;
    frame.classList.toggle('is-3d', is3d);
    frame.setAttribute('aria-busy', String(mode === 'loading'));
    canvas.tabIndex = is3d ? 0 : -1; canvas.setAttribute('aria-hidden', String(!is3d));
    flat.tabIndex = is3d ? -1 : 0; flat.setAttribute('aria-hidden', String(is3d));
    if (!is3d && focus === canvas) flat.focus({ preventScroll: true });
    if (is3d && focus === flat) canvas.focus({ preventScroll: true });
    const render = q('[data-eq-render]'); if (render) render.disabled = mode === 'loading';
    put('[data-eq-render]', is3d ? "Simple diagram" : mode === 'loading' ? "Opening the 3D view…" : mode === 'failed' || mode === 'recovering' ? "Try 3D" : "3D scene");
    put('[data-eq-render-label]', is3d ? "LIVE EQUALIZER" : mode === 'loading' ? "PREPARING THE 3D SCENE" : "2D MODEL");
    const play = q('[data-eq-play]'); if (play) { play.disabled = !is3d || media.matches; play.setAttribute('aria-pressed', String(active)); }
    put('[data-eq-play]', media.matches ? "Motion is disabled in your system settings" : !is3d ? "Motion is available in 3D" : active ? "Pause motion" : "Resume motion");
    put('[data-eq-view-copy]', (is3d ? viewText : flatText)[view]); scene?.setPlaying(active);
  }
  listen(document,'lira:film-open',syncPresentation);
  listen(document,'lira:film-close',syncPresentation);
  function update(rebuild = false) {
    state.selected = clamp(state.selected, 0, state.bands.length - 1);
    const b = state.bands[state.selected], bandSelect = q('[data-eq-band]');
    if (rebuild && bandSelect) bandSelect.innerHTML = state.bands.map((band, i) => `<option value="${i}">Band ${i + 1} · ${freqText(band.frequency)}</option>`).join('');
    if (bandSelect) { bandSelect.value = state.selected; [...bandSelect.options].forEach((option, i) => { option.textContent = `Band ${i + 1} · ${freqText(state.bands[i].frequency)}`; }); }
    const assign = (selector, value, text) => { const element = q(selector); if (element) { element.value = value; if (text) element.setAttribute('aria-valuetext', text); } };
    assign('[data-eq-frequency]', Math.log(b.frequency / 20) / Math.log(1000) * 1000, freqText(b.frequency));
    assign('[data-eq-gain]', b.gain, gainText(b.gain)); assign('[data-eq-type]', b.type);
    const width = q('[data-eq-width]'), isBell = b.type === 'bell';
    if (width) { width.max = isBell ? 18 : 1; width.step = isBell ? .05 : .01; width.value = isBell ? b.q : b.slope; width.setAttribute('aria-label', isBell ? "Q of the selected band" : "Shelf slope"); width.setAttribute('aria-valuetext', `${isBell ? 'Q' : 'S'} ${(isBell ? b.q : b.slope).toFixed(2)}`); }
    put('[data-eq-frequency-value]', freqText(b.frequency)); put('[data-eq-gain-value]', gainText(b.gain));
    put('[data-eq-width-label]', isBell ? "Quality factor Q" : "Slope S"); put('[data-eq-width-value]', (isBell ? b.q : b.slope).toFixed(2));
    for (const effect of ['gravity', 'crystal']) { const text = `${Math.round(state[effect] * 100)}%`; assign(`[data-eq-${effect}]`, state[effect] * 100, text); put(`[data-eq-${effect}-value]`, text); }
    q('[data-eq-enabled]')?.setAttribute('aria-pressed', String(b.enabled)); put('[data-eq-enabled]', b.enabled ? "Band enabled" : "Band disabled");
    if (q('[data-eq-add]')) q('[data-eq-add]').disabled = state.bands.length >= 16;
    if (q('[data-eq-remove]')) q('[data-eq-remove]').disabled = state.bands.length <= 1;
    q('[data-eq-bypass]')?.setAttribute('aria-pressed', String(state.bypass)); put('[data-eq-bypass]', state.bypass ? "Restore processing" : "Compare with processing bypassed");
    put('[data-eq-state]', state.bypass ? "Processing bypassed. Your settings are saved; restore processing to drag the nodes." : `Band ${state.selected + 1}: ${freqText(b.frequency)} · ${gainText(b.gain)}. ${b.enabled ? "Enabled." : "Disabled; enable it to drag."}`);
    curves = sampleCurves(state); renderFlat(); scene?.setState(state);scene?.setProbe?.(probe);inspector?.update(state,probe);
    root.dataset.eqKindState=kind;root.dataset.selected=String(state.selected);const keyboardCopy=q('.eq-keyboard-help');if(keyboardCopy)keyboardCopy.textContent=kind==='graphic'?"GEq: Up / Down — gain; Page Up / Page Down — select a band. Frequencies are fixed.":"PEq: arrow keys — frequency and gain; Page Up / Page Down — select a band. Hold Shift for larger steps.";const rackCaption=q('.eq-rack-caption span');if(rackCaption)rackCaption.textContent=kind==='graphic'?"Move the sliders: their contributions combine into the overall curve.":"Select GEq to move the sliders.";
    root.querySelectorAll('[data-eq-kind]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.eqKind===kind)));
    for(const selector of ['[data-eq-frequency]','[data-eq-width]','[data-eq-type]','[data-eq-add]','[data-eq-remove]']){const el=q(selector);if(el)el.disabled=kind==='graphic'||(selector==='[data-eq-remove]'?state.bands.length<=1:selector==='[data-eq-add]'?state.bands.length>=16:false);}
    put('[data-eq-kind-copy]',kind==='graphic'?"GEq: frequencies are fixed. Move the sliders up and down — neighbouring bands combine into the overall curve.":"PEq: drag a point to change its frequency and gain. Adjust the width and shape to target the range you need.");
    root.querySelectorAll('[data-geq]').forEach(input=>{const b=bank.graphic.bands[Number(input.dataset.geq)];input.disabled=kind!=='graphic';input.value=b.gain;input.closest('label').dataset.selected=String(kind==='graphic'&&Number(input.dataset.geq)===state.selected);});
    root.querySelectorAll('[data-geq-value]').forEach(output=>output.textContent=gainText(bank.graphic.bands[Number(output.dataset.geqValue)].gain));

  }
  function select(index) { if (!Number.isInteger(index) || !state.bands[index]) return; state.selected = index; update(); }
  function move(index, frequency, totalGain) {
    if (!Number.isInteger(index) || !state.bands[index] || !Number.isFinite(frequency) || !Number.isFinite(totalGain)) return;
    if (state.bypass || !state.bands[index].enabled) return;
    state.selected = index; frequency = kind==='graphic'?state.bands[index].frequency:clamp(frequency, 20, 20000);
    const gain = dragBandToGain(state, index, frequency, totalGain);
    Object.assign(state.bands[index], { frequency, gain }); clearPreset(); update();
  }
  function setView(next) {
    if (!Object.hasOwn(viewText, next)) return;
    view = next;layerAmount=view==='assembled'?0:1;scene?.setView(view);if(q('[data-eq-spread]'))q('[data-eq-spread]').value=view==='assembled'?0:100;put('[data-eq-spread-value]',view==='assembled'?'0%':'100%');
    root.querySelectorAll('[data-eq-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.eqView === view)));
    renderFlat(); syncPresentation();
  }
  function disposeScene() { const previous = scene; scene = null; previous?.dispose(); }
  async function startScene() {
    if (disposed || scene || !wanted3d || !ready || mode === 'loading') return;
    const token = ++generation; mode = 'loading'; syncPresentation(); let created = null;
    try {
      const { EqualizerScene } = await loadScene();
      if (disposed || token !== generation || !wanted3d) return;
      created = new EqualizerScene(canvas, { state, onBandChange: move, onSelect: select });
      if (disposed || token !== generation || !wanted3d) { created.dispose(); return; }
      scene = created; scene.setView(view);if(view==='layers')scene.setSpread?.(layerAmount); mode = '3d';scene.setProbe?.(probe);syncPresentation();
    } catch {
      created?.dispose(); if (disposed || token !== generation) return;
      scene = null; wanted3d = false; mode = 'failed'; syncPresentation();
    }
  }
  function releaseDrag(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const id = drag.id; drag = null; if (flat.hasPointerCapture(id)) flat.releasePointerCapture(id);
  }
  function point(event) {
    const matrix = flat.querySelector('svg')?.getScreenCTM(); if (!matrix) return null;
    try { return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()); } catch { return null; }
  }
  function keyboard(event) {
    if(event.key==='Escape'){event.preventDefault();setView('assembled');return;}
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === '[' || event.key === ']' || event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault(); const direction = event.key === '[' || event.key === 'PageUp' ? -1 : 1;
      select((state.selected + direction + state.bands.length) % state.bands.length); return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); const b = state.bands[state.selected], step = event.shiftKey ? 5 : 1;
    if (kind!=='graphic' && event.key === 'ArrowLeft') b.frequency = clamp(b.frequency / (1.03 ** step), 20, 20000);
    if (kind!=='graphic' && event.key === 'ArrowRight') b.frequency = clamp(b.frequency * (1.03 ** step), 20, 20000);
    if (event.key === 'ArrowUp') b.gain = clamp(b.gain + .2 * step, -12, 12);
    if (event.key === 'ArrowDown') b.gain = clamp(b.gain - .2 * step, -12, 12);
    clearPreset(); update();
  }
  listen(canvas, 'keydown', keyboard); listen(flat, 'keydown', keyboard);
  listen(flat, 'pointerdown', event => {
    if (event.button !== 0 || drag) return;
    const node = event.target.closest?.('[data-eq-node]'); if (!node) return;
    const index = Number(node.dataset.eqNode), b = state.bands[index]; if (!b) return;
    const p = point(event); select(index); flat.focus({ preventScroll: true });
    if (!p || state.bypass || !b.enabled) return;
    event.preventDefault(); drag = { id: event.pointerId, index, dx: p.x - X(b.frequency), dy: p.y - Y(responseAt(state, b.frequency)) };
    flat.setPointerCapture(event.pointerId);
  });
  listen(flat, 'pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const p = point(event); if (!p) return;
    move(drag.index, 20 * Math.exp(clamp((p.x - drag.dx - 60) / 880, 0, 1) * Math.log(1000)), clamp((260 - p.y + drag.dy) / 170 * 12, -12, 12));
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(flat, name, releaseDrag);
  listen(q('[data-eq-spread]'),'input',event=>{view='layers';layerAmount=Number(event.target.value)/100;root.querySelectorAll('[data-eq-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.eqView==='layers')));scene?.setSpread?.(Number(event.target.value)/100);put('[data-eq-spread-value]',event.target.value+'%');renderFlat();syncPresentation();});
  root.querySelectorAll('[data-eq-view]').forEach(button => listen(button, 'click', () => setView(button.dataset.eqView)));
  listen(q('[data-eq-play]'), 'click', () => { if (mode !== '3d' || media.matches) return; playing = !playing; syncPresentation(); });
  listen(q('[data-eq-band]'), 'change', event => select(Number(event.target.value)));
  listen(q('[data-eq-type]'), 'change', event => { if (!['bell', 'lowShelf', 'highShelf'].includes(event.target.value)) return; state.bands[state.selected].type = event.target.value; clearPreset(); update(); });
  for (const name of ['frequency', 'gain', 'width']) listen(q(`[data-eq-${name}]`), 'input', event => {
    const value = Number(event.target.value); if (!Number.isFinite(value)) return;
    const b = state.bands[state.selected], key = name === 'width' ? (b.type === 'bell' ? 'q' : 'slope') : name;
    b[key] = name === 'frequency' ? 20 * Math.exp(clamp(value, 0, 1000) / 1000 * Math.log(1000)) : name === 'gain' ? clamp(value, -12, 12) : clamp(value, .1, b.type === 'bell' ? 18 : 1);
    clearPreset(); update();
  });
  for (const name of ['gravity', 'crystal']) listen(q(`[data-eq-${name}]`), 'input', event => { const value = Number(event.target.value); if (!Number.isFinite(value)) return; state[name] = clamp(value / 100, 0, 1); clearPreset(); update(); });
  listen(q('[data-eq-enabled]'), 'click', () => { const b = state.bands[state.selected]; b.enabled = !b.enabled; clearPreset(); update(); });
  listen(q('[data-eq-add]'), 'click', () => { if (state.bands.length >= 16) return; releaseDrag(); state.bands.push({ id: `extra-${++nextBandId}`, type: 'bell', frequency: 500, gain: 0, q: 1, slope: 1, enabled: true }); state.selected = state.bands.length - 1; clearPreset(); update(true); });
  listen(q('[data-eq-remove]'), 'click', () => { if (state.bands.length <= 1) return; releaseDrag(); state.bands.splice(state.selected, 1); state.selected = Math.min(state.selected, state.bands.length - 1); clearPreset(); update(true); });
  listen(q('[data-eq-bypass]'), 'click', () => { releaseDrag(); state.bypass = !state.bypass; update(); });
  listen(q('[data-eq-reset]'), 'click', () => { releaseDrag(); state = kind==='graphic'?{...initialState(),bands:graphicBands(),gravity:0,crystal:0,graphic:true}:initialState();bank[kind]=state;clearPreset();update(true); setView('assembled'); });
  root.querySelectorAll('[data-eq-preset]').forEach(button => listen(button, 'click', () => {
    const preset = button.dataset.eqPreset; if (!['flat', 'voice', 'air', 'contour'].includes(preset)) return;
    releaseDrag(); if(kind==='graphic')setKind('parametric');state=initialState();bank.parametric=state; state.gravity = 0; state.crystal = 0;
    if (preset === 'flat') state.bands.forEach(b => { b.gain = 0; });
    if (preset === 'voice') { state.bands[0].gain = -2; Object.assign(state.bands[1], { frequency: 3000, gain: 3, q: .8 }); state.bands[2].gain = 0; state.selected = 1; }
    if (preset === 'air') { state.bands[0].gain = 0; state.bands[1].gain = 0; Object.assign(state.bands[2], { frequency: 6000, gain: 4 }); state.selected = 2; }
    root.querySelectorAll('[data-eq-preset]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); update(true);
  }));
  listen(q('[data-eq-render]'), 'click', () => {
    if (mode === 'loading') return;
    releaseDrag(); generation++; disposeScene();
    if (mode === '3d') { wanted3d = false; mode = 'flat'; syncPresentation(); }
    else { wanted3d = true; ready = true; mode = 'flat'; startScene(); }
  });
  listen(canvas, 'eq-scene-error', event => {
    if (disposed || !wanted3d) return;
    // Constructor failures are caught before the new scene is assigned.
    if (!scene && mode === 'loading') return;
    if (event.detail?.recoverable && scene) { mode = 'recovering'; syncPresentation(); }
    else { generation++; disposeScene(); wanted3d = false; mode = 'failed'; syncPresentation(); }
  });
  listen(canvas, 'eq-scene-restored', () => { if (wanted3d && scene && mode === 'recovering') { mode = '3d';scene.setProbe?.(probe);syncPresentation(); } });
  const onMotionChange = () => { if (media.matches) playing = false; syncPresentation(); };
  media.addEventListener('change', onMotionChange);
  update(true); clearPreset(); syncPresentation();
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { ready = true; startScene(); observer.disconnect(); } }, { rootMargin: '200px' }); observer.observe(frame);
  } else { ready = true; startScene(); }
  listen(window, 'pagehide', event => {
    if (event.persisted) return;
    disposed = true; generation++; observer?.disconnect(); releaseDrag(); disposeScene();
    media.removeEventListener('change', onMotionChange); events.abort();
  });
  root.dataset.eqReady = 'true';
}