/* ====================================================================
 * 06x - Lire en Warsh (la lecture du Maroc et de l'Afrique du Nord)
 * Texte officiel du Complexe du Roi Fahd (KFGQPC Warsh v10), police KFGQPC Warsh.
 * L'analyse mot à mot et la traduction suivent Ḥafṣ (les mots et les numéros de versets ne sont
 * pas toujours les mêmes). 2.44 : récitation Warsh verset par verset (everyayah.com, écoutée en ligne,
 * numérotation Warsh) et « garder tout le Warsh sur cet appareil ».
 * Données : data/warsh/NNN.json, téléchargées une fois par sourate si elles manquent.
 * ==================================================================== */
const WARSH_CACHE = new Map();
async function loadWarsh(ctx, n) {
  if (WARSH_CACHE.has(n)) return WARSH_CACHE.get(n);
  const p = (async () => {
    if (!FONT_ENV) throw new Error('dossier du plugin inconnu');
    const ad = FONT_ENV.app.vault.adapter; const dir = FONT_ENV.dir + '/data/warsh'; const f = dir + '/' + String(n).padStart(3, '0') + '.json';
    let txt = null;
    try { txt = await ad.read(f); } catch (e) { /* absent : on le télécharge */ }
    if (!txt) {
      const r = await requestUrl({ url: DATA_URL + 'warsh/' + String(n).padStart(3, '0') + '.json' });
      txt = r.text;
      try { if (!(await ad.exists(dir))) await ad.mkdir(dir); await ad.write(f, txt); } catch (e) { /* pas de copie locale */ }
    }
    return JSON.parse(txt);
  })();
  p.catch(() => WARSH_CACHE.delete(n));
  WARSH_CACHE.set(n, p);
  return p;
}
/* la police KFGQPC dessine le numéro du verset dans son ornement : caractère U+FC00 + (n − 1) */
function warshMark(n) { return String.fromCharCode(0xFC00 + n - 1); }
/* vérifié le 2026-12-27 : ʿAbd al-Bāsiṭ est découpé selon les versets Warsh (2 = 285 versets) ;
 * al-Dawsarī et al-Jazāʾirī sont découpés selon les versets Ḥafṣ (2 = 286) : pour eux on joue
 * toute la sourate, sans suivre le verset à l'écran. */
const WARSH_RECITERS = [
  ['warsh/warsh_Abdul_Basit_128kbps', 'ʿAbd al-Bāsiṭ ʿAbd aṣ-Ṣamad', false],
  ['warsh/warsh_ibrahim_aldosary_128kbps', 'Ibrāhīm al-Dawsarī (sourate entière)', true],
  ['warsh/warsh_yassin_al_jazaery_64kbps', 'Yāsīn al-Jazāʾirī (sourate entière)', true],
];
function warshRecHafs(rec) { const R = WARSH_RECITERS.find(x => x[0] === rec); return !!(R && R[2]); }
const WARSH_PLAY = { el: null, seq: 0 };
function warshStop() { WARSH_PLAY.seq++; if (WARSH_PLAY.el) { try { WARSH_PLAY.el.pause(); } catch (e) { /* */ } } WARSH_PLAY.el = null; document.querySelectorAll('.aa-warsh-on').forEach(x => x.classList.remove('aa-warsh-on')); }
function warshUrl(rec, s, v) { return 'https://everyayah.com/data/' + rec + '/' + String(s).padStart(3, '0') + String(v).padStart(3, '0') + '.mp3'; }
/* joue les versets from..last ; onVerse(v) à chaque verset, onEnd(err) à la fin */
function warshPlay(rec, s, from, last, onVerse, onEnd) {
  warshStop(); try { stopAudio(); } catch (e) { /* */ }
  const my = ++WARSH_PLAY.seq;
  const next = v => {
    if (my !== WARSH_PLAY.seq) return;
    if (v > last) { WARSH_PLAY.el = null; onEnd && onEnd(); return; }
    onVerse && onVerse(v);
    const a = new Audio(warshUrl(rec, s, v)); WARSH_PLAY.el = a; a.playbackRate = AUDIO.rate || 1;
    a.addEventListener('ended', () => next(v + 1));
    a.addEventListener('error', () => { if (my === WARSH_PLAY.seq) { WARSH_PLAY.el = null; onEnd && onEnd('Pas de son pour ce verset (il faut internet).'); } });
    a.play().catch(() => { if (my === WARSH_PLAY.seq) { WARSH_PLAY.el = null; onEnd && onEnd('Le son n\'a pas pu démarrer.'); } });
  };
  next(from);
}
async function warshKeepAll(ctx, onStep) {
  for (let n = 1; n <= 114; n++) { await loadWarsh(ctx, n); onStep && onStep(n); }
}
const WARSH_BASMALA = 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ';

function renderWarsh(ctx, root, state, back) {
  clear(root);
  const data = ctx.data;
  const top = h(root, 'div', 'aa-toolbar aa-warsh-bar');
  btn(top, '← Texte analysé (Ḥafṣ)', () => { warshStop(); back(); }, 'aa-btn-quiet');
  const f1 = field(top, 'Sourate');
  selectEl(f1, surahSequence('mushaf').map(n => [n, n + '. ' + data.surahInfo(n)[1] + ' — ' + data.surahInfo(n)[2]]), state.surah, v => { warshStop(); state.surah = +v; renderWarsh(ctx, root, state, back); });
  const q = h(top, 'div', 'aa-actions aa-quick');
  btn(q, 'A−', () => { setArSize(ctx, root, -2); paint(); }, 'aa-btn-quiet aa-asize').title = 'Texte plus petit';
  btn(q, 'A+', () => { setArSize(ctx, root, +2); paint(); }, 'aa-btn-quiet aa-asize').title = 'Texte plus grand';

  /* écouter en Warsh */
  const pl = h(root, 'div', 'aa-actions aa-warsh-play');
  const recSel = h(pl, 'select', 'dropdown');
  WARSH_RECITERS.forEach(([k, l]) => { const o = h(recSel, 'option', null, l); o.value = k; });
  recSel.value = WARSH_RECITERS.some(x => x[0] === ctx.settings.warshRec) ? ctx.settings.warshRec : WARSH_RECITERS[0][0];
  recSel.addEventListener('change', () => { ctx.settings.warshRec = recSel.value; ctx.save(); warshStop(); playBtn.textContent = '▶ Écouter la sourate'; });
  const playBtn = btn(pl, '▶ Écouter la sourate', () => { if (WARSH_PLAY.el) { warshStop(); playBtn.textContent = '▶ Écouter la sourate'; return; } playFrom(1); }, 'aa-btn-quiet');
  const playMsg = h(pl, 'span', 'aa-muted aa-small');
  function playFrom(v) {
    if (!W) return;
    const hafsNum = warshRecHafs(recSel.value);
    playMsg.textContent = hafsNum && v > 1 ? 'Ce récitateur se joue depuis le début de la sourate.' : ''; playBtn.textContent = '⏹ Arrêter';
    warshPlay(recSel.value, state.surah, hafsNum ? 1 : v, hafsNum ? data.surahInfo(state.surah)[5] : W.v.length, n => {
      if (hafsNum) return;
      body.querySelectorAll('.aa-warsh-on').forEach(x => x.classList.remove('aa-warsh-on'));
      const el = body.querySelector('[data-wv="' + n + '"]'); if (el) { el.classList.add('aa-warsh-on'); try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* */ } }
    }, err => { playBtn.textContent = '▶ Écouter la sourate'; body.querySelectorAll('.aa-warsh-on').forEach(x => x.classList.remove('aa-warsh-on')); if (err) playMsg.textContent = err; });
  }
  h(root, 'div', 'aa-muted aa-small aa-warsh-tip', 'Touche un verset pour l\'écouter à partir de là. Le son Warsh vient d\'everyayah.com (il faut internet).');

  const help = details(root, 'ⓘ Qu\'est-ce que la lecture Warsh ?', !ctx.settings.warshSeen, 'aa-help-box');
  mdText(help, 'p', null, 'Le Coran est récité selon plusieurs **lectures** (riwāyāt), toutes transmises depuis le Prophète ﷺ. L\'Atelier suit partout **Ḥafṣ** (la plus répandue). **Warsh** (رِوَايَة وَرْش عَنْ نَافِع) est la lecture du **Maroc**, de l\'Algérie et de l\'Afrique de l\'Ouest.');
  mdText(help, 'p', null, 'Ce qui change, en bref : quelques mots se lisent autrement (مَلِكِ au lieu de مَالِكِ dans la Fātiḥa), la hamza est souvent adoucie, certaines voyelles longues durent plus longtemps, et les versets ne sont pas toujours découpés pareil (la Fātiḥa a 7 versets sans compter la basmala : la basmala n\'y est pas numérotée). Le petit signe sous ou sur l\'alif de liaison (اِ۬ ، اَ۬) indique la voyelle à prononcer quand on commence par ce mot.');
  mdText(help, 'p', 'aa-muted aa-small', 'Ici, le texte est montré **tel quel**, pour le lire. L\'analyse des mots, la traduction restent en Ḥafṣ (onglet Coran). Texte et police : Complexe du Roi Fahd pour l\'impression du Noble Coran (qurancomplex.gov.sa), sans modification.');
  help.addEventListener('toggle', () => { if (!help.open && !ctx.settings.warshSeen) { ctx.settings.warshSeen = true; ctx.save(); } });

  const info = data.surahInfo(state.surah);
  const head = h(root, 'div', 'aa-warsh-head');
  h(head, 'div', 'aa-warsh-title', 'Sourate ' + state.surah + ' · ' + info[1] + ' — ' + info[2]);
  const body = h(root, 'div', 'aa-warsh');
  body.setAttribute('dir', 'rtl'); body.setAttribute('lang', 'ar');
  const msg = h(body, 'p', 'aa-muted', 'Chargement…'); msg.setAttribute('dir', 'ltr');
  let W = null;
  function paint() {
    if (!W) return;
    clear(body);
    body.style.fontSize = Math.round((ctx.settings.arSize || 30) * 1.1) + 'px';
    if (state.surah !== 1 && state.surah !== 9) h(body, 'div', 'aa-warsh-basmala', WARSH_BASMALA);
    const p = h(body, 'p', 'aa-warsh-text');
    W.v.forEach((t, i) => {
      const s = h(p, 'span', 'aa-warsh-verse', t + '\u00a0'); s.dataset.wv = String(i + 1);
      s.addEventListener('click', () => playFrom(i + 1));
      h(s, 'span', 'aa-warsh-num', warshMark(i + 1)).title = 'verset ' + (i + 1);
      p.appendChild(document.createTextNode(' '));
    });
    const old = root.querySelector('.aa-warsh-foot'); if (old) old.remove();
    const foot = h(root, 'div', 'aa-warsh-foot aa-muted aa-small');
    foot.textContent = W.v.length + ' versets en Warsh' + (W.v.length !== info[5] ? ' (' + info[5] + ' en Ḥafṣ : les versets ne sont pas découpés pareil)' : '') + '.';
    { const k = h(foot, 'div', 'aa-warsh-keep'); const b = btn(k, '⬇ Garder tout le texte Warsh sur cet appareil', () => {
        b.disabled = true; warshKeepAll(ctx, n => { b.textContent = 'Téléchargement… ' + n + ' / 114'; }).then(() => { b.textContent = '✓ Les 114 sourates sont sur cet appareil'; ctx.settings.warshAll = true; ctx.save(); }).catch(e => { b.disabled = false; b.textContent = 'Échec (' + e.message + ') : réessayer'; });
      }, 'aa-btn-quiet'); if (ctx.settings.warshAll) { b.textContent = '✓ Le texte Warsh est sur cet appareil'; b.disabled = true; } }
    const nav = h(foot, 'div', 'aa-pager');
    const go = d => { warshStop(); state.surah += d; renderWarsh(ctx, root, state, back); try { root.closest('.aa-root').scrollTop = 0; } catch (e) { /* */ } };
    if (state.surah > 1) btn(nav, '← ' + data.surahInfo(state.surah - 1)[1], () => go(-1), 'aa-btn-quiet');
    if (state.surah < 114) btn(nav, data.surahInfo(state.surah + 1)[1] + ' →', () => go(1), 'aa-btn-quiet');
  }
  Promise.all([ensureFont('warsh'), loadWarsh(ctx, state.surah)]).then(([, w]) => { W = w; paint(); })
    .catch(e => { msg.textContent = 'Le texte Warsh n\'a pas pu être chargé (il faut internet la première fois, ensuite il reste sur l\'appareil) : ' + e.message; });
}
