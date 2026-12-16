import { Scena, ODSLONY } from './scena.js';

const $ = (s, o = document) => o.querySelector(s);
const $$ = (s, o = document) => [...o.querySelectorAll(s)];
const spokojnie = matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;
const nowa = (plotno) => { try { return new Scena(plotno, { spokojnie }); } catch { plotno.remove(); return null; } };
const barwa = (n) => html.style.setProperty('--swiatlo', { koncert: '#ff6f9c', gala: '#ffb95e', targi: '#5fe0d0' }[n]);

/* ---------- menu ---------- */
const burger = $('.burger');
const menu = (otworz) => { burger.setAttribute('aria-expanded', otworz); document.body.classList.toggle('menu-jest', otworz); };
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
$('.menu').addEventListener('click', (z) => { if (z.target.closest('a')) menu(false); });
addEventListener('keydown', (z) => { if (z.key === 'Escape' && document.body.classList.contains('menu-jest')) { menu(false); burger.focus(); } });
const gora = $('.gora');
const pasek = () => gora.classList.toggle('gora--tlo', scrollY > innerHeight * 0.6);

/* ---------- terminy, które już minęły ---------- */
const dzis = new Date().toLocaleDateString('sv');
$$('[data-d]').forEach((w) => { if (w.dataset.d < dzis) w.remove(); });
$$('.terminy[data-ile]').forEach((l) => [...l.children].slice(+l.dataset.ile).forEach((w) => w.remove()));

/* ---------- teatr na stronie głównej ---------- */
const teatr = $('#teatr');
if (teatr) {
  const s = spokojnie ? null : nowa($('.plotno', teatr));
  if (s) {
    html.classList.remove('bez-teatru');
    // odcinki w wysokościach ekranu: kurtyna rusza się tylko między aktami, przy czytaniu stoi
    const A = [{ od: 0.95, do: 1.65 }, { od: 2.65, do: 3.35 }, { od: 4.35, do: 5.2 }];
    const R = 0.6;
    const SC = ['koncert', 'gala', 'targi'];
    const akty = $$('.akt', teatr);
    let podglad = null;
    const ease = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
    teatr.style.height = `${(A[2].do + 1) * 100}svh`;
    const ustaw = () => {
      const t = Math.max(0, scrollY - teatr.offsetTop) / innerHeight;
      let akt = 0; let otw = 0; let scena = 'koncert';
      A.forEach((a, i) => {
        const pocz = a.od - R;
        const kon = i < 2 ? a.do + R * 0.7 : Infinity;
        if (t >= pocz && t < kon) {
          scena = SC[i];
          otw = Math.min(ease((t - pocz) / R), i < 2 ? 1 - ease((t - a.do) / (R * 0.7)) : 1);
          if (otw > 0.62) akt = i + 1;
        } else if (t >= kon) scena = SC[i + 1] ?? scena;
      });
      const start = t < 0.4;
      akty.forEach((e, i) => {
        const jest = i === 0 ? start : akt === i;
        e.classList.toggle('jest', jest);
        e.inert = !jest;
      });
      if (start && podglad) { scena = podglad; otw = Math.max(otw, 0.17); }
      s.pokaz(scena, otw, 1);
      barwa(scena);
      if (t > 0.05) SC.forEach((n) => s.wczytaj(n));
    };
    $$('.drzwi a').forEach((a) => {
      const wejdz = () => { podglad = a.dataset.scena; ustaw(); };
      const wyjdz = () => { podglad = null; ustaw(); };
      a.addEventListener('pointerenter', (z) => { if (z.pointerType !== 'touch') wejdz(); });
      a.addEventListener('pointerleave', wyjdz);
      a.addEventListener('focus', () => { if (a.matches(':focus-visible')) wejdz(); });
      a.addEventListener('blur', wyjdz);
      a.addEventListener('click', (z) => {
        z.preventDefault();
        podglad = null;
        const i = +a.dataset.idz;
        scrollTo({ top: teatr.offsetTop + (A[i - 1].od + 0.2) * innerHeight, behavior: 'smooth' });
        setTimeout(() => { const l = $('a', akty[i]); if (!akty[i].inert) l?.focus({ preventScroll: true }); }, 1300);
      });
    });
    addEventListener('scroll', ustaw, { passive: true });
    addEventListener('resize', ustaw);
    ustaw();
  }
}

/* ---------- górna scena podstron ---------- */
$$('.odslona').forEach((o) => {
  const n = o.dataset.scena;
  barwa(n);
  const s = spokojnie ? null : nowa($('.plotno', o));
  if (!s) return;
  o.classList.remove('bez');
  s.pokaz(n, 0);
  setTimeout(() => s.pokaz(n, 1), 650);
});

/* ---------- plakat obok listy ---------- */
$$('.najblizsze__uklad').forEach((u) => {
  const obrazy = $$('[data-afisz]', u);
  if (!obrazy.length) return;
  let teraz = null;
  const pokaz = (slug) => {
    if (slug === teraz) return;
    teraz = slug;
    obrazy.forEach((o) => { o.classList.toggle('byl', o.classList.contains('jest')); o.classList.toggle('jest', o.dataset.afisz === slug); });
  };
  const z = (e) => { const w = e.target.closest('.term'); if (w) pokaz(w.dataset.s); };
  u.addEventListener('pointerover', z);
  u.addEventListener('focusin', z);
  pokaz($('.term', u)?.dataset.s);
});

/* ---------- technika: obraz wskazanej usługi ---------- */
$$('.technika ul').forEach((u) => {
  const pozycje = $$('li', u);
  const z = (e) => {
    const li = e.target.closest('a')?.closest('li');
    if (!li || li.classList.contains('jest')) return;
    pozycje.forEach((p) => { p.classList.toggle('byl', p.classList.contains('jest')); p.classList.toggle('jest', p === li); });
  };
  u.addEventListener('pointerover', z);
  u.addEventListener('focusin', z);
});

/* ---------- mapa ---------- */
const mapa = $('.mapa');
if (mapa) {
  const dane = JSON.parse($('#dane').textContent).filter((e) => e.data >= dzis);
  const wynik = $('.trasa__wynik');
  const wybor = $('#miasto');
  const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; };
  const pokaz = (c) => {
    wybor.value = c;
    $$('.lampa', mapa).forEach((l) => { const t = l.dataset.miasto === c; l.classList.toggle('jest', t); l.setAttribute('aria-pressed', t); });
    const l = el('ul', 'skrot');
    const tu = dane.filter((e) => e.c === c);
    tu.forEach((e) => {
      const li = el('li'); const a = el('a'); const s = el('span');
      a.href = e.u; a.target = '_blank'; a.rel = 'noopener';
      s.append(el('strong', '', e.t), e.v);
      a.append(el('b', '', `${e.dz}.${String(new Date(e.data).getMonth() + 1).padStart(2, '0')}`), s);
      li.append(a); l.append(li);
    });
    wynik.replaceChildren(tu.length ? l : el('p', '', 'Terminy w tym mieście już się odbyły.'));
  };
  $$('.lampa', mapa).forEach((l) => {
    l.addEventListener('click', () => pokaz(l.dataset.miasto));
    l.addEventListener('keydown', (z) => { if (z.key === 'Enter' || z.key === ' ') { z.preventDefault(); pokaz(l.dataset.miasto); } });
  });
  wybor.addEventListener('change', () => pokaz(wybor.value));
  pokaz('Białystok');
  // lampy zapalają się po kolei od Białegostoku
  const b = $('.lampa[data-miasto="Białystok"]').getCTM();
  $$('.lampa', mapa).forEach((l) => { const m = l.getCTM(); l.style.setProperty('--po', `${Math.round(Math.hypot(m.e - b.e, m.f - b.f) * 2.2)}ms`); });
  new IntersectionObserver(([w], o) => { if (w.isIntersecting) { mapa.classList.add('swieci'); o.disconnect(); } }, { threshold: 0.3 }).observe(mapa);
}

/* ---------- reflektor nad zdjęciami ---------- */
$$('.reflektor').forEach((r) => {
  const pola = $$('figure', r);
  const ustaw = (x, y) => pola.forEach((p) => { const k = p.getBoundingClientRect(); p.style.setProperty('--x', `${x - k.left}px`); p.style.setProperty('--y', `${y - k.top}px`); });
  if (matchMedia('(hover: hover)').matches && !spokojnie) {
    r.classList.add('reflektor--zywy');
    let cel = null; let teraz = null; let kreci = false;
    const krok = () => {
      teraz = { x: teraz.x + (cel.x - teraz.x) * 0.14, y: teraz.y + (cel.y - teraz.y) * 0.14 };
      ustaw(teraz.x, teraz.y);
      kreci = Math.hypot(cel.x - teraz.x, cel.y - teraz.y) > 0.4;
      if (kreci) requestAnimationFrame(krok);
    };
    r.addEventListener('pointermove', (z) => { cel = { x: z.clientX, y: z.clientY }; teraz ??= { ...cel }; if (!kreci) { kreci = true; requestAnimationFrame(krok); } });
    const srodek = () => { if (cel && kreci) return; const k = pola.find((p) => p.offsetParent)?.getBoundingClientRect(); if (k && !cel) ustaw(k.left + k.width * 0.5, k.top + k.height * 0.42); };
    srodek();
    addEventListener('scroll', () => { if (!cel) srodek(); else if (!kreci) ustaw(teraz.x, teraz.y); }, { passive: true });
  }
});

/* ---------- filtry wydarzeń ---------- */
const filtry = $('.filtry');
if (filtry) {
  const q = new URLSearchParams(location.search);
  ['s', 'm', 'mies'].forEach((n) => { if (q.get(n)) filtry.elements[n].value = q.get(n); });
  const licz = () => {
    const [s, m, k] = ['s', 'm', 'mies'].map((n) => filtry.elements[n].value);
    let ile = 0;
    $$('.mies').forEach((g) => {
      let tu = 0;
      $$('.term', g).forEach((w) => { const ok = (!s || w.dataset.s === s) && (!m || w.dataset.m === m) && (!k || w.dataset.mies === k); w.hidden = !ok; tu += ok; });
      g.hidden = !tu; ile += tu;
    });
    $('.pusto').hidden = ile > 0;
    const o = ile % 10 > 1 && ile % 10 < 5 && (ile % 100 < 12 || ile % 100 > 14) ? 'terminy' : 'terminów';
    $('.filtry__ile').textContent = `${ile} ${ile === 1 ? 'termin' : o}`;
  };
  filtry.addEventListener('change', licz);
  filtry.addEventListener('reset', () => setTimeout(licz));
  licz();
  if (q.size) filtry.scrollIntoView();
}

/* ---------- wybór rodzaju artysty ---------- */
$$('.wybor button').forEach((b) => b.addEventListener('click', () => {
  $$('.wybor button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('.siatka .art').forEach((a) => { a.hidden = Boolean(b.dataset.k) && a.dataset.k !== b.dataset.k; });
}));

/* ---------- kontakt: kurtyna bierze światło z wybranego tematu ---------- */
const form = $('.form');
const SWIATLO = { artysta: 'gala', targi: 'targi', bilety: 'koncert' };
const dolna = nowa($('[data-kurtyna]'));
const tryb = () => {
  const t = form.elements.tryb.value;
  $$('[data-dla]', form).forEach((p) => { p.hidden = p.dataset.dla !== t; });
  if (dolna) { dolna.cel.swiatlo = ODSLONY[SWIATLO[t]].swiatlo; dolna.cel.cien = 0; dolna.start(); }
};
$$('input[name=tryb]', form).forEach((r) => r.addEventListener('change', tryb));
tryb();
const kogo = (n) => { form.elements.tryb.value = 'artysta'; form.elements.kto.value = n; tryb(); };
const kto = new URLSearchParams(location.search).get('kto');
if (kto) kogo(kto);
if (document.body.dataset.strona === 'artysci') $$('[data-kto]').forEach((a) => a.addEventListener('click', (z) => { z.preventDefault(); kogo(a.dataset.kto); $('#kontakt').scrollIntoView({ behavior: spokojnie ? 'auto' : 'smooth' }); form.elements.data.focus({ preventScroll: true }); }));
form.addEventListener('submit', (z) => {
  z.preventDefault();
  const zle = [...form.elements].find((e) => e.willValidate && e.offsetParent && !e.checkValidity());
  $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
  const stan = $('.form__stan');
  if (zle) { zle.setAttribute('aria-invalid', 'true'); zle.focus(); stan.textContent = { zgoda: 'Zaznacz zgodę na kontakt.', email: 'Wpisz poprawny adres e-mail.', tel: 'Wpisz numer telefonu.' }[zle.name] ?? 'Wpisz imię i nazwisko lub nazwę firmy.'; return; }
  stan.textContent = 'To makieta. Na gotowej stronie wiadomość trafi do Impresariatu.';
});

addEventListener('scroll', pasek, { passive: true });
pasek();
