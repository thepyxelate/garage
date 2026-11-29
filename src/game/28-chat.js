/* ---- chat: Enter to type, bubbles over the car that said it ---- */
let myName = 'Driver';
try { myName = (localStorage.getItem('raven-rs-name') || cfg.sticker || 'Driver').slice(0, 16) || 'Driver'; } catch (e) { /* storage unavailable */ }
function tagFor(id) {
  const p = id === 'me' ? roam.meTag : net.players.get(id);
  if (id === 'me') {
    if (!roam.meTag) { roam.meTag = { el: null, msg: '', msgT: 0 }; }
    return ensureTagEl(roam.meTag, myName);
  }
  return ensureTagEl(p, p.name);
}
function ensureTagEl(p, name) {
  if (!p.el) {
    p.el = el('div', 'tag'); const bb = el('span', 'bb'), nm = el('span', 'nm', name);
    p.el.append(bb, nm); $('roTags').append(p.el); p.bb = bb; p.nm = nm;
  }
  return p;
}
function showChat(id, text) {
  text = String(text).replace(/\s+/g, ' ').trim().slice(0, 80); if (!text) return;
  const t = tagFor(id), name = id === 'me' ? myName : net.players.get(id).name;
  t.msg = text; t.msgT = 5 + text.length * 0.06; t.bb.textContent = text; t.el.classList.add('says');
  const line = el('p'); const b = el('b', '', name + ': '); if (id !== 'me') b.style.color = net.players.get(id).color; line.append(b, document.createTextNode(text));
  const log = $('chatLog'); log.append(line); while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => line.classList.add('old'), 14000);
}
// cheat codes typed in chat: handled locally, never sent to other players
// they only work in free roam: never during a race, where they would be plain cheating against other drivers
const CHEATS = { '/nitro': () => { if (ev.active || mp.race) return 'Not during a race'; roam.infNos = !roam.infNos; return 'Infinite nitro ' + (roam.infNos ? 'ON' : 'OFF'); } };
function chatCheat(text) {
  const fn = CHEATS[text.trim().toLowerCase()]; if (!fn) return false;
  const line = el('p'); line.append(el('b', '', 'Mod: '), document.createTextNode(fn()));
  const log = $('chatLog'); log.append(line); while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => line.classList.add('old'), 6000);
  return true;
}
function openChat() { roam.chat = true; const i = $('chatIn'); i.hidden = false; i.value = ''; $('chat').classList.add('open'); i.focus(); releaseKeys(); }
function closeChat(send) {
  const i = $('chatIn');
  if (send && i.value.trim() && !chatCheat(i.value)) net.sendChat(i.value);
  roam.chat = false; i.blur(); i.hidden = true; $('chat').classList.remove('open');
}

/* ---- "Rahmat": G thanks the nearest driver ----
   A small social answer for a good race, a let-past or a help: everyone sees it in chat, the driver thanked also gets a
   pop-up (real players through an addressed message, bots answer back). No points: a thank-you is its own reward. */
const THANK_R = 30, THANK_BACK = ['Arzimaydi! Drive safe.', 'Anytime, friend!', 'Sog‘ bo‘ling!', 'Rahmat to you too!', 'See you on the road!'];
let thankT = -99;
function nearestDriver(maxD) {
  let best = null, bd = maxD;
  for (const p of net.players.values()) {
    if (p.x === undefined || (p.rig && !p.rig.visible)) continue;
    const d = Math.hypot(p.x - roam.x, p.z - roam.z); if (d < bd && Math.abs((p.y || 0) - roam.y) < 4) { bd = d; best = p; }
  }
  return best;
}
function thankNearest() {
  if (roamT - thankT < 4) return;
  const p = nearestDriver(THANK_R); if (!p) { showPop('Nobody close enough to thank', 'info'); return; }
  thankT = roamT;
  const text = 'Rahmat, ' + p.name + '! 🙏';
  showChat('me', text);
  if (p.remote) { if (net.transport && net.inRoom) net.transport.chat(text); mpSend(p.id, { k: 'ty' }); }
  else setTimeout(() => { if (roam.active && net.players.has(p.id)) botSay(p.id, THANK_BACK[Math.floor(Math.random() * THANK_BACK.length)]); }, 900 + Math.random() * 1200);
}
function thankedBy(name) { showPop('🙏 ' + name.toUpperCase() + ' SAYS RAHMAT', 'info'); }
