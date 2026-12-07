// ==========================================================
// ROULEAU : défilement vertical de tous les projets de la page d'accueil
// ----------------------------------------------------------
// Mobile (<= 625px) : vidéos verticales 1080x1920 (data-src-mobile).
// Ordinateur (> 625px) : vidéos horizontales 1920x1080 (data-src-desktop).
// Le contenu (titres, liens, vidéos, images) est lu dans les sections
// existantes de index.html : pour ajouter un projet, on continue à le
// mettre dans index.html comme avant, il apparaît ici automatiquement.
// Ce script doit être chargé AVANT swiper.js et scroll.js.
// ==========================================================
(function () {
  const MOBILE = window.innerWidth <= 625;
  const SRC = MOBILE ? 'srcMobile' : 'srcDesktop';             // quelle vidéo prendre
  const SKIP = MOBILE ? 'desktop-only' : 'mobile-only';         // éléments réservés à l'autre version
  const RATIO = MOBILE ? 16 / 9 : 9 / 16;                       // hauteur / largeur des vidéos

  // ---------- Réglages ----------
  const MIN = 0.80;    // taille des vidéos précédente et suivante (par rapport à la taille de base)
  const WIDTH = 0.70;  // largeur de la zone autour du centre
  const TILT = 38;     // inclinaison maximale du rouleau (degrés)
  const FADE = 0.40;   // opacité des vidéos précédente et suivante
  const ZOOM = 1.07;   // léger zoom progressif à l'approche du centre
  const GAP = 18;      // espace minimum entre les vidéos
  const PEEK = 50;     // hauteur visible de la vidéo précédente (sous le menu) et de la vidéo suivante (en bas) : identiques
  const SPACE = 14;    // espace visible entre la vidéo principale et ses voisines
  const FLAT = 0.12;   // zone où la vidéo principale reste parfaitement droite
  const DESK_BIG = 1.30;   // ordinateur : la vidéo principale est 30 % plus grande que la taille de base
  const DESK_MAX_W = 0.72; // ordinateur : largeur maximale de la vidéo principale (part de l'écran)
  // Rouleau gonflé (d'après la référence) : les vidéos s'enroulent sur un cylindre
  const G_MAIN = 1.3;   // hauteur de la vidéo principale par rapport au rayon du cylindre
  const G_GAP = MOBILE ? 26 : 38;  // écart visible entre vidéo précédente, principale et suivante
  const G_ZOOM = 1.04;  // léger zoom de la vidéo principale
  // Ordinateur : le rouleau occupe toute la hauteur de l'écran (la vidéo précédente monte jusqu'en haut),
  // la vidéo principale est plus grande et les voisines un peu plus petites
  const D_MAIN = 1.15;  // hauteur de la vidéo principale par rapport au rayon (ordinateur)
  const D_SIDE = 0.82;
  const M_PEEK = 20;    // mobile : hauteur visible de la vidéo précédente et de la vidéo suivante (la principale prend le reste)  // taille des vidéos précédente et suivante par rapport à la principale (ordinateur)
  const G_BOW = 32;     // bombé maximal des bords pendant le défilement (% de la largeur, de chaque côté)
  const G_SHADE = 0.6;  // ombre maximale sur les parties qui s'enroulent
  const POINTER = 'https://pub-a10275f333c642cb944fe34bf2332caa.r2.dev/icons/gros%20doigt.svg';

  // ---------- 1. Lecture du contenu des sections existantes ----------
  const sections = [...document.querySelectorAll('main > section')];
  const clean = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  const keep = el => !el.classList.contains(SKIP);
  const CATS = [];

  sections.forEach(section => {
    const name = clean(section.querySelector('.title-section'));
    const items = [];

    section.querySelectorAll('.swiper-slide').forEach(slide => {
      if (!keep(slide)) return;
      const titles = [...slide.querySelectorAll('.content-title')].filter(keep);
      const linkEl = slide.querySelector('a[href]');
      const href = linkEl ? linkEl.getAttribute('href') : '';
      const videos = [...slide.querySelectorAll('.video-container')].filter(v => keep(v) && v.dataset[SRC]).map(v => v.dataset[SRC]);
      const imgs = [...slide.querySelectorAll('.img-lines')].filter(i => keep(i) && i.dataset[SRC]).map(i => i.dataset[SRC]);
      if (!videos.length && !imgs.length) return;

      // Plusieurs titres et autant de vidéos dans la même slide (ex. ROAD TO BIZERTE + HLIF HOUSE) : un projet par vidéo
      if (titles.length > 1 && titles.length === videos.length) {
        videos.forEach((v, k) => items.push({ title: clean(titles[k]), href, videos: [v], imgs: [] }));
      } else {
        items.push({ title: clean(titles[0]), href, videos, imgs });
      }
    });

    section.querySelectorAll('.photo-album').forEach(album => {
      const img = album.querySelector('img');
      if (!img) return;
      items.push({ title: clean(album.querySelector('h2')), href: album.getAttribute('href') || '', videos: [], imgs: [img.getAttribute('src')] });
    });

    if (name && items.length) CATS.push({ name, items });
  });
  if (!CATS.length) return;

  // Les anciennes sections restent dans la page mais ne chargent plus aucune vidéo
  sections.forEach(section => {
    section.querySelectorAll('[data-src-mobile], [data-src-desktop]').forEach(el => {
      el.removeAttribute('data-src-mobile');
      el.removeAttribute('data-src-desktop');
    });
  });
  document.body.classList.add('rouleau-on', MOBILE ? 'rouleau-mobile' : 'rouleau-ordi');

  // ---------- 2. Construction du rouleau ----------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const videoTag = src => `<video muted loop playsinline webkit-playsinline preload="none" disablepictureinpicture data-src="${esc(src)}"></video>`;

  const bar = document.createElement('div');
  bar.id = 'rouleau-menu';
  bar.innerHTML = `<div id="rouleau-active"><span>${esc(CATS[0].name)}</span></div><ul id="rouleau-others"></ul>`;

  const scroller = document.createElement('div');
  scroller.id = 'rouleau';
  scroller.innerHTML = `<div id="rouleau-col">${CATS.map((c, ci) => c.items.map((it, i) => {
    let media;
    if (it.videos.length > 1) media = `<div class="rouleau-multi">${it.videos.map(videoTag).join('')}</div>`;
    else if (it.videos.length === 1) media = videoTag(it.videos[0]);
    else if (it.imgs.length > 1) media = `<div class="rouleau-stack">${it.imgs.map(s => `<img loading="lazy" src="${esc(s)}" alt="">`).join('')}</div>`;
    else media = `<img loading="lazy" src="${esc(it.imgs[0])}" alt="${esc(it.title)}">`;
    const title = it.title
      ? `<p class="rouleau-title">${esc(it.title)}${it.href ? `<img class="clickable-link-icon" src="${POINTER}" alt="">` : ''}</p>` : '';
    const open = it.href ? `a href="${esc(it.href)}"` : 'div';
    return `<${open} class="rouleau-tile${i === 0 ? ' first' : ''}" data-cat="${ci}">${media}${title}</${it.href ? 'a' : 'div'}>`;
  }).join('')).join('')}</div>`;

  const main = document.querySelector('main');
  main.appendChild(bar);
  main.appendChild(scroller);

  const tiles = [...scroller.querySelectorAll('.rouleau-tile')];
  const firsts = [...scroller.querySelectorAll('.rouleau-tile.first')];
  const activeEl = bar.querySelector('#rouleau-active');
  const othersEl = bar.querySelector('#rouleau-others');

  // La molette dans le rouleau ne doit pas déclencher le défilement par sections de scroll.js
  scroller.addEventListener('wheel', e => e.stopPropagation(), { passive: true });

  // Taille d'une vidéo selon sa distance au centre (0 = vidéo principale)
  function sizeAt(d) {
    const near = Math.exp(-Math.pow(d / WIDTH, 2));
    const focus = Math.exp(-Math.pow(d / 0.3, 2));   // seulement la vidéo principale
    return MIN + (ZOOM - MIN) * near + (bigZoom - ZOOM) * focus;
  }

  // ---------- 3. Tailles ----------
  // La vidéo principale est centrée entre le bout de la vidéo précédente (sous le menu)
  // et le bout de la vidéo suivante (en bas), qui dépassent de la même hauteur.
  let headBottom = 130, cy = 400, bigZoom = ZOOM, R = 300, FLATH = 200, RC = 100;
  let style = 'titre';    // 'actuel', 'gonfle', 'courbure' ou 'titre'
  function sizeTiles() {
    const vw = window.innerWidth, vh = scroller.clientHeight;
    const header = document.querySelector('header');
    if (header) bar.style.paddingTop = (header.getBoundingClientRect().bottom + 10) + 'px';
    headBottom = bar.getBoundingClientRect().bottom;

    if (style !== 'actuel') {
      // Mobile : le cylindre occupe l'espace sous le menu. Ordinateur : toute la hauteur de l'écran.
      const top = MOBILE ? headBottom : 0;
      R = (vh - top) / 2;
      cy = top + R;
      // Mobile : la vidéo principale prend toute la hauteur disponible, moins un bout de la précédente et de la suivante
      let h = MOBILE ? ((vh - top) - 2 * (M_PEEK + G_GAP)) / G_ZOOM : D_MAIN * R;
      const maxW = MOBILE ? vw - 40 : vw * 0.8;
      if (h / RATIO > maxW) h = maxW * RATIO;
      FLATH = h / 2 + G_GAP / 2;     // la vidéo principale reste à plat, en entier
      RC = Math.max(20, R - FLATH);  // rayon du cylindre sur lequel s'enroulent les voisines
      // écart entre les vidéos : l'espace voulu + ce que prend le zoom de la vidéo principale
      const gap = G_GAP + h * (G_ZOOM - 1);
      tiles.forEach(t => { t.style.width = (h / RATIO) + 'px'; t.style.marginBottom = gap + 'px'; });
      scroller.style.scrollPaddingTop = top + 'px';
      scroller.style.scrollPaddingBottom = '0px';
      return;
    }

    const top = headBottom + PEEK + SPACE, bottom = vh - PEEK - SPACE;
    cy = (top + bottom) / 2;

    let w, h;
    if (MOBILE) {
      // Taille de base : détermine la taille des vidéos précédente et suivante
      const hMax = (vh - 2 * (headBottom + 18)) / ZOOM;
      w = Math.max(140, Math.min(vw * 0.6, hMax * 9 / 16));
      h = w * RATIO;
      bigZoom = Math.max(ZOOM, Math.min((bottom - top) / h, (vw - 24) / w));
    } else {
      // Vidéo principale en 16:9 : toute la hauteur disponible, sans dépasser DESK_MAX_W de la largeur
      const mainW = Math.min((bottom - top) / RATIO, vw * DESK_MAX_W);
      w = mainW / DESK_BIG;
      h = w * RATIO;
      bigZoom = DESK_BIG;
    }

    // Écart entre les vidéos, calculé pour que les voisines s'arrêtent à SPACE pixels de la vidéo principale
    let gap = GAP;
    for (let k = 0; k < 6; k++) {
      const sN = sizeAt((h + gap) / (vh / 2));
      gap = Math.max(GAP, SPACE + h * (bigZoom + sN) / 2 - h);
    }
    tiles.forEach(t => { t.style.width = w + 'px'; t.style.marginBottom = gap + 'px'; });
    scroller.style.scrollPaddingTop = top + 'px';
    scroller.style.scrollPaddingBottom = (vh - bottom) + 'px';
  }

  // ---------- 4. Vidéos : chargées et lues seulement quand elles approchent de l'écran ----------
  const vidObs = new IntersectionObserver(entries => entries.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.src) {
        v.src = v.dataset.src;
        v.addEventListener('loadedmetadata', () => {
          // Vidéo dont le format ne correspond pas au cadre : affichée en entier plutôt que coupée
          const landscape = v.videoWidth > v.videoHeight;
          if (MOBILE ? landscape : !landscape) v.classList.add('entier');
        }, { once: true });
      }
      v.muted = true;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }), { root: scroller, rootMargin: '60% 0px', threshold: 0 });
  scroller.querySelectorAll('video').forEach(v => vidObs.observe(v));

  // ---------- 5. Titre de catégorie : effet brouillage (mêmes alphabets que la page Contact) ----------
  const GLYPHS = [...'ILIASMOHSNIGMAILCOM', ...'اٛلياسموشنيجمـيلكوم', ...'ｲﾘｱｽﾓｼﾆﾒｲﾙｺﾑ', ...'อิเลียสมอชนิจีเมลคอม']
    .filter(c => c.trim() && !/[̀-ͯัิ-ฺ็-๎ً-ٰٟۛ]/.test(c));
  const pick = () => GLYPHS[Math.random() * GLYPHS.length | 0];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let token = 0, shown = 0;

  async function scramble(name, my) {
    const old = activeEl.textContent, len = Math.max(old.length, name.length);
    activeEl.innerHTML = '<span></span>';
    const sp = activeEl.firstElementChild;
    for (let f = 0; f <= len + 8; f++) {
      if (my !== token) return;
      let out = '';
      for (let i = 0; i < len; i++) {
        let c;
        if (i < f - 8) c = name[i] || '';
        else if (i < f) c = (name[i] === ' ' || old[i] === ' ') ? ' ' : pick();
        else c = old[i] || '';
        if (c) out += `<b>${c === ' ' ? '&nbsp;' : esc(c)}</b>`;
      }
      sp.innerHTML = out;
      await wait(32);
    }
    if (my === token) activeEl.innerHTML = `<span>${esc(name)}</span>`;
  }

  const listHTML = i => CATS.map((c, j) => j === i ? '' : `<li data-i="${j}">${esc(c.name)}</li>`).join('');
  othersEl.innerHTML = listHTML(0);

  async function changeTitle(i) {
    if (i === shown) return;
    shown = i;
    const my = ++token;
    othersEl.classList.add('fade');
    await scramble(CATS[i].name, my);
    if (my !== token) return;
    othersEl.innerHTML = listHTML(i);
    othersEl.classList.remove('fade');
  }

  // ---------- 6. Navigation ----------
  const targetFor = el => el.offsetTop + el.offsetHeight / 2 - cy;
  let current = 0, jumping = false;

  othersEl.addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li) return;
    const i = +li.dataset.i;
    current = i; jumping = true;
    changeTitle(i);
    scroller.scrollTo({ top: targetFor(firsts[i]), behavior: 'smooth' });
    setTimeout(() => jumping = false, 900);
  });

  // Changement de catégorie : seul le titre change, le calage est fait par le défilement lui-même
  function arrive(i) {
    current = i;
    changeTitle(i);
  }

  // Cliquer sur une vidéo qui n'est pas au centre la ramène au centre (au lieu d'ouvrir le projet)
  tiles.forEach(t => t.addEventListener('click', e => {
    if (!t.classList.contains('au-centre')) {
      e.preventDefault();
      scroller.scrollTo({ top: targetFor(t), behavior: 'smooth' });
    }
  }));

  // Clavier (ordinateur) : flèches et Page haut/bas passent à la vidéo précédente ou suivante.
  // Écouté avant scroll.js, pour que l'ancien défilement par sections ne se déclenche pas.
  window.addEventListener('keydown', e => {
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    let best = 0, bestD = Infinity;
    tiles.forEach((t, i) => {
      const r = t.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - cy);
      if (d < bestD) { bestD = d; best = i; }
    });
    const next = tiles[Math.max(0, Math.min(tiles.length - 1, best + dir))];
    scroller.scrollTo({ top: targetFor(next), behavior: 'smooth' });
  });

  // Work ramène en haut du rouleau (comme le retour en haut de page d'avant)
  document.querySelectorAll('.nav-item').forEach(link => {
    if (link.textContent.trim().toLowerCase() === 'work') {
      link.addEventListener('click', () => scroller.scrollTo({ top: 0, behavior: 'smooth' }));
    }
  });

  // ---------- 7. Effet rouleau ----------
  function frame() {
    const vh = scroller.clientHeight;

    let idx = 0;
    firsts.forEach((f, i) => { if (f.getBoundingClientRect().top < cy + 10) idx = i; });
    if (idx !== current && !jumping) arrive(idx);

    const st = scroller.scrollTop; vel += ((st - lastSt) - vel) * 0.18; lastSt = st;
    if (style !== 'actuel') { drum(vh); requestAnimationFrame(frame); return; }

    tiles.forEach(t => {
      const r = t.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (mid < -vh * .5 || mid > vh * 1.5) return;
      const d = (mid - cy) / (vh / 2);
      const near = Math.exp(-Math.pow(d / WIDTH, 2));
      const s = sizeAt(d);
      const a = Math.min(1, Math.max(0, (Math.abs(d) - FLAT) / (1 - FLAT)));
      const rot = -Math.sign(d) * TILT * a * a * (3 - 2 * a);
      t.style.transform = `perspective(900px) rotateX(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      t.style.opacity = (FADE + (1 - FADE) * near).toFixed(3);
      t.style.zIndex = Math.round(near * 100);
      t.classList.toggle('au-centre', Math.abs(d) < 0.25);
    });
    requestAnimationFrame(frame);
  }

  // ---------- Rouleau gonflé : projection sur un cylindre ----------
  // Chaque vidéo garde sa largeur ; en s'éloignant du centre elle est « avalée » par le cylindre :
  // on n'en voit plus qu'une bande de plus en plus fine, côté centre, comme une bande qui se déroule.
  let vel = 0, lastSt = 0, curveR = 1e6;
  const proj = y => {                       // position à l'écran d'un point du rouleau déplié
    if (style !== 'gonfle') {
      // Courbure : à l'arrêt la colonne est plate ; plus on défile vite, plus elle se courbe
      const th = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, (y - cy) / curveR));
      return cy + curveR * Math.sin(th);
    }
    const u = y - cy, a = Math.abs(u);
    if (a <= FLATH) return y;                // partie plate : la vidéo principale
    const th = Math.min(Math.PI / 2, (a - FLATH) / RC);
    return cy + Math.sign(u) * (FLATH + RC * Math.sin(th));
  };
  function drum(vh) {
    // rayon de courbure selon la vitesse : très grand à l'arrêt (plat), plus petit en défilement rapide
    const target = R * (1.15 + 6 / (1 + Math.abs(vel) * 0.7));
    curveR += (target - curveR) * 0.1;
    const curving = style !== 'gonfle';
    let centre = null;
    tiles.forEach(t => {
      // position "dépliée" de la vidéo, sans tenir compte de la transformation en cours
      const top0 = t.offsetTop - scroller.scrollTop, h = t.offsetHeight, bot0 = top0 + h;
      if (bot0 < cy - FLATH - RC * 1.6 - vh || top0 > cy + FLATH + RC * 1.6 + vh) { t.style.visibility = 'hidden'; return; }
      const p0 = proj(top0), p1 = proj(bot0), band = p1 - p0;
      if (band < 1) { t.style.visibility = 'hidden'; return; }
      t.style.visibility = 'visible';
      const above = Math.max(0, Math.min(1, (cy - top0) / h)); // part de la vidéo au-dessus du centre
      const cropTop = (h - band) * above, cropBot = (h - band) - cropTop;
      const mid = (top0 + bot0) / 2, d = (mid - cy) / R;
      const focus = Math.exp(-Math.pow(d / 0.35, 2));
      const side = MOBILE ? 1 : D_SIDE;              // ordinateur : voisines un peu plus petites
      const z = side + (G_ZOOM - side) * focus;
      t.style.transformOrigin = `50% ${cropTop + band / 2}px`;
      t.style.transform = `translateY(${(p0 - (top0 + cropTop)).toFixed(2)}px) scale(${z.toFixed(4)})`;

      if (!curving) {
        t.style.clipPath = `inset(${cropTop.toFixed(2)}px 0 ${cropBot.toFixed(2)}px 0)`;
      } else {
        // Les bords gauche et droit se bombent comme sur un cylindre (courbe douce, 16 points par côté)
        const L = [], Rt = [];
        for (let k = 0; k <= 16; k++) {
          const f = k / 16, yy = cropTop + band * f, ys = p0 + band * f;
          const th = Math.asin(Math.max(-1, Math.min(1, (ys - cy) / curveR)));
          const ins = G_BOW * (1 - Math.cos(th)) * (1 - focus);   // la vidéo principale reste plate
          L.push(`${ins.toFixed(2)}% ${yy.toFixed(1)}px`);
          Rt.unshift(`${(100 - ins).toFixed(2)}% ${yy.toFixed(1)}px`);
        }
        t.style.clipPath = `polygon(${L.concat(Rt).join(',')})`;
        // Ombre sur les parties qui s'enroulent : donne le volume du rouleau
        const thTop = Math.asin(Math.max(-1, Math.min(1, (p0 - cy) / curveR)));
        const thBot = Math.asin(Math.max(-1, Math.min(1, (p1 - cy) / curveR)));
        t.style.setProperty('--ombre-haut', (G_SHADE * (1 - Math.cos(thTop)) * (1 - focus)).toFixed(3));
        t.style.setProperty('--ombre-bas', (G_SHADE * (1 - Math.cos(thBot)) * (1 - focus)).toFixed(3));
        t.style.setProperty('--ombre-y0', cropTop.toFixed(1) + 'px');
        t.style.setProperty('--ombre-y1', (cropTop + band).toFixed(1) + 'px');
      }
      t.style.opacity = (0.45 + 0.55 * Math.cos(Math.max(-1.4, Math.min(1.4, d)))).toFixed(3);
      t.style.zIndex = Math.round(focus * 100);
      t.classList.toggle('au-centre', Math.abs(d) < 0.3);
      if (Math.abs(d) < 0.3) centre = t;
    });
    if (style === 'titre' && centre && centre !== bigFor) showBigTitle(centre);
    placeHand(centre);
    if (style === 'titre') marquee();
  }

  // ---------- Grand titre du projet, qui défile derrière les vidéos ----------
  // Texte plein uniquement. Il défile lentement, accélère avec le rouleau et change de sens quand on remonte.
  // Sur ordinateur, il réagit à la souris, de façon discrète (plusieurs interactions à comparer).
  const big = document.createElement('div');
  big.id = 'rouleau-bigtitle';
  main.appendChild(big);
  let bigFor = null, line = null, mvx = 0, lastMx = null, cx = -9999, cyM = -9999, brake = 0;
  const souris = 'lumiere';   // retenu : les lettres s'allument autour de la souris (autres essais : 'couleur', 'ecartement', 'frein', 'vitesse')
  const ORANGE = [209, 135, 23], CREAM = [222, 221, 201];

  window.addEventListener('mousemove', e => {
    if (lastMx !== null) mvx += ((e.clientX - lastMx) - mvx) * 0.35;
    lastMx = e.clientX; cx = e.clientX; cyM = e.clientY;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { cx = cyM = -9999; });

  function showBigTitle(t) {
    bigFor = t;
    const raw = ((t.querySelector('.rouleau-title') || {}).textContent || '').trim();
    big.style.opacity = '0';
    setTimeout(() => {
      if (bigFor !== t) return;
      const size = Math.min(t.offsetHeight * 0.3, MOBILE ? 86 : 170);
      big.style.top = cy + 'px';
      big.style.fontSize = size + 'px';
      // chaque lettre dans sa propre balise, pour les interactions lettre par lettre
      const letters = [...raw].map(c => `<span class="l">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
      const unit = `<span class="u"><b>${letters}</b><i>/</i></span>`;
      big.innerHTML = `<div class="ligne"><div class="piste">${unit.repeat(8)}</div></div>`;
      const piste = big.querySelector('.piste');
      const ls = [...piste.querySelectorAll('.l')];
      line = {
        el: big.firstElementChild, piste,
        uw: piste.querySelector('.u').offsetWidth,
        x: line ? line.x : -Math.random() * 200,
        letters: ls.map(el => ({ el, c: el.offsetLeft + el.offsetWidth / 2, f: 0 }))
      };
      big.style.opacity = '1';
    }, 160);
  }

  function marquee() {
    if (!line) return;
    mvx *= 0.92;
    const r = line.el.getBoundingClientRect();
    const lineY = r.top + r.height / 2;
    const near = cyM > -9000 ? Math.exp(-Math.pow((cyM - lineY) / (r.height * 0.9), 2)) : 0; // souris à hauteur du texte

    let speed = (MOBILE ? 0.5 : 0.8) + Math.min(Math.abs(vel) * 0.45, 30);
    let sens = vel < -0.3 ? 1 : -1;
    if (souris === 'vitesse') {
      speed += Math.min(Math.abs(mvx) * 0.9, 40);
      if (Math.abs(mvx) > 1.5) sens = mvx > 0 ? 1 : -1;
    }
    if (souris === 'frein') {
      // le texte ralentit jusqu'à s'arrêter quand la souris passe dessus
      brake += (near - brake) * 0.08;
      speed *= 1 - brake;
    }
    line.x += sens * speed;
    if (line.uw > 0) { while (line.x <= -line.uw) line.x += line.uw; while (line.x > 0) line.x -= line.uw; }
    line.piste.style.transform = `translate3d(${line.x.toFixed(1)}px,0,0)`;

    // effets lettre par lettre autour de la souris
    const perLetter = souris === 'lumiere' || souris === 'couleur' || souris === 'ecartement';
    big.classList.toggle('attenue', souris === 'lumiere');
    if (!perLetter && !line.reset) {
      line.letters.forEach(l => { l.el.style.opacity = ''; l.el.style.color = ''; l.el.style.transform = ''; });
      line.reset = true;
    }
    if (!perLetter) return;
    line.reset = false;
    const left = r.left + line.x, W = window.innerWidth;
    line.letters.forEach(l => {
      const lx = left + l.c;
      if (lx < -200 || lx > W + 200) return;
      const dx = lx - cx;
      const target = near * Math.exp(-Math.pow(dx / 170, 2));   // 1 sous la souris, 0 loin
      l.f += (target - l.f) * 0.15;
      if (l.f < 0.002 && target === 0) { if (l.on) { l.el.style.opacity = ''; l.el.style.color = ''; l.el.style.transform = ''; l.on = false; } return; }
      l.on = true;
      if (souris === 'lumiere') l.el.style.opacity = (0.3 + 0.7 * l.f).toFixed(3);
      if (souris === 'couleur') l.el.style.color = `rgb(${CREAM.map((c, i) => Math.round(c + (ORANGE[i] - c) * l.f)).join(',')})`;
      if (souris === 'ecartement') l.el.style.transform = `translateX(${(Math.sign(dx) * 22 * l.f).toFixed(1)}px)`;
    });
  }


  // ---------- Main animée : indique qu'on peut ouvrir le projet de la vidéo principale ----------
  // Une seule main, placée à chaque image à côté de la vidéo principale (position à choisir).
  const hand = document.createElement('a');
  hand.id = 'rouleau-main';
  hand.innerHTML = `<img class="clickable-link-icon" src="${POINTER}" alt="Voir le projet">`;
  main.appendChild(hand);
  const handPos = 'bas-droite';   // retenu : sur le fond, à côté du coin en bas à droite de la vidéo
  function placeHand(centre) {
    const href = centre && centre.getAttribute('href');
    const show = !!href && Math.abs(vel) < 2;
    hand.classList.toggle('visible', show);
    if (!centre) return;
    if (href) hand.setAttribute('href', href);
    const r = centre.getBoundingClientRect(), size = hand.offsetWidth || 44, m = MOBILE ? 10 : 16, W = window.innerWidth;
    let x, y;
    if (handPos === 'haut-gauche') { x = r.left + m; y = r.top + m; }
    else if (handPos === 'haut-droite') { x = r.right - size - m; y = r.top + m; }
    else if (handPos === 'bas-gauche') { x = r.left - size - m; y = r.bottom - size; }
    else { x = r.right + m; y = r.bottom - size; }
    x = Math.max(4, Math.min(W - size - 4, x));
    hand.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }


  document.body.classList.toggle('rouleau-titre', style === 'titre');

  document.addEventListener('DOMContentLoaded', () => {
    sizeTiles();
    window.addEventListener('resize', sizeTiles);
    requestAnimationFrame(frame);
  });
})();
