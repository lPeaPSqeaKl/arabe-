/* ====================================================================
 * 06x - Lire en Warsh (la lecture du Maroc et de l'Afrique du Nord)
 * Texte officiel du Complexe du Roi Fahd (KFGQPC Warsh v10), police KFGQPC Warsh.
 * Lecture seule : l'analyse mot à mot, la traduction et la récitation suivent Ḥafṣ,
 * car les mots et les numéros de versets ne sont pas toujours les mêmes.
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
const WARSH_BASMALA = 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ';

function renderWarsh(ctx, root, state, back) {
  clear(root);
  const data = ctx.data;
  const top = h(root, 'div', 'aa-toolbar aa-warsh-bar');
  btn(top, '← Texte analysé (Ḥafṣ)', back, 'aa-btn-quiet');
  const f1 = field(top, 'Sourate');
  selectEl(f1, surahSequence('mushaf').map(n => [n, n + '. ' + data.surahInfo(n)[1] + ' — ' + data.surahInfo(n)[2]]), state.surah, v => { state.surah = +v; renderWarsh(ctx, root, state, back); });
  const q = h(top, 'div', 'aa-actions aa-quick');
  btn(q, 'A−', () => { setArSize(ctx, root, -2); paint(); }, 'aa-btn-quiet aa-asize').title = 'Texte plus petit';
  btn(q, 'A+', () => { setArSize(ctx, root, +2); paint(); }, 'aa-btn-quiet aa-asize').title = 'Texte plus grand';

  const help = details(root, 'ⓘ Qu\'est-ce que la lecture Warsh ?', !ctx.settings.warshSeen, 'aa-help-box');
  mdText(help, 'p', null, 'Le Coran est récité selon plusieurs **lectures** (riwāyāt), toutes transmises depuis le Prophète ﷺ. L\'Atelier suit partout **Ḥafṣ** (la plus répandue). **Warsh** (رِوَايَة وَرْش عَنْ نَافِع) est la lecture du **Maroc**, de l\'Algérie et de l\'Afrique de l\'Ouest.');
  mdText(help, 'p', null, 'Ce qui change, en bref : quelques mots se lisent autrement (مَلِكِ au lieu de مَالِكِ dans la Fātiḥa), la hamza est souvent adoucie, certaines voyelles longues durent plus longtemps, et les versets ne sont pas toujours découpés pareil (la Fātiḥa a 7 versets sans compter la basmala : la basmala n\'y est pas numérotée). Le petit signe sous ou sur l\'alif de liaison (اِ۬ ، اَ۬) indique la voyelle à prononcer quand on commence par ce mot.');
  mdText(help, 'p', 'aa-muted aa-small', 'Ici, le texte est montré **tel quel**, pour le lire. L\'analyse des mots, la traduction et le son restent en Ḥafṣ (onglet Coran). Texte et police : Complexe du Roi Fahd pour l\'impression du Noble Coran (qurancomplex.gov.sa), sans modification.');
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
      const s = h(p, 'span', 'aa-warsh-verse', t + '\u00a0');
      h(s, 'span', 'aa-warsh-num', warshMark(i + 1)).title = 'verset ' + (i + 1);
      p.appendChild(document.createTextNode(' '));
    });
    const old = root.querySelector('.aa-warsh-foot'); if (old) old.remove();
    const foot = h(root, 'div', 'aa-warsh-foot aa-muted aa-small');
    foot.textContent = W.v.length + ' versets en Warsh' + (W.v.length !== info[5] ? ' (' + info[5] + ' en Ḥafṣ : les versets ne sont pas découpés pareil)' : '') + '.';
    const nav = h(foot, 'div', 'aa-pager');
    const go = d => { state.surah += d; renderWarsh(ctx, root, state, back); try { root.closest('.aa-root').scrollTop = 0; } catch (e) { /* */ } };
    if (state.surah > 1) btn(nav, '← ' + data.surahInfo(state.surah - 1)[1], () => go(-1), 'aa-btn-quiet');
    if (state.surah < 114) btn(nav, data.surahInfo(state.surah + 1)[1] + ' →', () => go(1), 'aa-btn-quiet');
  }
  Promise.all([ensureFont('warsh'), loadWarsh(ctx, state.surah)]).then(([, w]) => { W = w; paint(); })
    .catch(e => { msg.textContent = 'Le texte Warsh n\'a pas pu être chargé (il faut internet la première fois, ensuite il reste sur l\'appareil) : ' + e.message; });
}
