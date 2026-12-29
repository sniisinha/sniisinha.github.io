// Interactive portfolio: one page, seven views (Home, Playlist and five sections).
// All the text lives in index.html. This file only switches views and moves the record between them.
(() => {
  'use strict';

  const TRACKS = [
    { id: 'about', hash: 'about', name: 'About me' },
    { id: 'experience', hash: 'experience', name: 'Experience' },
    { id: 'research', hash: 'research', name: 'Research' },
    { id: 'projects', hash: 'projects', name: 'Projects' },
    { id: 'off', hash: 'off-the-clock', name: 'Off the clock' }
  ];
  const TITLE = 'Snigdha Sinha';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const page = $('.page'), home = $('.home'), menu = $('.menu'), sect = $('.sect');
  const player = $('.player'), sleeve = $('.slip'), homeDisc = $('.disc'), words = $('.words');
  const big = $('.big'), bigLabel = $('.label'), fly = $('.fly'), flyLabel = $('.fly i'), disk = $('.disk');
  const nav = $('.nav'), navVeil = $('.nav-veil'), sheet = $('.sheet'), sheetVeil = $('.sheet-veil');
  const contact = $('.contact'), foot = $('.foot');
  const [flyArt, flyCover] = flyLabel.children;

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trackAt = (id) => TRACKS.findIndex((t) => t.id === id);
  const artOf = (id) => 'assets/img/label-' + id + '.webp';
  const focus = (el) => el && el.focus({ preventScroll: true });

  // view: the page being shown. moving: 'leave' (Playlist to a section), 'rewind' (a section to the
  // Playlist) or 'homing' (anywhere to Home). old: the page still fading out during that move.
  let view = 'home', moving = null, old = null, going = false, timer = 0, running = [], opener = null;

  /* ---------- Drawing the current state ---------- */

  function draw(arrive = false) {
    page.className = 'page' + (going ? ' going' : '') + (arrive ? ' arrive' : '') + (moving ? ' ' + moving : '');
    home.hidden = view !== 'home';
    menu.hidden = view !== 'menu' && old !== 'menu';
    const id = trackAt(old) >= 0 ? old : trackAt(view) >= 0 ? view : null;
    sect.hidden = !id;
    fly.hidden = !moving;
    if (id) drawSection(id);
    $$('.track').forEach((b) => b.classList.toggle('now', moving === 'leave' && b.dataset.go === view));
  }

  function drawSection(id) {
    const at = trackAt(id), many = TRACKS.length, done = (at + 1) / many * 100 + '%';
    $('.pcard h1').textContent = TRACKS[at].name;
    $('.tab').textContent = 'Track ' + (at + 1) + ' of ' + many;
    $('.pcard .bar i').style.width = done;
    $('.pcard .bar b').style.left = done;
    $('.disk i img').src = artOf(id);
    [['.prev', 'Previous: ', at + many - 1], ['.next', 'Next: ', at + 1]].forEach(([key, word, n]) => {
      const b = $('.pkeys ' + key), t = TRACKS[n % many];
      b.dataset.go = t.id; b.title = t.name; b.setAttribute('aria-label', word + t.name);
    });
    $$('[data-in]', sect).forEach((el) => { el.hidden = el.dataset.in !== id; });
    $$('.nav [data-go]').forEach((b) => (b.dataset.go === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  }

  /* ---------- Changing view ---------- */

  function halt() {
    clearTimeout(timer);
    running.forEach((a) => a.cancel());
    running = [];
  }

  function change(to, move = null, { arrive = false, push = true } = {}) {
    halt();
    scrollTo(0, 0);
    old = move ? view : null;
    view = to; moving = move; going = false;
    setNav(false); setSheet(false); setFoot(false);
    if (to === 'off') resetShelves();
    sleeveTo(sleeveAt, 0);
    draw(arrive);
    const t = TRACKS[trackAt(to)], hash = t ? '#' + t.hash : to === 'menu' ? '#playlist' : '';
    document.title = (t ? t.name + ' | ' : to === 'menu' ? 'Playlist | ' : '') + TITLE;
    if (push && location.hash !== hash) {
      try { history.pushState(null, '', hash || location.pathname + location.search); } catch { /* some file previews don't allow it; the page still works */ }
    }
    if (push && to !== 'home') focus(to === 'menu' ? $('.menu h1') : $('.pcard h1'));
  }

  function settle() {
    const wasHoming = moving === 'homing';
    moving = null; old = null;
    draw();
    halt();
    if (wasHoming && document.activeElement === document.body) focus(homeDisc);
  }

  // Home to Playlist: the record rolls out of its sleeve and the big one rolls in.
  function toMenu() {
    if (view !== 'home' || moving || going) return;
    if (still()) return change('menu');
    going = true;
    setFoot(false);
    draw();
    timer = setTimeout(() => change('menu', null, { arrive: true }), 780);
  }

  // Playlist to a section: the big record shrinks into the player.
  function open(id) {
    if (moving === 'leave') return;
    if (still()) return change(id);
    const turn = angle(bigLabel);
    change(id, 'leave');
    tuck(menu, false, turn, id);
  }

  // A section back to the Playlist: the same move in reverse.
  function toList() {
    if (still()) return change('menu');
    const id = view, turn = angle($('.disk i'));
    change('menu', 'rewind');
    tuck(sect, true, turn, id);
  }

  // Anywhere to Home: the record crosses over, lines up beside its sleeve and slides in.
  function toHome() {
    if (view === 'home') return;
    if (still()) return change('home');
    const from = view, turn = angle(from === 'menu' ? bigLabel : $('.disk i'));
    change('home', 'homing');
    sleeveIn(from, turn);
  }

  function go(id) {
    if (id === 'home') return toHome();
    if (view === 'menu' && trackAt(id) >= 0) return open(id);
    change(id);
  }

  /* ---------- Moving the record ---------- */

  // Position of an element inside the page.
  function box(el) {
    const a = el.getBoundingClientRect(), p = page.getBoundingClientRect();
    return { x: a.left - p.left, y: a.top - p.top, d: a.width };
  }
  function angle(el) {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return Math.atan2(m.b, m.a);
  }
  function animate(el, frames, options) {
    running.push(el.animate(frames, { fill: 'both', ...options }));
  }
  function placeFly(at, turn) {
    Object.assign(fly.style, { left: at.x + 'px', top: at.y + 'px', width: at.d + 'px', height: at.d + 'px' });
    flyLabel.style.inset = '';
    flyArt.style.transform = 'rotate(' + turn + 'rad)';
    flyCover.style.transform = 'rotate(' + turn + 'rad)';
    flyCover.style.opacity = '';
  }

  // over: the page being left, which fades away on top of the new one.
  function tuck(over, back, turn, id) {
    const a = box(big), b = box(disk), ms = 1000, way = (frames) => (back ? frames.reverse() : frames);
    const run = (el, frames, o) => animate(el, frames, { duration: ms, easing: 'cubic-bezier(.55,0,.2,1)', ...o });
    const dx = b.x + b.d / 2 - a.x - a.d / 2, dy = b.y + b.d / 2 - a.y - a.d / 2;
    flyArt.src = artOf(id);
    placeFly(a, turn);
    if (back) flyCover.style.transform = '';
    else for (const im of flyLabel.children) run(im, [{ transform: 'rotate(' + turn + 'rad)' }, { transform: 'rotate(0rad)' }]);
    run(fly, way([{ transform: 'translate(0px,0px) rotate(0deg) scale(1)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(360deg) scale(' + b.d / a.d + ')' }]));
    run(flyLabel, way([{ inset: '33.4%' }, { inset: '25%' }]));
    run(flyCover, way([{ opacity: 1 }, { opacity: 0 }]));
    run(flyLabel, way([{ opacity: 0 }, { opacity: 1 }]), { pseudoElement: '::after' }); // only the small record has this dot
    if (back) run($('.menu .back'), [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1, offset: .66 }, { opacity: 1 }], { easing: 'linear' });
    // Clear the old page's words first, then its paper, so the two pages' text never overlaps.
    for (const el of over.children) if (!el.matches('.me') || page.offsetWidth <= 640) run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms * .28, easing: 'linear' });
    run(over, [{ opacity: 1 }, { opacity: 1, offset: .26 }, { opacity: 0, offset: .66 }, { opacity: 0 }], { easing: 'linear' });
    timer = setTimeout(settle, ms + 20);
  }

  function sleeveIn(from, turn) {
    const wasMenu = from === 'menu', over = wasMenu ? menu : sect, ms = 1250;
    const a = box(wasMenu ? big : disk), b = box(homeDisc), out = b.d * .34;
    const run = (el, frames, o) => animate(el, frames, { duration: ms, easing: 'linear', ...o });
    const dx = a.x + a.d / 2 - b.x - b.d / 2, dy = a.y + a.d / 2 - b.y - b.d / 2;
    if (!wasMenu) flyArt.src = artOf(from);
    placeFly(b, turn);
    flyLabel.style.inset = wasMenu ? '33.4%' : '25%';
    flyCover.style.opacity = wasMenu ? 1 : 0;
    run(fly, [
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(0deg) scale(' + a.d / b.d + ')', easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: 'translate(' + out + 'px,0px) rotate(360deg) scale(1)', offset: .62, easing: 'cubic-bezier(.45,0,.2,1)' },
      { transform: 'translate(0px,0px) rotate(360deg) scale(1)' }]);
    run(flyLabel, [{ opacity: 1 }, { opacity: 1, offset: .2 }, { opacity: 0, offset: .55 }, { opacity: 0 }]); // Home's record has a plain label
    for (const el of over.children) run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms * .24 });
    run(over, [{ opacity: 1 }, { opacity: 1, offset: .22 }, { opacity: 0, offset: .5 }, { opacity: 0 }]);
    run(sleeve, [{ opacity: 0 }, { opacity: 0, offset: .42 }, { opacity: 1, offset: .62 }, { opacity: 1 }]);
    run(words, [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }]);
    timer = setTimeout(settle, ms + 20);
  }

  /* ---------- Pages menu, resume and contact bar ---------- */

  const isOpen = (el) => el.classList.contains('open');
  function setNav(on) {
    nav.classList.toggle('open', on);
    navVeil.classList.toggle('open', on);
    disk.classList.toggle('held', on);
    $('.play').classList.toggle('held', on);
    $$('[data-nav]').forEach((b) => b.setAttribute('aria-expanded', on));
  }
  function setSheet(on) { sheet.hidden = sheetVeil.hidden = !on; }
  function setFoot(on) {
    foot.classList.toggle('open', on);
    contact.classList.toggle('open', on);
    contact.setAttribute('aria-expanded', on);
  }
  function closeNav() { setNav(false); focus(opener); }
  function closeSheet() { setSheet(false); focus(opener); }

  /* ---------- Projects: a deck of sleeves ---------- */

  const sleeves = $$('.slv'), notes = $$('.note');
  let sleeveAt = 0;
  function sleeveTo(n, dir) {
    const many = sleeves.length;
    sleeveAt = (n + many) % many;
    sleeves.forEach((el, i) => {
      const deep = (i - sleeveAt + many) % many;
      el.className = 'slv d' + deep + (dir === 1 && deep === many - 1 ? ' toback' : '') + (dir === -1 && deep === 0 ? ' tofront' : '');
    });
    notes.forEach((el, i) => { el.hidden = i !== sleeveAt; });
    $('.flip span').textContent = sleeveAt + 1 + ' of ' + many;
  }
  const flip = (dir) => sleeveTo(sleeveAt + dir, dir);

  /* ---------- Off the clock: three shelves of covers that turn over ---------- */

  const tabs = $$('.rk-tabs button'), rows = $$('.rk-row'), say = $('.rk-say');
  function showShelf(n) {
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    rows.forEach((r, i) => r.classList.toggle('on', i === n));
    $('.rk-tag').textContent = tabs[n].dataset.tag;
    say.textContent = '';
  }
  function turn(cover, on) {
    cover.setAttribute('aria-pressed', on);
    $('.rk-front', cover).setAttribute('aria-hidden', on);
    $('.rk-rear', cover).setAttribute('aria-hidden', !on);
  }
  function pick(cover) {
    const on = cover.getAttribute('aria-pressed') !== 'true';
    $$('.rk-it', cover.parentNode).forEach((c) => turn(c, c === cover && on));
    say.textContent = on ? $$('.rk-rear > *', cover).map((e) => e.textContent).join('. ') : '';
  }
  function resetShelves() { $$('.rk-it').forEach((c) => turn(c, false)); showShelf(0); }

  /* ---------- Clicks, keys and swipes ---------- */

  homeDisc.addEventListener('click', toMenu);
  sleeve.addEventListener('click', toMenu);
  $('.tolist').addEventListener('click', toList);
  $$('.tohome').forEach((b) => b.addEventListener('click', toHome));
  $$('[data-go]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); go(b.dataset.go); }));
  $$('[data-nav]').forEach((b) => b.addEventListener('click', () => { opener = b; setFoot(false); setNav(true); focus($('.shut', nav)); }));
  $('.shut', nav).addEventListener('click', closeNav);
  navVeil.addEventListener('click', closeNav);
  $('.pop').addEventListener('click', (e) => { opener = e.currentTarget; setFoot(false); setSheet(true); focus($('.shut', sheet)); });
  $('.shut', sheet).addEventListener('click', closeSheet);
  sheetVeil.addEventListener('click', closeSheet);
  contact.addEventListener('click', () => setFoot(!isOpen(foot)));
  $('.flip .before').addEventListener('click', () => flip(-1));
  $('.flip .after').addEventListener('click', () => flip(1));
  tabs.forEach((b, i) => b.addEventListener('click', () => showShelf(i)));
  $$('.rk-it').forEach((c) => c.addEventListener('click', () => pick(c)));

  const deck = $('.deckof');
  let startX = 0;
  deck.addEventListener('click', (e) => { if (!e.target.closest('a')) flip(1); });
  deck.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
  deck.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) { e.preventDefault(); flip(dx < 0 ? 1 : -1); }
  });

  addEventListener('keydown', (e) => {
    const inNav = isOpen(nav), inSheet = !sheet.hidden;
    if (e.key === 'Escape') { if (inSheet) closeSheet(); else if (inNav) closeNav(); else setFoot(false); }
    if (view === 'projects' && !inNav && !moving && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) flip(e.key === 'ArrowRight' ? 1 : -1);
    const over = inSheet ? sheet : inNav ? nav : null;
    if (e.key === 'Tab' && over) { // keep the keyboard inside whatever is open on top
      const all = $$('button, a, [tabindex]', over), first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); focus(last); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); focus(first); }
    }
  });

  /* ---------- Links to a page, and the browser's Back button ---------- */

  function fromAddress() {
    const hash = location.hash.slice(1), track = TRACKS.find((t) => t.hash === hash);
    change(track ? track.id : hash === 'playlist' ? 'menu' : hash === 'skills' ? 'about' : 'home', null, { push: false });
    if (hash === 'contact') setFoot(true); // the old site's #skills and #contact links still lead somewhere useful
  }
  history.scrollRestoration = 'manual';
  addEventListener('popstate', fromAddress);
  fromAddress();

  // Fetch the record labels once the page is quiet, so they are ready before a record moves.
  addEventListener('load', () => TRACKS.forEach((t) => { new Image().src = artOf(t.id); }));
})();
