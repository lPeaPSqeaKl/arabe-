/* ====================================================================
 * 04h - Corrections du cas (sans toucher aux données d'origine)
 * Le Quranic Arabic Corpus marque parfois « génitif » un nom placé juste
 * après un verbe, sans préposition : c'est impossible en arabe (il faut une
 * préposition ou un nom devant pour avoir le génitif). On corrige à la lecture :
 *  - pluriel féminin en ـَاتِ (kasra) → accusatif (complément) ;
 *  - fin en fatḥa (جَهَنَّمَ، سُلَيْمَٰنَ) → accusatif ;
 *  - fin en alif (ٱلْهُدَىٰ، مَثْوَىٰ), où la voyelle ne se voit pas : nominatif
 *    si le verbe n'a pas encore de sujet (ou après un signe de pause), sinon accusatif.
 * Exemple : 11:11 وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ, marqué génitif, est à l'accusatif.
 * ==================================================================== */
const CASEFIX_MARKS = /[ۖ-ۭ]/g;
function caseFixEnding(t) {
  const s = (t || '').replace(CASEFIX_MARKS, '');
  if (/تِ$|تٍ$/.test(s)) return 'fp';
  if (/[َ]$|ً$|ًا$/.test(s)) return 'fatha';
  if (/ِى$/.test(s)) return 'yaa';
  if (/[ىا]ٰ?ٓ?$/.test(s)) return 'alif';
  return '';
}
function caseFixVerbHasSubject(word) {
  const x = irabWordInfo(word); const f = x.f;
  if (f.pos !== 'V') return false;
  if (f.aspect === 'IMPV' || /^[12]/.test(f.person || '')) return true;
  return x.pron.some((p, k) => k === 0 && p.g.person === f.person && isSubjectSuffix(f, f.person));
}
function applyCaseFix(n, d) {
  if (!d || !d.v || d._casefix) return d;
  d.v.forEach((V, vi) => {
    const ws = V[2]; if (!ws) return;
    const marks = (typeof PAUSES !== 'undefined' && PAUSES[n + ':' + (vi + 1)]) || [];
    const pause = new Set(marks.filter(m => 'ۖۗۚۘ'.includes(m[1])).map(m => m[0]));
    // « رَبِّ » = « ô mon Seigneur » (ي sous-entendu) : appel suivi d'un complément → accusatif
    ws.forEach(w => {
      const st = w.find(s => s[1] === 'N' && !/PREF|SUFF/.test(s[2]) && /^رَبّ/.test(s[0]));
      if (st && !w.some(s => /DET/.test(s[2])) && w.some(s => s[0] === '' && /\|1S/.test(s[2])) && st[2].split('|').includes('NOM')) st[2] = st[2].replace('NOM', 'ACC') + '|CASFIX';
    });
    for (let i = 1; i < ws.length; i++) {
      const w = ws[i];
      if (w.some(s => s[1] === 'P' && /^(P|CONJ)\|/.test(s[2]))) continue;
      const st = w.find(s => s[1] === 'N' && !/PREF/.test(s[2]));
      if (!st || !st[2].split('|').includes('GEN')) continue;
      const prev = ws[i - 1];
      if (!prev.some(s => s[1] === 'V')) continue;
      const end = caseFixEnding(st[0]);
      let cas = '';
      if (end === 'fp' && /FP/.test(st[2])) cas = 'ACC';
      else if (end === 'fatha') cas = 'ACC';
      else if (end === 'yaa' && /(^|\|)(MP|FP|MD|FD|D)(\||$)/.test(st[2])) cas = 'ACC';
      else if (end === 'alif') {
        // le sujet est-il déjà là ? (dans le verbe, ou un nom au nominatif plus tôt dans la même phrase)
        let from = 0; pause.forEach(p => { if (p <= i - 1 && p > from) from = p; });
        const nomBefore = ws.slice(from, i - 1).some(w2 => w2.some(x => x[1] === 'N' && !/PREF|SUFF/.test(x[2]) && x[2].split('|').includes('NOM')));
        cas = pause.has(i) || !(caseFixVerbHasSubject(prev) || nomBefore) ? 'NOM' : 'ACC';
      }
      if (cas) st[2] = st[2].split('|').map(x => x === 'GEN' ? cas : x).join('|') + '|CASFIX';
    }
  });
  d._casefix = true;
  return d;
}
