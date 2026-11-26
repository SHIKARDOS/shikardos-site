import { SOUND, calculate, getKinship, mixedColor, ringColor, soundParameters, positionedPoles } from './orbital-math.js?v=20261029-r4';

/** FLOW uses the player's signed control strengths, not an audio-energy meter.
 * F0 is evaluated with that pole alone; F is evaluated with all five poles.
 * Source: velichiny_orbital.dart, polyusa_zvuka.dart, vaza_rucheya.dart.
 */
export const FLOW_ORDER = Object.freeze(['telo', 'plotnost', 'golos', 'prostor', 'vozduh']);
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const percent = (v, signed = false) => {
  const n = Math.sign(v) * Math.round(Math.abs(v) * 100);
  return `${n < 0 ? '−' : signed && n > 0 ? '+' : ''}${Math.abs(n)} %`;
};
const descriptions = {
  telo: { plus: "Warmer and fuller", minus: "Drier and lighter", neutral: "Original body of the sound" },
  plotnost: { plus: "Thicker and denser", minus: "More transparent", neutral: "Original density" },
  golos: { plus: "Voice closer", minus: "Voice softer and further away", neutral: "Original voice position" },
  prostor: { plus: "Wider soundstage", minus: "Narrower soundstage", neutral: "Original soundstage width" },
  vozduh: { plus: "Brighter and clearer", minus: "More velvety", neutral: "Original air" },
};

export function flowSnapshot(x, y, depths = {}, angles = {}) {
  const poles = positionedPoles('sound', angles);
  const model = calculate('sound', x, y, undefined, angles);
  const rows = FLOW_ORDER.map((id) => {
    const index = poles.findIndex((pole) => pole.id === id), pole = poles[index];
    const rawDepth = depths[id] ?? 1;
    if (!Number.isFinite(rawDepth)) throw new TypeError(`FLOW depth ${id} must be finite.`);
    const depth = clamp(rawDepth, 0, 1);
    const alone = calculate('sound', model.x, model.y, [id], angles);
    const incoming = alone.values[index] * depth;
    const value = model.values[index] * depth;
    return { ...pole, index, depth, incoming, value, reach: 0.15 + 0.85 * Math.min(1, Math.abs(value)) };
  });
  const pairs = [];
  for (let i = 0; i < SOUND.length; i++) for (let j = i + 1; j < SOUND.length; j++) {
    const rho = getKinship('sound', SOUND[i].id, SOUND[j].id);
    pairs.push({ a: SOUND[i].id, b: SOUND[j].id, rho, meeting: 2 * rho * model.u[i] * model.u[j] });
  }
  return {
    ...model, rows, pairs,
    incoming: rows.reduce((sum, row) => sum + Math.abs(row.incoming), 0),
    share: rows.reduce((sum, row) => sum + Math.abs(row.value), 0),
    pass: model.P,
    pointColor: model.r < 0.03 ? '#FFFFFF' : mixedColor('sound', model.phi, undefined, angles),
  };
}

const DEFAULT_POINT = { x: 0.58 * Math.cos(18 * RAD), y: 0.58 * Math.sin(18 * RAD) };
const svgNS = 'http://www.w3.org/2000/svg';
let sequence = 0;
const attrs = (el, values) => { for (const [key, value] of Object.entries(values)) el.setAttribute(key, value); };
function svgElement(tag, values = {}) { const el = document.createElementNS(svgNS, tag); attrs(el, values); return el; }

export function initOrbitalFlow(root) {
  if (!root || root.dataset.flowReady === 'true') return root?.flowController;
  const prefix = `of-${++sequence}`;
  const q = (selector) => root.querySelector(selector);
  const cleanups = [];
  const state = { ...DEFAULT_POINT, selected: 'telo', depths: Object.fromEntries(FLOW_ORDER.map((id) => [id, 1])), angles: {}, expanded: false, focused:false, motion: true };
  let snapshot = flowSnapshot(state.x, state.y, state.depths, state.angles);
  let disposed = false, drag = null, visible = true, raf = 0, stamp = null, phase = 0;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = media.matches;
  const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); cleanups.push(() => target.removeEventListener(name, fn, options)); };

  const river = q('[data-flow-river]');
  river.innerHTML = `<defs>
    <linearGradient id="${prefix}-bed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06090e"/><stop offset=".4" stop-color="#3e444c"/><stop offset=".75" stop-color="#b7bec4"/><stop offset="1" stop-color="#f5f7f8"/></linearGradient>
    <linearGradient id="${prefix}-gate" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#ffffff" stop-opacity=".01"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".14"/><stop offset="1" stop-color="#ffffff" stop-opacity=".02"/></linearGradient>
    <pattern id="${prefix}-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V8" stroke="#f5fbff" stroke-width="2" stroke-opacity=".56"/></pattern>
    <filter id="${prefix}-flow-glow" x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="3.8"/></filter>
  </defs>
  <g class="of-river-bed"><rect x="8" y="8" width="504" height="424" rx="14" fill="url(#${prefix}-bed)"/><g data-flow-strata></g></g>
  <g class="of-river-guides"><rect x="300" y="20" width="90" height="400" fill="url(#${prefix}-gate)"/><path d="M300 23V417 M390 23V417" stroke="#ecf7ff" stroke-opacity=".16" stroke-dasharray="3 7"/></g>
  <g data-flow-streams class="of-streams"></g><g data-flow-loss class="of-loss"></g><g data-flow-glints class="of-glints"></g>
  <rect data-flow-source x="48" y="200" width="7" height="40" rx="2" fill="#faffff"/>
  <g class="of-river-names" fill="#c0d4dc" font-size="10" font-family="Segoe UI,sans-serif" letter-spacing="1.7"><text x="58" y="24">INPUT</text><text x="300" y="24">TRANSMISSION</text><text x="424" y="24">CONTRIBUTION</text></g>`;
  for (let i = 1; i < 7; i++) q('[data-flow-strata]').append(svgElement('path', { d: `M8 ${8 + 424 * i / 7}H512`, stroke: i > 3 ? '#ffffff' : '#8b96a2', 'stroke-opacity': i > 3 ? '.30' : '.10' }));

  const streams = snapshot.rows.map((row) => {
    const body = svgElement('path', { fill: row.color, stroke: row.color, 'stroke-width': '1.4', 'stroke-linejoin': 'round', 'data-pole': row.id });
    const aura = svgElement('path', { fill: 'none', stroke: row.color, 'stroke-width': '5', filter: `url(#${prefix}-flow-glow)`, opacity: '.25' });
    const loss = svgElement('path', { fill: `url(#${prefix}-hatch)`, opacity: '.6' });
    const glint = svgElement('path', { fill: 'none', stroke: '#ffffff', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-dasharray': '9 105', opacity: '.55' });
    const endpoint = svgElement('rect', { rx: '3', fill: 'none', stroke: row.color, 'stroke-width': '2' });
    q('[data-flow-streams]').append(aura, body, endpoint); q('[data-flow-loss]').append(loss); q('[data-flow-glints]').append(glint);
    return { id: row.id, body, aura, loss, glint, endpoint };
  });

  const orb = q('[data-flow-orbit]');
  orb.innerHTML = `<defs>
    <radialGradient id="${prefix}-sphere" cx="34%" cy="22%" r="80%"><stop stop-color="#1d4268"/><stop offset=".22" stop-color="#0b223c"/><stop offset=".65" stop-color="#030910"/><stop offset="1" stop-color="#101b31"/></radialGradient>
    <radialGradient id="${prefix}-glow"><stop stop-color="#8ce3f0" stop-opacity=".23"/><stop offset=".64" stop-color="#42c9d6" stop-opacity=".035"/><stop offset="1" stop-color="#42c9d6" stop-opacity="0"/></radialGradient>
    <radialGradient id="${prefix}-point-glow"><stop stop-color="#ffffff" stop-opacity=".58"/><stop offset=".23" stop-color="#85e6f2" stop-opacity=".25"/><stop offset="1" stop-color="#42c9d6" stop-opacity="0"/></radialGradient>
    <linearGradient id="${prefix}-shine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e1f4ff" stop-opacity=".85"/><stop offset=".45" stop-color="#8bc6e7" stop-opacity=".05"/><stop offset="1" stop-color="#73aebd" stop-opacity=".2"/></linearGradient>
    <filter id="${prefix}-orb-glow" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="4.5"/></filter>
  </defs>
  <circle cx="300" cy="300" r="294" fill="url(#${prefix}-glow)"/>
  <g class="of-orbit-bed"><circle cx="300" cy="300" r="238" fill="#03060c" stroke="#355674" stroke-width="1"/><circle cx="300" cy="300" r="229" fill="url(#${prefix}-sphere)" stroke="url(#${prefix}-shine)" stroke-width="7"/></g>
  <g class="of-orbit-grid" data-flow-orbit-grid></g>
  <g data-flow-orbit-ring></g><g data-flow-orbit-links></g><g data-flow-orbit-poles></g>
  <circle cx="300" cy="300" r="4" fill="none" stroke="#679bb1" stroke-width="1.5"/>
  <g data-flow-point class="of-point" role="slider" tabindex="0" aria-label="Orbit control point. Arrow keys move it; Home returns it to the centre." aria-valuemin="0" aria-valuemax="100">
    <circle r="43" fill="url(#${prefix}-point-glow)"/><circle r="21" fill="#79d6e9" fill-opacity=".14" stroke="#b7f0fa" stroke-opacity=".3"/>
    <circle data-flow-point-core r="12" fill="#faffff" stroke="#faffff" stroke-width="3"/><circle r="29" fill="transparent"/>
  </g>
  <g class="of-layer-captions" fill="#95bacd" font-family="Segoe UI,sans-serif" font-size="11" letter-spacing="1.6"><text x="48" y="540">DIRECTION</text><text x="224" y="555">RELATIONSHIPS</text><text x="405" y="540">CHARACTER</text></g>`;
  const grid = q('[data-flow-orbit-grid]');
  for (const r of [74, 148, 222]) grid.append(svgElement('circle', { cx: 300, cy: 300, r, fill: 'none', stroke: '#518da4', 'stroke-opacity': r === 222 ? '.45' : '.20', 'stroke-width': '1' }));
  const spokes = SOUND.map((pole) => {
    const x = 300 + Math.cos(pole.angle * RAD) * 222, y = 300 - Math.sin(pole.angle * RAD) * 222;
    const ray = svgElement('path', { d: `M300 300L${x} ${y}`, stroke: '#40778f', 'stroke-opacity': '.22' });
    grid.append(ray); return ray;
  });
  const ringSegments = [];
  for (let i = 0; i < 120; i++) {
    const a = i * 3 * RAD, b = (i + 1) * 3 * RAD;
    const segment = svgElement('path', { d: `M${300 + Math.cos(a) * 230} ${300 - Math.sin(a) * 230}A230 230 0 0 0 ${300 + Math.cos(b) * 230} ${300 - Math.sin(b) * 230}`, fill: 'none', stroke: ringColor('sound', i * 3 + 1.5), 'stroke-width': '3.7', 'stroke-opacity': '.8' });
    q('[data-flow-orbit-ring]').append(segment); ringSegments.push(segment);
  }
  const poleItems = SOUND.map((pole) => {
    const x = 300 + Math.cos(pole.angle * RAD) * 222, y = 300 - Math.sin(pole.angle * RAD) * 222;
    const linkAura = svgElement('path', { fill: 'none', stroke: pole.color, 'stroke-width': '9', 'stroke-opacity': '.1' });
    const link = svgElement('path', { fill: 'none', stroke: pole.color, 'stroke-width': '2.3', 'stroke-opacity': '.72' });
    q('[data-flow-orbit-links]').append(linkAura, link);
    const group = svgElement('g', { transform: `translate(${x} ${y})`, 'data-pole': pole.id, role: 'slider', tabindex: '0', 'aria-label': `${pole.label}: position on the orbit`, 'aria-valuemin': '0', 'aria-valuemax': '359.9', 'aria-valuenow': pole.angle, class: 'of-pole' });
    group.append(svgElement('circle', { r: '23', fill: pole.color, 'fill-opacity': '.14' }), svgElement('circle', { r: '11', fill: pole.color, stroke: pole.color, 'stroke-width': '3' }), svgElement('circle', { class: 'of-pole-selected', r: '17', fill: 'none', stroke: '#f4fcff', 'stroke-width': '1.7' }));
    const text = svgElement('text', { x: x + (x > 360 ? 25 : x < 240 ? -25 : 0), y: y + (y < 110 ? -29 : y > 480 ? 39 : 4), fill: pole.color, 'text-anchor': x > 360 ? 'start' : x < 240 ? 'end' : 'middle', class: 'of-pole-name' });
    text.textContent = pole.label;
    q('[data-flow-orbit-poles]').append(group, text);
    const grip = svgElement('path', { d: 'M-5 -30L0 -35L5 -30 M-5 30L0 35L5 30', fill: 'none', stroke: pole.color, 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'of-pole-grip' });
    group.append(grip);
    return { ...pole, x, y, group, text, grip, link, linkAura };
  });

  const cards = [...root.querySelectorAll('[data-flow-card]')];
  const radius = q('[data-flow-radius]'), angle = q('[data-flow-angle]'), depth = q('[data-flow-depth]');
  const point = q('[data-flow-point]');
  const poleAngle = q('[data-flow-pole-angle]');
  let layoutKey = '';

  function layoutPoles() {
    const key = JSON.stringify(state.angles);
    if (key === layoutKey) return;
    layoutKey = key;
    const poles = positionedPoles('sound', state.angles);
    poleItems.forEach((item, i) => {
      const pole = poles[i], a = pole.angle * RAD;
      item.x = 300 + Math.cos(a) * 222; item.y = 300 - Math.sin(a) * 222;
      attrs(item.group, { transform: `translate(${item.x} ${item.y})`, 'aria-valuenow': pole.angle.toFixed(1), 'aria-valuetext': `${pole.label}: ${pole.angle.toFixed(1)} degrees` });
      attrs(item.text, { x: item.x + (item.x > 360 ? 25 : item.x < 240 ? -25 : 0), y: item.y + (item.y < 110 ? -29 : item.y > 480 ? 39 : 4), 'text-anchor': item.x > 360 ? 'start' : item.x < 240 ? 'end' : 'middle' });
      item.grip.setAttribute('transform', `rotate(${-pole.angle})`);
      spokes[i].setAttribute('d', `M300 300L${item.x} ${item.y}`);
    });
    ringSegments.forEach((segment, i) => segment.setAttribute('stroke', ringColor('sound', i * 3 + 1.5, undefined, state.angles)));
    root.dataset.flowPoleAngles = JSON.stringify(Object.fromEntries(poles.map(p => [p.id, p.angle])));
  }

  function render() {
    snapshot = flowSnapshot(state.x, state.y, state.depths, state.angles);
    layoutPoles();
    state.x = snapshot.x; state.y = snapshot.y;
    q('[data-flow-incoming]').textContent = percent(snapshot.incoming);
    q('[data-flow-pass]').textContent = percent(snapshot.pass);
    q('[data-flow-share]').textContent = percent(snapshot.share);
    q('[data-flow-pressure]').textContent = snapshot.H.toFixed(3).replace('.', ',');
    const scale = 65;
    const width = (v) => Math.abs(v) < 0.005 ? 0 : Math.max(1.5, Math.abs(v) * scale);
    const incomingWidth = snapshot.rows.reduce((sum, row) => sum + width(row.incoming), 0);
    let start = 220 - incomingWidth / 2;
    attrs(q('[data-flow-source]'), { y: 220 - Math.max(2, incomingWidth) / 2, height: Math.max(2, incomingWidth) });
    snapshot.rows.forEach((row, i) => {
      const graphics = streams[i], yc = 64 + i * 78, wi = width(row.incoming), wo = width(row.value), end = 390 + 102 * row.reach;
      const sourceY = start + wi / 2; start += wi;
      const top = yc - wi / 2, bottom = yc + wi / 2, endTop = yc - wo / 2, endBottom = yc + wo / 2;
      const d = wi ? `M55 ${sourceY - wi / 2}C132 ${sourceY - wi / 2} 132 ${top} 220 ${top}L300 ${top}C333 ${top} 357 ${endTop} 390 ${endTop}L${end} ${endTop}L${end} ${endBottom}L390 ${endBottom}C357 ${endBottom} 333 ${bottom} 300 ${bottom}L220 ${bottom}C132 ${bottom} 132 ${sourceY + wi / 2} 55 ${sourceY + wi / 2}Z` : `M220 ${yc}H492`;
      attrs(graphics.body, { d, 'fill-opacity': wi ? row.value < 0 ? '.09' : '.72' : '0', 'stroke-opacity': wi ? row.value < 0 ? '.82' : '.42' : '.2', 'stroke-dasharray': wi ? 'none' : '3 7' });
      const center = `M55 ${sourceY}C132 ${sourceY} 132 ${yc} 220 ${yc}L300 ${yc}L390 ${yc}L${end} ${yc}`;
      const isSelected = row.id === state.selected;graphics.body.setAttribute('opacity',state.focused&&!isSelected?'.15':'1');graphics.glint.style.visibility=state.focused&&!isSelected?'hidden':'visible';graphics.loss.style.visibility=state.focused&&!isSelected?'hidden':'visible';
      attrs(graphics.aura, { d: center, opacity: isSelected && wi ? '.45' : '.12', 'stroke-width': Math.max(2, wo * 0.7) });
      attrs(graphics.glint, { d: center, opacity: wi ? isSelected ? '.7' : '.38' : '0' });
      const reduction = `M300 ${top}C333 ${top} 357 ${endTop} 390 ${endTop}L${end} ${endTop}L${end} ${top}Z M300 ${bottom}C333 ${bottom} 357 ${endBottom} 390 ${endBottom}L${end} ${endBottom}L${end} ${bottom}Z`;
      attrs(graphics.loss, { d: reduction, opacity: wi - wo > 0.6 ? '.55' : '0' });
      attrs(graphics.endpoint, { x: Math.max(390, end - 29), y: yc - Math.max(5, wo) / 2 - 3, width: Math.min(29, end - 390) + 4, height: Math.max(5, wo) + 6, opacity: isSelected && wi ? '.9' : '0' });
      const card = cards.find((el) => el.dataset.flowCard === row.id);
      card.setAttribute('aria-pressed', String(isSelected));
      card.querySelector('[data-flow-value]').textContent = percent(row.value, true);
      card.querySelector('[data-flow-alone]').textContent = `input ${percent(row.incoming, true)}`;
      card.style.setProperty('--pole', row.color);
    });
    const px = 300 + snapshot.x * 222, py = 300 - snapshot.y * 222;
    attrs(point, { transform: `translate(${px} ${py})`, 'aria-valuenow': Math.round(snapshot.r * 100), 'aria-valuetext': `Distance ${Math.round(snapshot.r * 100)} percent, angle ${Math.round(snapshot.phi)} degrees` });
    q('[data-flow-point-core]').setAttribute('fill', snapshot.pointColor);
    poleItems.forEach((pole) => {
      // Curved tethers keep the same endpoints; their curvature is presentation.
      const mx = (pole.x + px) / 2, my = (pole.y + py) / 2;
      const dx = pole.x - px, dy = pole.y - py, bend = 0.14;
      const d = `M${px} ${py}Q${mx - dy * bend} ${my + dx * bend} ${pole.x} ${pole.y}`;
      attrs(pole.link, { d, 'stroke-width': pole.id === state.selected ? '3.6' : '1.8', 'stroke-opacity': pole.id === state.selected ? '.95' : '.52' });
      attrs(pole.linkAura, { d, 'stroke-opacity': pole.id === state.selected ? '.28' : '.09' });
      pole.group.setAttribute('data-selected', String(pole.id === state.selected));
    });
    const selected = snapshot.rows.find((row) => row.id === state.selected);
    const words = descriptions[selected.id];
    q('[data-flow-selected-name]').textContent = selected.label;
    q('[data-flow-selected-value]').textContent = percent(selected.value, true);
    q('[data-flow-selected-meaning]').textContent = selected.value > 0.005 ? words.plus : selected.value < -0.005 ? words.minus : words.neutral;
    const effective = SOUND.map((pole) => snapshot.rows.find((row) => row.id === pole.id).value);
    q('[data-flow-selected-parameter]').textContent = soundParameters(effective)[selected.id].text;
    q('[data-flow-selected-journey]').textContent = `Input ${percent(selected.incoming, true)} → effective contribution ${percent(selected.value, true)}.`;
    q('[data-flow-depth-name]').textContent = selected.label;
    q('[data-flow-pole-name]').textContent = selected.label;
    poleAngle.value = selected.angle;
    q('[data-flow-pole-angle-value]').textContent = `${Math.round(selected.angle * 10) / 10}°`;
    q('[data-flow-depth-value]').textContent = percent(selected.depth);
    q('[data-flow-depth-control]').style.setProperty('--pole', selected.color);
    radius.value = String(Math.round(snapshot.r * 100)); angle.value = String(Math.round(snapshot.phi)); depth.value = String(Math.round(selected.depth * 100));
    q('[data-flow-radius-value]').textContent = `${Math.round(snapshot.r * 100)} %`;
    q('[data-flow-angle-value]').textContent = `${Math.round(snapshot.phi)}°`;
    root.style.setProperty('--flow-selected', selected.color);
    root.classList.toggle('is-neutral', snapshot.r < 0.03);
    root.dispatchEvent(new CustomEvent('orbital-flow-change', { detail: snapshot }));
  }

  function announce(message) { q('[data-flow-status]').textContent = message; }
  function setPoint(x, y, spoken = false) {
    const m = calculate('sound', x, y, undefined, state.angles); state.x = m.x; state.y = m.y; render();
    if (spoken) announce(`Point: ${Math.round(snapshot.r * 100)} %, ${Math.round(snapshot.phi)}°. ${snapshot.rows.find((r) => r.id === state.selected).label}: ${percent(snapshot.rows.find((r) => r.id === state.selected).value, true)}.`);
  }
  function select(id) { if (!FLOW_ORDER.includes(id)) return; state.selected = id; render(); announce(`Selected ${snapshot.rows.find((r) => r.id === id).label}. Depth ${percent(state.depths[id])}.`); }
  function setPoleAngle(id, degrees, spoken = false) {
    if (!FLOW_ORDER.includes(id) || !Number.isFinite(degrees)) return;
    state.angles[id] = ((degrees % 360) + 360) % 360; state.selected = id; render();
    if (spoken) announce(`${snapshot.rows.find(r => r.id === id).label}: ${Math.round(state.angles[id])}° around the circle. The control point has not moved.`);
  }
  function localPosition(event) {
    const matrix = orb.getScreenCTM(); if (!matrix) return;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }
  let draggedPole = null;
  function positionFromEvent(event) {
    const pt = localPosition(event); if (!pt) return;
    if (draggedPole) {
      if (Math.hypot(pt.x - 300, pt.y - 300) > 4) setPoleAngle(draggedPole, Math.atan2(300 - pt.y, pt.x - 300) / RAD);
    } else setPoint((pt.x - 300) / 222, (300 - pt.y) / 222);
  }
  listen(orb, 'pointerdown', (event) => {
    if (event.button !== 0 || drag != null) return;
    const pole = event.target.closest('.of-pole');
    draggedPole = pole?.dataset.pole || null;
    if (!draggedPole && !event.target.closest('[data-flow-point]')) {
      const pt = localPosition(event), matrix = orb.getScreenCTM();
      let best = matrix ? 28 / Math.hypot(matrix.a, matrix.b) : 0;
      if (pt) poleItems.forEach(item => { const d = Math.hypot(pt.x - item.x, pt.y - item.y); if (d < best) { best = d; draggedPole = item.id; } });
    }
    drag = event.pointerId; orb.setPointerCapture(drag);
    if (draggedPole) { select(draggedPole); root.classList.add('is-dragging-pole'); } else positionFromEvent(event);
    event.preventDefault();
  });
  listen(orb, 'pointermove', (event) => { if (event.pointerId !== drag) return; positionFromEvent(event); event.preventDefault(); });
  function release(event) {
    if (drag == null || event.pointerId !== drag) return;
    const id = drag, pole = draggedPole; drag = null; draggedPole = null; root.classList.remove('is-dragging-pole');
    if (orb.hasPointerCapture(id)) orb.releasePointerCapture(id);
    announce(pole ? `${snapshot.rows.find(r => r.id === pole).label}: ${Math.round(state.angles[pole] ?? SOUND.find(p => p.id === pole).angle)}° around the circle. The control point has not moved.` : `Point set: ${Math.round(snapshot.r * 100)} %, ${Math.round(snapshot.phi)}°.`);
  }
  listen(orb, 'pointerup', release); listen(orb, 'pointercancel', release); listen(orb, 'lostpointercapture', release);
  listen(point, 'keydown', (event) => {
    const d = event.shiftKey ? 0.08 : 0.025;
    const shifts = { ArrowRight: [d, 0], ArrowLeft: [-d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] };
    if (event.key === 'Home') { event.preventDefault(); setPoint(0, 0, true); }
    else if (shifts[event.key]) { event.preventDefault(); const [x, y] = shifts[event.key]; setPoint(state.x + x, state.y + y, true); }
  });
  for (const item of poleItems) listen(item.group, 'keydown', (event) => {
    const increments = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (event.key === 'Home' || increments[event.key]) {
      event.preventDefault(); const a = state.angles[item.id] ?? item.angle;
      setPoleAngle(item.id, event.key === 'Home' ? item.angle : a + increments[event.key] * (event.shiftKey ? 5 : 1), true);
    } else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(item.id); }
  });
  if(q('[data-flow-focus]'))listen(q('[data-flow-focus]'),'click',()=>{state.focused=!state.focused;const button=q('[data-flow-focus]');button.setAttribute('aria-pressed',String(state.focused));button.textContent=state.focused?"All dimensions":"One dimension";render();});
  for (const card of cards) listen(card, 'click', () => select(card.dataset.flowCard));
  listen(river, 'click', (event) => { const target = event.target.closest('[data-pole]'); if (target) select(target.dataset.pole); });
  const polarInput = () => { const r = Number(radius.value) / 100, a = Number(angle.value) * RAD; setPoint(r * Math.cos(a), r * Math.sin(a)); };
  listen(radius, 'input', polarInput); listen(angle, 'input', polarInput);
  listen(depth, 'input', () => { state.depths[state.selected] = Number(depth.value) / 100; render(); });
  listen(poleAngle, 'input', () => setPoleAngle(state.selected, Number(poleAngle.value)));
  listen(q('[data-flow-poles-reset]'), 'click', () => { state.angles = {}; render(); announce("The coloured points are back in their initial positions. The control point has not moved."); });
  listen(q('[data-flow-toward]'), 'click', () => { const pole = snapshot.rows.find((p) => p.id === state.selected), r = snapshot.r < 0.03 ? 0.65 : snapshot.r; setPoint(r * Math.cos(pole.angle * RAD), r * Math.sin(pole.angle * RAD), true); });
  listen(q('[data-flow-example]'), 'click', () => { state.angles = {}; state.depths = Object.fromEntries(FLOW_ORDER.map((id) => [id, 1])); setPoint(DEFAULT_POINT.x, DEFAULT_POINT.y, true); });
  listen(q('[data-flow-reset]'), 'click', () => { state.angles = {}; state.depths = Object.fromEntries(FLOW_ORDER.map((id) => [id, 1])); setPoint(0, 0); announce("The demo is back at the centre, with the points in their initial positions. All five contributions are zero. Each dimension has 100% depth."); });
  listen(q('[data-flow-expand]'), 'click', () => {
    state.expanded = !state.expanded; root.classList.toggle('is-exploded', state.expanded);
    q('[data-flow-expand]').setAttribute('aria-pressed', String(state.expanded));
    q('[data-flow-expand]').textContent = state.expanded ? "Reassemble the layers" : "Reveal the layers";
  });

  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; stamp = null; }
  function frame(now) {
    raf = 0;
    if (disposed || !visible || document.hidden || !state.motion || reduced) { stamp = null; return; }
    if (stamp == null) stamp = now;
    const delta = now - stamp;
    if (delta >= 33) {
      phase = (phase + Math.min(delta, 100) / 1000 * 28) % 114;
      streams.forEach((s, i) => s.glint.setAttribute('stroke-dashoffset', String(-phase - i * 13)));
      stamp = now;
    }
    raf = requestAnimationFrame(frame);
  }
  function resume() { if (!raf && !disposed && visible && !document.hidden && state.motion && !reduced) raf = requestAnimationFrame(frame); }
  function motionUi() {
    const button = q('[data-flow-pause]'); button.disabled = reduced;
    button.textContent = reduced ? "Reduced motion" : state.motion ? "Pause the light" : "Resume the light";
    button.setAttribute('aria-pressed', String(!state.motion || reduced));
  }
  listen(q('[data-flow-pause]'), 'click', () => { state.motion = !state.motion; motionUi(); if (state.motion) resume(); else stop(); });
  listen(media, 'change', (event) => { reduced = event.matches; motionUi(); if (reduced) stop(); else resume(); });
  listen(document, 'visibilitychange', () => { if (document.hidden) stop(); else resume(); });
  const observer = new IntersectionObserver((entries) => { visible = entries.some((entry) => entry.isIntersecting); if (visible) resume(); else stop(); }, { threshold: 0 });
  observer.observe(root);
  function dispose() {
    if (disposed) return; disposed = true; stop(); observer.disconnect();
    for (const cleanup of cleanups) cleanup();
    if (drag != null && orb.hasPointerCapture(drag)) orb.releasePointerCapture(drag);
    drag = null; root.dataset.flowReady = 'false'; delete root.flowController;
  }
  listen(window, 'pagehide', (event) => { if (!event.persisted) dispose(); else stop(); });
  listen(window, 'pageshow', () => resume());
  listen(document,'orbital-to-flow',event=>{
    const d=event.detail;if(!d||!Number.isFinite(d.x)||!Number.isFinite(d.y))return;
    state.angles=Object.fromEntries(SOUND.filter(p=>Number.isFinite(d.angles?.[p.id])).map(p=>[p.id,d.angles[p.id]]));
    state.depths=Object.fromEntries(FLOW_ORDER.map(id=>[id,1]));if(FLOW_ORDER.includes(d.selected))state.selected=d.selected;
    setPoint(d.x,d.y,true);root.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});
  });
  const api = { setPoint, setPoleAngle, getSnapshot: () => flowSnapshot(state.x, state.y, state.depths, state.angles), dispose };
  root.flowController = api; root.dataset.flowReady = 'true';
  root.querySelectorAll('button[disabled],input[disabled]').forEach((control) => { control.disabled = false; });
  render(); motionUi(); resume();
  return api;
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-orbital-flow]')) {
    try { initOrbitalFlow(root); }
    catch (error) {
      root.dataset.flowReady = 'error';
      const status = root.querySelector('[data-flow-status]');
      if (status) status.textContent = "The interactive model did not load. Open the guide below.";
      console.error('FLOW model could not start:', error);
    }
  }
}
