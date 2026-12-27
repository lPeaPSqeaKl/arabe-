/* Prépare la lecture Warsh (texte officiel du Complexe du Roi Fahd, KFGQPC Warsh v10)
 * Usage : node tools/build-warsh.js <dossier warsh de quran-data-kfgqpc>
 *   (contient data/warshData_v10.json et font/warsh.10.woff2)
 * Sortie : data/warsh/001.json … 114.json  { n, v: [texte du verset sans son numéro] }
 *          data/fonts/warsh.css (la police KFGQPC Warsh, chargée seulement quand on lit en Warsh)
 * Le texte n'est pas modifié : seul le numéro final du verset est retiré (le plugin dessine le sien). */
const fs = require('fs'), path = require('path');
const src = process.argv[2]; if (!src) { console.error('dossier source manquant'); process.exit(1); }
const root = path.join(__dirname, '..');
const rows = JSON.parse(fs.readFileSync(path.join(src, 'data', 'warshData_v10.json'), 'utf8').replace(/^\uFEFF/, ''));
const by = new Map();
rows.forEach(r => { if (!by.has(r.sura_no)) by.set(r.sura_no, []); by.get(r.sura_no)[r.aya_no - 1] = r.aya_text.replace(/[\s\u00a0]*[٠-٩]+\s*$/, '').trim(); });
const out = path.join(root, 'data', 'warsh'); if (!fs.existsSync(out)) fs.mkdirSync(out);
let n = 0;
for (let s = 1; s <= 114; s++) { const v = by.get(s); if (!v || v.some(x => !x)) throw new Error('sourate incomplète ' + s); fs.writeFileSync(path.join(out, String(s).padStart(3, '0') + '.json'), JSON.stringify({ n: s, v })); n += v.length; }
const woff = fs.readFileSync(path.join(src, 'font', 'warsh.10.woff2')).toString('base64');
fs.writeFileSync(path.join(root, 'data', 'fonts', 'warsh.css'), "/* KFGQPC Uthmanic Warsh v10, © King Fahd Glorious Qur'an Printing Complex (qurancomplex.gov.sa), non modifiée */\n@font-face { font-family: 'KFGQPC Warsh'; src: url(data:font/woff2;base64," + woff + ") format('woff2'); font-display: swap; }\n");
console.log('Warsh :', n, 'versets');
