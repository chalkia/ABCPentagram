(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AbcModel = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Μεταφράσεις μηνυμάτων (i18n.js). Χωρίς αυτό, μένουν τα ελληνικά
  const root = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : {});
  function T(text, params) {
    if (root.AbcI18n) return root.AbcI18n.t(text, params);
    return String(text).replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? params[k] : m));
  }

  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_SEMIS = [0, 2, 4, 5, 7, 9, 11];

  const KEY_SIG_ACC = {
    '': {}, 'none': {}, 'C': {}, 'Am': {},
    'G': { F: 1 }, 'Em': { F: 1 },
    'D': { F: 1, C: 1 }, 'Bm': { F: 1, C: 1 },
    'A': { F: 1, C: 1, G: 1 }, 'F#m': { F: 1, C: 1, G: 1 },
    'E': { F: 1, C: 1, G: 1, D: 1 }, 'C#m': { F: 1, C: 1, G: 1, D: 1 },
    'F': { B: -1 }, 'Dm': { B: -1 },
    'Bb': { B: -1, E: -1 }, 'Gm': { B: -1, E: -1 },
    'Eb': { B: -1, E: -1, A: -1 }, 'Cm': { B: -1, E: -1, A: -1 },
    'Ab': { B: -1, E: -1, A: -1, D: -1 }, 'Fm': { B: -1, E: -1, A: -1, D: -1 }
  };

  const FLAT_KEYS = new Set(['Dm', 'Gm', 'Cm', 'Fm', 'F', 'Bb', 'Eb', 'Ab']);

  const METERS = {
    '2/4': { abc: '2/4', whole: 0.5 },
    '3/4': { abc: '3/4', whole: 0.75 },
    'tsamikos': { abc: '3/4', whole: 0.75 },
    '4/4': { abc: '4/4', whole: 1.0 },
    '7/8': { abc: '7/8', whole: 0.875 },
    '9/8-45': { abc: '9/8', whole: 1.125 },
    '9/8-2223': { abc: '9/8', whole: 1.125 },
    'none': { abc: 'none', whole: Infinity }
  };

  function getMeterWhole(meterStr) {
    if (!meterStr || meterStr === 'none' || meterStr === 'free') return Infinity;
    if (METERS[meterStr]) return METERS[meterStr].whole;
    if (meterStr === 'C' || meterStr === 'C|') return 1.0;
    // Και σύνθετα: 3+2+2/8 ή (3+2+2)/8 = 7/8
    const m = /^\(?\s*(\d+(?:\s*\+\s*\d+)*)\s*\)?\s*\/\s*(\d+)$/.exec(String(meterStr).trim());
    if (m) {
      const n = sumBeats(m[1]);
      const d = parseInt(m[2], 10);
      if (n > 0 && d > 0) return n / d;
    }
    return 1.0;
  }

  // «3+2+2» → 7
  function sumBeats(num) {
    return String(num).split('+').reduce((a, x) => a + (parseInt(x, 10) || 0), 0);
  }

  // Μέτρο που ορίζει ο χρήστης: χτύποι («11» ή «3+2+2») και αξία (8). Δέχεται και «11/8» στους χτύπους.
  // → { ok, abc, beats, den } ή { ok: false, error }
  function parseCustomMeter(beatsText, denText) {
    let t = String(beatsText || '').replace(/[()\s]/g, '');
    let den = parseInt(denText, 10);
    const slash = /^([^/]+)\/(\d+)$/.exec(t);
    if (slash) { t = slash[1]; den = parseInt(slash[2], 10); }
    if (!t) return { ok: false, error: T('Γράψε πόσους χτύπους έχει το μέτρο.') };
    if (!/^\d{1,2}(\+\d{1,2})*$/.test(t)) return { ok: false, error: T('Γράψε αριθμό, π.χ. 11, ή ομάδες, π.χ. 3+2+2.') };
    const parts = t.split('+').map(x => parseInt(x, 10));
    const beats = sumBeats(t);
    if (parts.some(x => x < 1) || beats > 32 || parts.length > 8) return { ok: false, error: T('Οι χτύποι είναι από 1 ως 32, σε 8 ομάδες το πολύ.') };
    if (![1, 2, 4, 8, 16, 32].includes(den)) return { ok: false, error: T('Η αξία είναι 1, 2, 4, 8, 16 ή 32.') };
    return { ok: true, abc: `${parts.join('+')}/${den}`, beats, den };
  }

  function keyAccFromAstKey(stKey, rawKeyStr) {
    if (stKey && Array.isArray(stKey.accidentals)) {
      const map = {};
      stKey.accidentals.forEach(a => {
        if (!a || !a.note) return;
        const letter = a.note.toUpperCase();
        if (a.acc === 'sharp') map[letter] = 1;
        else if (a.acc === 'flat') map[letter] = -1;
        else if (a.acc === 'dblsharp') map[letter] = 2;
        else if (a.acc === 'dblflat') map[letter] = -2;
        else if (a.acc === 'natural') map[letter] = 0;
      });
      return map;
    }
    if (rawKeyStr && KEY_SIG_ACC[rawKeyStr]) return { ...KEY_SIG_ACC[rawKeyStr] };
    return {};
  }

  function getKeyAccMap(keyStr, customKeyAcc) {
    if (KEY_SIG_ACC[keyStr]) return { ...KEY_SIG_ACC[keyStr] };
    if (customKeyAcc) return { ...customKeyAcc };
    return {};
  }

  function diatonicToMidi(diatonic, keyStr, explicitAcc, customKeyAcc) {
    const oct = Math.floor(diatonic / 7);
    const li = ((diatonic % 7) + 7) % 7;
    const letter = LETTERS[li];
    const map = getKeyAccMap(keyStr, customKeyAcc);
    let accOffset = map[letter] || 0;
    if (explicitAcc === '#') accOffset = 1;
    else if (explicitAcc === 'b') accOffset = -1;
    else if (explicitAcc === 'n') accOffset = 0;
    return (oct + 1) * 12 + LETTER_SEMIS[li] + accOffset;
  }

  function midiToClosestDiatonic(midi, keyStr, customKeyAcc) {
    const oct = Math.floor(midi / 12) - 1;
    const pc = ((midi % 12) + 12) % 12;
    const map = getKeyAccMap(keyStr, customKeyAcc);
    let bestLi = 0, bestDiff = 99;
    for (let i = 0; i < 7; i++) {
      const targetPc = (LETTER_SEMIS[i] + (map[LETTERS[i]] || 0) + 12) % 12;
      if (targetPc === pc) return oct * 7 + i;
      const diff = Math.abs(LETTER_SEMIS[i] - pc);
      if (diff < bestDiff) { bestDiff = diff; bestLi = i; }
    }
    return oct * 7 + bestLi;
  }

  function abcNameToDiatonic(name) {
    if (!name) return 28;
    const clean = name.replace(/^[\^_=]+/, '');
    const letter = clean[0];
    const li = LETTERS.indexOf(letter.toUpperCase());
    if (li < 0) return 28;
    let oct = (letter === letter.toUpperCase()) ? 4 : 5;
    for (let i = 1; i < clean.length; i++) {
      if (clean[i] === ',') oct--;
      else if (clean[i] === "'") oct++;
    }
    return oct * 7 + li;
  }

  function diatonicToAbcBase(diatonic) {
    const oct = Math.floor(diatonic / 7);
    const li = ((diatonic % 7) + 7) % 7;
    const letter = LETTERS[li];
    if (oct <= 4) return letter.toUpperCase() + ','.repeat(Math.max(0, 4 - oct));
    return letter.toLowerCase() + "'".repeat(Math.max(0, oct - 5));
  }

  function accDiffToPrefix(diff) {
    if (diff === 1) return '^';
    if (diff === 2) return '^^';
    if (diff === -1) return '_';
    if (diff === -2) return '__';
    if (diff === 0) return '=';
    return '';
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const t = b; b = a % b; a = t; }
    return a || 1;
  }

  // A4.5: Exact rational duration formatter — NEVER emits decimals; returns null if unrepresentable
  function wholeToAbcLen(durWhole, unitWhole) {
    const uTicks = Math.round((unitWhole || 0.125) * 192);
    const dTicks = Math.round(durWhole * 192);
    if (dTicks <= 0 || uTicks <= 0) return null;
    if (Math.abs(durWhole * 192 - dTicks) > 0.05) return null;
    const g = gcd(dTicks, uTicks);
    const num = dTicks / g;
    const den = uTicks / g;
    if (den === 1) return num === 1 ? '' : String(num);
    if (den === 2 || den === 4 || den === 8 || den === 16) {
      return `${num === 1 ? '' : num}/${den === 2 ? '' : den}`;
    }
    return null;
  }

  function splitValidWholeDurs(durWhole, unitWhole) {
    const u = unitWhole || 0.125;
    const ticks = Math.max(6, Math.round(durWhole * 192));
    // Includes double-dotted valid single-note durations
    const valid = [192, 168, 144, 126, 96, 84, 72, 63, 48, 42, 36, 24, 21, 18, 12, 6];
    const out = [];
    let rem = ticks;
    let guard = 0;
    while (rem >= 6 && guard < 16) {
      guard++;
      let picked = null;
      for (const v of valid) {
        if (v <= rem && wholeToAbcLen(v / 192, u) !== null) { picked = v; break; }
      }
      if (!picked) break;
      out.push(picked / 192);
      rem -= picked;
    }
    if (rem > 0) return null;
    return out;
  }

  function splitTunes(abcText) {
    const norm = String(abcText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = norm.split('\n');
    const tunes = [];
    let current = [];
    let globalHeader = [];
    let fileTabLine = ''; // ταμπλατούρα πριν από το πρώτο X: ισχύει για όλα τα κομμάτια του αρχείου

    for (const line of lines) {
      if (/^\s*X\s*:/i.test(line)) {
        if (current.length > 0) { tunes.push(current.join('\n')); current = []; if (fileTabLine) current.push(fileTabLine); }
        else fileTabLine = globalHeader.find(l => Tab && Tab.read(l)) || '';
        if (globalHeader.length > 0) { current.push(...globalHeader); globalHeader = []; }
        current.push(line);
      } else if (current.length === 0) {
        if (line.trim() && !line.trim().startsWith('%')) globalHeader.push(line);
        else if (line.trim().startsWith('%%')) globalHeader.push(line);
      } else {
        current.push(line);
      }
    }
    if (current.length > 0) tunes.push(current.join('\n'));
    if (tunes.length === 0 && norm.trim()) tunes.push(norm);

    return tunes.map((raw, i) => {
      const xm = /^\s*X\s*:\s*([^\n]+)/im.exec(raw);
      const tm = /^\s*T\s*:\s*([^\n]+)/im.exec(raw);
      return {
        index: i,
        x: xm ? xm[1].trim() : String(i + 1),
        title: tm ? tm[1].trim() : T('Κομμάτι {n}', { n: i + 1 }),
        raw
      };
    });
  }

  // Ταμπλατούρα: abc-tab.js. Χωρίς αυτό ο editor δουλεύει, χωρίς ταμπλατούρα
  const Tab = root.AbcTab || (typeof module === 'object' && module.exports && typeof require === 'function' ? require('./abc-tab.js') : null);

  // Λάθος στη γραμμή ή στο κούρδισμα, με λόγια
  function tabErrorText(e) {
    switch (e.error) {
      case 'empty': return T('Γράψε τις χορδές από τη χαμηλή προς την ψηλή, με κενά.');
      case 'tooMany': return T('Έως {n} χορδές.', { n: Tab.MAX_STRINGS });
      case 'badString': return T('Δεν καταλαβαίνω τη χορδή «{tok}».', { tok: e.token });
      case 'notRising': return T('Κάθε χορδή πρέπει να είναι ψηλότερη από την προηγούμενη.');
      case 'unknown': return T('Άγνωστο όργανο ταμπλατούρας: «{name}».', { name: e.token });
      default: return '';
    }
  }

  function stripHtml(str) {
    return String(str || '').replace(/<[^>]+>/g, '');
  }

  function translateAbcDiagnostic(rawWarn) {
    if (Tab && Tab.isNoise(rawWarn)) return null; // δικές μας γραμμές και σημάδια, η ABCJS δεν τα ξέρει
    const clean = stripHtml(rawWarn);
    const lm = /Music Line:(\d+):(\d+):/i.exec(clean);
    const line = lm ? parseInt(lm[1], 10) : null;
    const msg = clean.replace(/Music Line:\d+:\d+:\s*/i, '').trim();

    if (/Duration not representable/i.test(msg)) return null;

    let elMsg = msg;
    let isError = false;
    if (/Expected ']'/i.test(msg)) { elMsg = T('Λείπει "]" στο τέλος συγχορδίας ή εντολής'); isError = true; }
    else if (/Expected '"'/i.test(msg)) { elMsg = T('Λείπει εισαγωγικό (")'); isError = true; }
    else if (/Unknown character/i.test(msg)) { elMsg = T('Άγνωστος χαρακτήρας στο κείμενο ABC'); isError = true; }
    else if (/No K: header/i.test(msg)) { elMsg = T('Λείπει η κεφαλίδα τονικότητας (K:)'); isError = true; }
    else if (/Unterminated/i.test(msg)) { elMsg = T('Μη κλεισμένο σύμβολο'); isError = true; }

    return { line, message: elMsg, isError };
  }

  // «3/2», «/», «//», «3/» → [αριθμητής, παρονομαστής]
  function lenToFrac(len) {
    const m = /^(\d*)(\/*)(\d*)$/.exec(String(len || ''));
    if (!m) return null;
    const den = m[3] ? parseInt(m[3], 10) : Math.pow(2, m[2].length);
    return den > 0 ? [m[1] ? parseInt(m[1], 10) : 1, den] : null;
  }

  // [d3f3] → [df]3: με ίδια αξία μέσα στην αγκύλη, η αξία πάει έξω, ώστε οι αλλαγές να μην πολλαπλασιάζονται
  function hoistChordLen(core, outerLen) {
    const inner = [];
    const re = /([\^_=]*[A-Ga-g][,']*)(\d*\/*\d*)/g;
    const bare = core.replace(re, (_f, note, l) => { inner.push(l); return note; });
    if (inner.length === 0 || inner[0] === '' || inner.some(l => l !== inner[0])) return { core, len: outerLen };
    const a = lenToFrac(inner[0]);
    const b = lenToFrac(outerLen);
    if (!a || !b) return { core, len: outerLen };
    const n = a[0] * b[0];
    const d = a[1] * b[1];
    let g = n, r = d;
    while (r) { const t = g % r; g = r; r = t; }
    const num = n / g, den = d / g;
    return { core: bare, len: den === 1 ? (num === 1 ? '' : String(num)) : `${num === 1 ? '' : num}/${den === 2 ? '' : den}` };
  }

  function parseNoteSlice(rawSlice) {
    let s = String(rawSlice || '');
    const leadM = /^(\s*)/.exec(s);
    const leading = leadM ? leadM[1] : '';
    s = s.slice(leading.length);

    const trailM = /(\s*)$/.exec(s);
    const trailing = trailM ? trailM[1] : '';
    s = s.slice(0, s.length - trailing.length);

    let prefix = '';
    while (s.length > 0) {
      // Το κενό μετά το πρόθεμα ανήκει σε αυτό: "G" B
      const m = /^(?:"[^"]*"|![^!]*!|\+[^+]*\+|\{[^}]*\}|\(\d+(?::\d+:\d+)?|\(|&|[.~HLMOPSTuv])\s*/.exec(s);
      if (m) { prefix += m[0]; s = s.slice(m[0].length); }
      else break;
    }

    let core = '';
    if (s.startsWith('[')) {
      const endBr = s.indexOf(']');
      if (endBr > 0) {
        core = s.slice(0, endBr + 1);
        s = s.slice(endBr + 1);
      }
    }
    if (!core) {
      const cm = /^(?:[\^_=]*[A-Ga-g][,']*|[\^_]+\d*\/\d*[A-Ga-g][,']*|[zZxX])/.exec(s); // και ^/E (μικροδιάστημα)
      if (cm) { core = cm[0]; s = s.slice(cm[0].length); }
    }

    const lm = /^(?:\d+(?:\/+\d*)?|\/+\d*)?/.exec(s);
    let len = lm ? lm[0] : '';
    s = s.slice(len.length);
    if (core.startsWith('[')) {
      const hoisted = hoistChordLen(core, len);
      core = hoisted.core;
      len = hoisted.len;
    }

    const bm = /^[<>]+/.exec(s);
    const broken = bm ? bm[0] : '';
    s = s.slice(broken.length);

    const tm = /^-?/.exec(s);
    const tie = tm ? tm[0] : '';
    s = s.slice(tie.length);

    const suffix = s + trailing;
    return { leading, prefix, core, len, broken, tie, suffix };
  }

  function rebuildNoteSlice(p) {
    return `${p.leading}${p.prefix}${p.core}${p.len}${p.broken}${p.tie}${p.suffix}`;
  }

  function splitChordCore(core) {
    if (!core.startsWith('[') || !core.endsWith(']')) return [core];
    const inner = core.slice(1, -1);
    const items = [];
    const re = /[\^_=]*[A-Ga-g][,']*/g;
    let m;
    while ((m = re.exec(inner)) !== null) items.push(m[0]);
    return items;
  }

  // Q: → τέταρτα στο λεπτό. Q:3/8=80 → 120, Q:1/8=120 → 60, Q:120 → 120. Άγνωστο → 0
  function quarterBpmFromTempo(val) {
    const t = String(val || '').replace(/"[^"]*"/g, ' ').replace(/%.*$/, '');
    const m = /^([^=]*)=\s*(\d+(?:\.\d+)?)/.exec(t);
    if (!m) {
      const plain = /(\d+(?:\.\d+)?)/.exec(t);
      return plain ? Math.round(parseFloat(plain[1])) : 0;
    }
    let unit = 0;
    for (const f of m[1].matchAll(/(\d+)\s*\/\s*(\d+)/g)) {
      if (parseInt(f[2], 10) > 0) unit += parseInt(f[1], 10) / parseInt(f[2], 10);
    }
    return Math.round(parseFloat(m[2]) * (unit > 0 ? unit : 0.25) * 4);
  }

  // «1/8», «1» → κλάσμα ολοκλήρου. Άγνωστο → 0
  function parseUnitLen(val) {
    const m = /^\s*(\d+)\s*(?:\/\s*(\d+))?/.exec(String(val || ''));
    if (!m) return 0;
    const d = m[2] ? parseInt(m[2], 10) : 1;
    return d > 0 ? parseInt(m[1], 10) / d : 0;
  }

  // Αλλαγές L: μέσα στο κομμάτι (γραμμή L: ή [L:1/4]) με τη θέση τους στο κείμενο
  function findUnitChanges(raw) {
    const k = /^[ \t]*K[ \t]*:.*$/m.exec(raw);
    if (!k) return [];
    const out = [];
    const re = /^[ \t]*L[ \t]*:([^\n%]*)|\[L[ \t]*:([^\]\n]*)\]|^[ \t]*X[ \t]*:/gm;
    re.lastIndex = k.index + k[0].length;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const val = m[1] !== undefined ? m[1] : m[2];
      if (val === undefined) break; // επόμενο κομμάτι
      const unit = parseUnitLen(val);
      if (unit > 0) out.push({ pos: m.index, unit });
    }
    return out;
  }

  function extractHeaderInfo(abcText) {
    const lines = String(abcText || '').split('\n');
    let title = T('Νέα Παρτιτούρα');
    let titleLineIdx = -1;
    let composer = '';
    let composerLineIdx = -1;
    let meter = '4/4';
    let meterLineIdx = -1;
    let unitStr = '';
    let unitLineIdx = -1;
    let tempoBpm = 105;
    let tempoLineIdx = -1;
    let keyLine = 'C';
    let keyLineIdx = -1;

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const hm = /^\s*([A-Za-z])\s*:\s*(.*)$/.exec(ln);
      if (!hm) continue;
      const tag = hm[1];
      const val = hm[2].trim();
      if (tag === 'T' && titleLineIdx < 0) { title = val; titleLineIdx = i; }
      else if (tag === 'C' && composerLineIdx < 0) { composer = val; composerLineIdx = i; }
      else if (tag === 'M' && meterLineIdx < 0) { meter = val; meterLineIdx = i; }
      else if (tag === 'L' && unitLineIdx < 0 && keyLineIdx < 0) { unitStr = val; unitLineIdx = i; }
      else if (tag === 'Q' && tempoLineIdx < 0) {
        tempoLineIdx = i;
        tempoBpm = quarterBpmFromTempo(val) || 105;
      } else if (tag === 'K' && keyLineIdx < 0) {
        keyLine = val; keyLineIdx = i;
      }
    }

    let unitWhole = 0.125;
    if (unitStr) {
      unitWhole = parseUnitLen(unitStr) || 0.125;
    } else {
      const mw = getMeterWhole(meter);
      unitWhole = (mw !== Infinity && mw < 0.75) ? 0.0625 : 0.125;
    }

    const rawKeyMain = (keyLine || 'C').replace(/\s+(?:clef|octave|transpose|stafflines|middle|cue|perc)=.*$/i, '').replace(/%.*$/, '').trim();
    let initialKeyStr = rawKeyMain.replace(/^([A-G][b#]?)maj$/i, '$1').replace(/^([A-G][b#]?)min$/i, '$1m');
    if (/^none$/i.test(initialKeyStr)) initialKeyStr = '';
    else if (!initialKeyStr) initialKeyStr = 'C';

    return { title, titleLineIdx, composer, composerLineIdx, meter, meterLineIdx, unitStr, unitWhole, unitLineIdx, tempoBpm, tempoLineIdx, keyLine, keyLineIdx, initialKeyStr };
  }

  function analyzeAbc(abcText, ABCJS, opts = {}) {
    const raw = String(abcText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const hdr = extractHeaderInfo(raw);
    const parsedArr = ABCJS.parseOnly(raw);
    const tune = parsedArr && parsedArr[0];

    const errors = [];
    const warnings = [];
    if (!tune) {
      errors.push({ line: 1, message: T('Αδυναμία ανάγνωσης ABC'), isError: true });
      return { tune: null, hdr, staffMode: 'treble', notes: [], bars: [], voicesMeta: [], unevenBars: [], errors, warnings };
    }

    (tune.warnings || []).forEach(w => {
      const d = translateAbcDiagnostic(w);
      if (!d) return;
      if (d.isError) errors.push(d);
      else warnings.push(d);
    });

    const tabDir = Tab ? Tab.read(raw) : null;
    if (tabDir && tabDir.error) warnings.push({ line: tabDir.line, message: tabErrorText(tabDir), isError: false });

    const notes = [];
    const bars = [];
    const voicesMeta = [];

    const unitChanges = findUnitChanges(raw);
    const unitAt = (pos) => {
      let u = hdr.unitWhole;
      for (const c of unitChanges) { if (c.pos > pos) break; u = c.unit; }
      return u;
    };

    const lineStarts = [0];
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '\n') lineStarts.push(i + 1);
    }
    function charToLine(ch) {
      let lo = 0, hi = lineStarts.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lineStarts[mid] <= ch) lo = mid + 1;
        else hi = mid - 1;
      }
      return hi + 1;
    }

    const voiceState = {};
    let staffMode = (/^\s*V\s*:\s*2\b/m.test(raw) || /^\s*%%score\s*\{1\s+2\}/m.test(raw)) ? 'grand' : 'treble';

    (tune.lines || []).forEach(ln => {
      if (!ln.staff) return;
      if (ln.staff.length >= 2) staffMode = 'grand';
      ln.staff.forEach((st, si) => {
        (st.voices || []).forEach((vEls, vi) => {
          const vId = st.voices.length > 1 ? `${si}_${vi}` : String(si);
          if (!voiceState[vId]) {
            const ct = (st.clef && st.clef.type) || 'treble';
            if (ln.staff.length === 1 && (ct === 'treble' || ct === 'bass' || ct === 'bass-8' || ct === 'treble-8')) {
              staffMode = ct;
            }
            const kRoot = st.key ? (st.key.root === 'none' ? '' : (st.key.root || 'C') + (st.key.acc || '') + (st.key.mode || '')) : 'C';
            const kAcc = keyAccFromAstKey(st.key, kRoot);
            let mWhole = getMeterWhole(hdr.meter);
            if (st.meter) {
              if (st.meter.type === 'common_time' || st.meter.type === 'cut_time') mWhole = 1.0;
              else if (st.meter.type === 'specified' && st.meter.value && st.meter.value[0]) {
                mWhole = sumBeats(st.meter.value[0].num) / parseInt(st.meter.value[0].den, 10);
              }
            }
            voiceState[vId] = {
              voiceIdx: Object.keys(voiceState).length,
              staffIdx: si,
              clef: ct,
              keyStr: kRoot,
              initialKeyStr: kRoot,
              keyAccMap: kAcc,
              afterMidTuneKeyChange: false,
              meterWhole: mWhole,
              unitWhole: hdr.unitWhole,
              barIdx: 0,
              barStartChar: null,
              barActualWhole: 0,
              barActiveAcc: {},
              prevTiedAcc: {},
              barHasRepeatOrPart: false,
              barStartsSection: true,
              barEnding: null,
              barIsMultimeasureRest: false,
              inOverlay: false,
              tupletRem: 0,
              lastEndChar: 0
            };
          }
          const vs = voiceState[vId];
          if (st.meter) {
            if (st.meter.type === 'none') vs.meterWhole = Infinity;
            else if (st.meter.type === 'common_time' || st.meter.type === 'cut_time') vs.meterWhole = 1.0;
            else if (st.meter.type === 'specified' && st.meter.value && st.meter.value[0]) {
              const num = sumBeats(st.meter.value[0].num);
              const den = parseInt(st.meter.value[0].den, 10);
              if (num > 0 && den > 0) vs.meterWhole = num / den;
            }
          }
          if (st.key && st.key.root) {
            const kRoot2 = st.key.root === 'none' ? '' : (st.key.root || 'C') + (st.key.acc || '') + (st.key.mode || '');
            if (kRoot2 !== vs.keyStr) {
              vs.keyStr = kRoot2;
              vs.keyAccMap = keyAccFromAstKey(st.key, kRoot2);
            }
          }

          for (let ei = 0; ei < vEls.length; ei++) {
            const el = vEls[ei];
            if (!el || !el.el_type) continue;

            if (el.el_type === 'overlay') {
              vs.inOverlay = true;
              continue;
            }
            if (el.el_type === 'clef' && el.type) {
              vs.clef = el.type;
              continue;
            }
            if (el.el_type === 'key') {
              vs.keyStr = (el.root === 'none' ? '' : (el.root || 'C') + (el.acc || '') + (el.mode || ''));
              vs.keyAccMap = keyAccFromAstKey(el, vs.keyStr);
              vs.barActiveAcc = {};
              vs.afterMidTuneKeyChange = true;
              continue;
            }
            if (el.el_type === 'meter') {
              if (el.type === 'none') vs.meterWhole = Infinity;
              else if (el.type === 'common_time' || el.type === 'cut_time') vs.meterWhole = 1.0;
              else if (el.type === 'specified' && el.value && el.value[0]) {
                vs.meterWhole = sumBeats(el.value[0].num) / parseInt(el.value[0].den, 10);
              }
              continue;
            }
            if (el.el_type === 'part') {
              vs.barHasRepeatOrPart = true;
              vs.barStartsSection = true;
              continue;
            }
            if (el.el_type === 'bar') {
              const isRep = Boolean(el.type === 'bar_left_repeat' || el.type === 'bar_right_repeat' || el.type === 'bar_dbl_repeat' || el.startEnding || el.endEnding);
              const isSecEnd = Boolean(el.type === 'bar_right_repeat' || el.type === 'bar_dbl_repeat' || el.type === 'bar_thin_thin' || el.type === 'bar_thin_thick');
              const isSecStart = Boolean(el.type === 'bar_left_repeat' || el.type === 'bar_right_repeat' || el.type === 'bar_dbl_repeat' || el.type === 'bar_thin_thin' || el.startEnding);
              if (vs.barStartChar !== null || vs.barActualWhole > 0 || vs.barIsMultimeasureRest) {
                bars.push({
                  voiceIdx: vs.voiceIdx,
                  barIdx: vs.barIdx,
                  startChar: vs.barStartChar !== null ? vs.barStartChar : el.startChar,
                  endChar: el.endChar,
                  barEndChar: el.startChar,
                  expectedWhole: vs.meterWhole,
                  actualWhole: vs.barActualWhole,
                  hasRepeatOrPart: vs.barHasRepeatOrPart || isRep,
                  isRepeatBoundary: isRep,
                  startsSection: vs.barStartsSection,
                  endsSection: isSecEnd,
                  ending: vs.barEnding,
                  isMultimeasureRest: vs.barIsMultimeasureRest
                });
                vs.barIdx++;
                vs.barStartChar = null;
                vs.barActualWhole = 0;
                vs.barActiveAcc = {};
                vs.barHasRepeatOrPart = false;
                vs.barStartsSection = isSecStart;
                vs.barEnding = el.startEnding || null;
                vs.barIsMultimeasureRest = false;
                vs.inOverlay = false;
              } else {
                if (isRep) vs.barHasRepeatOrPart = true;
                if (isSecStart) vs.barStartsSection = true;
                if (el.startEnding) vs.barEnding = el.startEnding;
                vs.inOverlay = false;
              }
              if (typeof el.endChar === 'number') vs.lastEndChar = Math.max(vs.lastEndChar, el.endChar);
              continue;
            }

            if (el.el_type === 'note' && typeof el.startChar === 'number' && typeof el.endChar === 'number') {
              if (vs.barStartChar === null) vs.barStartChar = el.startChar;
              vs.lastEndChar = Math.max(vs.lastEndChar, el.endChar);

              if (el.rest && el.rest.type === 'multimeasure') {
                vs.barIsMultimeasureRest = true;
              }
              if (el.startTriplet) {
                vs.tupletRem = el.startTriplet;
                vs.tupletMult = el.tripletMultiplier || (2 / 3);
              }
              const inTuplet = vs.tupletRem > 0;
              const activeMult = inTuplet ? (vs.tupletMult || (2 / 3)) : 1;
              if (vs.tupletRem > 0) vs.tupletRem--;

              const rawSlice = raw.slice(el.startChar, el.endChar);
              vs.unitWhole = unitAt(el.startChar);
              const durWhole = typeof el.duration === 'number' ? el.duration : vs.unitWhole;
              const mult = el.tripletMultiplier || activeMult;
              const actualWhole = durWhole * mult;
              if (!vs.inOverlay) vs.barActualWhole += actualWhole;

              const pitches = [];
              if (!el.rest && Array.isArray(el.pitches)) {
                el.pitches.forEach(p => {
                  const diatonic = abcNameToDiatonic(p.name);
                  const oct = Math.floor(diatonic / 7);
                  const li = ((diatonic % 7) + 7) % 7;
                  const letter = LETTERS[li];
                  const accKey = `${letter}_${oct}`;
                  let accOffset = (vs.barActiveAcc[accKey] !== undefined) ? vs.barActiveAcc[accKey] : (vs.keyAccMap[letter] || 0);
                  if (p.accidental === 'sharp') { accOffset = 1; vs.barActiveAcc[accKey] = 1; }
                  else if (p.accidental === 'dblsharp') { accOffset = 2; vs.barActiveAcc[accKey] = 2; }
                  else if (p.accidental === 'flat') { accOffset = -1; vs.barActiveAcc[accKey] = -1; }
                  else if (p.accidental === 'dblflat') { accOffset = -2; vs.barActiveAcc[accKey] = -2; }
                  else if (p.accidental === 'natural') { accOffset = 0; vs.barActiveAcc[accKey] = 0; }
                  else if (p.endTie && vs.prevTiedAcc[accKey] !== undefined) {
                    // Tie-carried accidental applies ONLY to this tied continuation note, not the rest of the bar
                    accOffset = vs.prevTiedAcc[accKey];
                  }
                  const midi = (oct + 1) * 12 + LETTER_SEMIS[li] + accOffset;
                  if (p.startTie) vs.prevTiedAcc[accKey] = accOffset;
                  else if (vs.prevTiedAcc[accKey] !== undefined) delete vs.prevTiedAcc[accKey];

                  pitches.push({
                    name: p.name, diatonic, midi,
                    accidental: p.accidental || null,
                    startTie: Boolean(p.startTie),
                    endTie: Boolean(p.endTie)
                  });
                });
              }

              const stdChord = (el.chord || []).find(c => c.position === 'default');
              notes.push({
                idx: notes.length,
                voiceIdx: vs.voiceIdx,
                staffIdx: vs.staffIdx,
                barIdx: vs.barIdx,
                startChar: el.startChar,
                endChar: el.endChar,
                line: charToLine(el.startChar),
                rawSlice,
                isRest: Boolean(el.rest),
                isChord: pitches.length > 1,
                pitches,
                durationWhole: durWhole,
                actualWhole,
                inTuplet,
                hasBrokenRhythm: /[<>]/.test(rawSlice),
                unitWhole: vs.unitWhole,
                keyStr: vs.keyStr,
                keyAccMap: { ...vs.keyAccMap },
                afterMidTuneKeyChange: vs.afterMidTuneKeyChange,
                clef: vs.clef,
                chord: stdChord ? stdChord.name : '',
                hasLyric: Boolean(el.lyric && el.lyric.length > 0)
              });
            }
          }
        });
      });
    });

    Object.values(voiceState).forEach(vs => {
      if (vs.barStartChar !== null || vs.barActualWhole > 0) {
        bars.push({
          voiceIdx: vs.voiceIdx,
          barIdx: vs.barIdx,
          startChar: vs.barStartChar,
          endChar: vs.lastEndChar,
          barEndChar: vs.lastEndChar,
          expectedWhole: vs.meterWhole,
          actualWhole: vs.barActualWhole,
          hasRepeatOrPart: vs.barHasRepeatOrPart,
          isRepeatBoundary: false,
          isFinalUnclosed: true
        });
      }
      voicesMeta[vs.voiceIdx] = {
        voiceIdx: vs.voiceIdx,
        staffIdx: vs.staffIdx,
        clef: vs.clef,
        keyStr: vs.keyStr,
        initialKeyStr: vs.initialKeyStr,
        keyAccMap: vs.keyAccMap,
        meterWhole: vs.meterWhole,
        unitWhole: vs.unitWhole,
        lastEndChar: vs.lastEndChar
      };
    });

    const pickupWhole = opts.pickupWhole || 0;
    const unevenBars = [];
    const barsByVoice = {};
    bars.forEach(b => {
      if (!barsByVoice[b.voiceIdx]) barsByVoice[b.voiceIdx] = [];
      barsByVoice[b.voiceIdx].push(b);
    });

    Object.values(barsByVoice).forEach(vBars => {
      let initialPickup = 0;
      let sectionPickup = 0;
      for (let i = 0; i < vBars.length; i++) {
        const b = vBars[i];
        const isLast = i === vBars.length - 1;
        if (b.expectedWhole === Infinity || b.isMultimeasureRest) continue;

        if (b.barIdx === 0 && pickupWhole > 0) {
          initialPickup = pickupWhole;
          sectionPickup = pickupWhole;
          if (Math.abs(b.actualWhole - pickupWhole) > 0.004) unevenBars.push(b);
          continue;
        }
        if (b.isFinalUnclosed && b.actualWhole <= b.expectedWhole + 0.004) continue;

        const diff = Math.abs(b.actualWhole - b.expectedWhole);
        if (diff <= 0.004) {
          if (b.barIdx === 0) { initialPickup = 0; sectionPickup = 0; }
          continue;
        }

        // Initial pickup at start of tune
        if (b.barIdx === 0 && b.actualWhole < b.expectedWhole - 0.004) {
          initialPickup = b.actualWhole;
          sectionPickup = b.actualWhole;
          continue;
        }
        // Section pickup after :|, ||, |:, P:
        if (b.startsSection && !b.ending && b.actualWhole < b.expectedWhole - 0.004) {
          sectionPickup = b.actualWhole;
          continue;
        }
        // Complement bar before :|, ||, |], next P: section, or at end of tune/ending
        const nextB = vBars[i + 1];
        if (b.endsSection || isLast || b.ending || (nextB && nextB.startsSection)) {
          if (sectionPickup > 0 && Math.abs((b.actualWhole + sectionPickup) - b.expectedWhole) <= 0.004) continue;
          if (initialPickup > 0 && Math.abs((b.actualWhole + initialPickup) - b.expectedWhole) <= 0.004) continue;
          if (nextB && nextB.startsSection && Math.abs((b.actualWhole + nextB.actualWhole) - b.expectedWhole) <= 0.004) continue;
        }
        // Mid-bar repeat split (two halves around :| / |: summing to 1 bar)
        if (b.hasRepeatOrPart && nextB && Math.abs((b.actualWhole + nextB.actualWhole) - b.expectedWhole) <= 0.004) continue;
        const prevB = vBars[i - 1];
        if (prevB && prevB.hasRepeatOrPart && Math.abs((prevB.actualWhole + b.actualWhole) - b.expectedWhole) <= 0.004) continue;

        unevenBars.push(b);
      }
    });

    return { tune, hdr, staffMode, notes, bars, voicesMeta, unevenBars, errors, warnings };
  }

  function getAudioSchedule(tune) {
    if (!tune || typeof tune.setUpAudio !== 'function') return [];
    const audio = tune.setUpAudio({ chordsOff: true });
    const events = [];
    (audio.tracks || []).forEach((track, trackIdx) => {
      track.forEach(ev => {
        if (ev.cmd === 'note' && typeof ev.pitch === 'number') {
          events.push({
            trackIdx,
            pitch: ev.pitch,
            freqHz: 440 * Math.pow(2, (ev.pitch - 69) / 12),
            start: ev.start || 0,
            duration: ev.duration || 0.25,
            startChar: ev.startChar,
            endChar: ev.endChar
          });
        }
      });
    });
    events.sort((a, b) => a.start - b.start);
    return events;
  }

  // A3.3: Non-overlapping edit engine.
  // Insertions (start===end) at P are applied AFTER replacements (start<end) starting at P.
  function applyEdits(abcText, edits) {
    const replacements = edits.filter(e => e.start < e.end).sort((a, b) => a.start - b.start);
    for (let i = 1; i < replacements.length; i++) {
      if (replacements[i].start < replacements[i - 1].end) {
        return { ok: false, abcText, message: T('Επικαλυπτόμενες αλλαγές στο κείμενο.') };
      }
    }
    const sorted = [...edits].sort((a, b) => {
      if (b.start !== a.start) return b.start - a.start;
      // Same start: insertion (start===end) comes FIRST in array so replacement runs BEFORE insertion when iterating?
      // Wait: iterating forward, we want replacement to run BEFORE insertion at the same index P!
      // Because replacement modifies P..end, and then insertion at P prepends before that modified text!
      const aIns = a.start === a.end ? 1 : 0;
      const bIns = b.start === b.end ? 1 : 0;
      return aIns - bIns;
    });
    let out = abcText;
    for (const e of sorted) {
      out = out.slice(0, e.start) + e.text + out.slice(e.end);
    }
    return { ok: true, abcText: out };
  }

  function computeBarActiveAccBeforeNote(analysis, targetNoteIdx, voiceIdxOpt, barIdxOpt) {
    const target = analysis.notes[targetNoteIdx];
    const vIdx = voiceIdxOpt !== undefined ? voiceIdxOpt : (target ? target.voiceIdx : undefined);
    const bIdx = barIdxOpt !== undefined ? barIdxOpt : (target ? target.barIdx : undefined);
    const active = {};
    if (vIdx === undefined || bIdx === undefined) return active;
    for (const n of analysis.notes) {
      if (n.voiceIdx !== vIdx || n.barIdx !== bIdx) continue;
      if (n.idx >= targetNoteIdx) break;
      n.pitches.forEach(p => {
        if (p.endTie && !p.accidental) return; // tied continuation does not set bar accidental
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        active[`${letter}_${oct}`] = p.midi - nat;
      });
    }
    return active;
  }

  // A3.3: Preserves later same-pitch notes BOTH as single notes AND inside multi-note chords [...]
  function updateLaterSamePitchInBar(analysis, afterNoteIdx, voiceIdx, barIdx, letter, oct, desiredKeepMap, edits) {
    const accKey = `${letter}_${oct}`;
    for (let i = afterNoteIdx; i < analysis.notes.length; i++) {
      const n = analysis.notes[i];
      if (n.voiceIdx !== voiceIdx || n.barIdx !== barIdx) continue;
      if (n.isRest) continue;

      const hasMatch = n.pitches.some(p => {
        const pOct = Math.floor(p.diatonic / 7);
        const pLi = ((p.diatonic % 7) + 7) % 7;
        return LETTERS[pLi] === letter && pOct === oct;
      });
      if (!hasMatch) continue;

      const parsed = parseNoteSlice(n.rawSlice);
      const tokens = n.isChord ? splitChordCore(parsed.core) : [parsed.core];
      let changed = false;

      const newTokens = n.pitches.map((p, pi) => {
        const pOct = Math.floor(p.diatonic / 7);
        const pLi = ((p.diatonic % 7) + 7) % 7;
        const tok = tokens[pi] || diatonicToAbcBase(p.diatonic);
        if (LETTERS[pLi] !== letter || pOct !== oct) return tok;

        const nat = (pOct + 1) * 12 + LETTER_SEMIS[pLi];
        const origDiff = p.midi - nat;
        const prevDiff = (desiredKeepMap[accKey] !== undefined) ? desiredKeepMap[accKey] : (n.keyAccMap[letter] || 0);
        if (origDiff !== prevDiff && !p.accidental) {
          changed = true;
          desiredKeepMap[accKey] = origDiff;
          return accDiffToPrefix(origDiff) + tok.replace(/^[\^_=]+/, '');
        }
        if (p.accidental) desiredKeepMap[accKey] = origDiff;
        return tok;
      });

      if (changed) {
        parsed.core = n.isChord ? `[${newTokens.join('')}]` : newTokens[0];
        edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) });
      }
      break;
    }
  }

  // A3.4: Expand > or < broken rhythm pair into explicit durations before nearby edit
  function expandBrokenRhythmIfNeeded(abcText, ABCJS, noteIdx) {
    const an = analyzeAbc(abcText, ABCJS);
    const n = an.notes[noteIdx];
    if (!n) return { abcText, analysis: an, changed: false };

    let firstIdx = -1;
    if (n.hasBrokenRhythm) firstIdx = noteIdx;
    else if (noteIdx > 0 && an.notes[noteIdx - 1].voiceIdx === n.voiceIdx && an.notes[noteIdx - 1].hasBrokenRhythm) {
      firstIdx = noteIdx - 1;
    }
    if (firstIdx < 0 || firstIdx + 1 >= an.notes.length) return { abcText, analysis: an, changed: false };

    const a = an.notes[firstIdx];
    const b = an.notes[firstIdx + 1];
    if (a.voiceIdx !== b.voiceIdx) return { abcText, analysis: an, changed: false };

    const pa = parseNoteSlice(a.rawSlice);
    const pb = parseNoteSlice(b.rawSlice);
    pa.broken = '';
    pa.len = wholeToAbcLen(a.durationWhole, a.unitWhole);
    pb.len = wholeToAbcLen(b.durationWhole, b.unitWhole);

    const res = applyEdits(abcText, [
      { start: a.startChar, end: a.endChar, text: rebuildNoteSlice(pa) },
      { start: b.startChar, end: b.endChar, text: rebuildNoteSlice(pb) }
    ]);
    if (!res.ok) return { abcText, analysis: an, changed: false };
    return { abcText: res.abcText, analysis: analyzeAbc(res.abcText, ABCJS), changed: true };
  }

  // A3.6: Syllable-aware multi-line w: lyrics tokenizer & editor
  function tokenizeLyricBody(body, keepBars = false) {
    const tokens = [];
    let i = 0;
    while (i < body.length) {
      if (/\s/.test(body[i])) { i++; continue; }
      const wsStart = i;
      if (body[i] === '|' || body[i] === '*' || body[i] === '_') {
        tokens.push({ start: wsStart, end: i + 1, text: body[i], isBar: body[i] === '|' });
        i++;
        continue;
      }
      while (i < body.length && !/[\s|*_]/.test(body[i])) {
        if (body[i] === '-') { i++; break; }
        i++;
      }
      tokens.push({ start: wsStart, end: i, text: body.slice(wsStart, i), isBar: false });
    }
    return keepBars ? tokens : tokens.filter(t => !t.isBar);
  }

  function updateLyricsForLine(abcText, noteLine1Based, syllableIdx, mode) {
    const lines = abcText.split('\n');
    let changed = false;
    for (let li = noteLine1Based; li < lines.length; li++) {
      if (!/^\s*w\s*:/.test(lines[li])) break;
      const line = lines[li];
      const colonPos = line.indexOf(':');
      const head = line.slice(0, colonPos + 1);
      const body = line.slice(colonPos + 1);
      const toks = tokenizeLyricBody(body, false);
      if (toks.length === 0) continue;

      if (mode === 'insert') {
        if (syllableIdx <= toks.length) {
          let insPos;
          if (syllableIdx < toks.length) {
            if (syllableIdx > 0 && body.slice(toks[syllableIdx - 1].end, toks[syllableIdx].start).includes('|')) {
              insPos = toks[syllableIdx - 1].end;
            } else {
              insPos = toks[syllableIdx].start;
            }
          } else if (toks.length > 0) {
            insPos = toks[toks.length - 1].end;
          } else {
            insPos = body.length;
          }
          const prefixSpace = (insPos > 0 && !/\s/.test(body[insPos - 1])) ? ' ' : '';
          const suffixSpace = (insPos < body.length && !/\s/.test(body[insPos])) ? ' ' : '';
          lines[li] = head + body.slice(0, insPos) + `${prefixSpace}*${suffixSpace}` + body.slice(insPos);
          changed = true;
        }
      } else if (mode === 'delete') {
        if (syllableIdx >= 0 && syllableIdx < toks.length) {
          const t = toks[syllableIdx];
          let rmEnd = t.end;
          if (rmEnd < body.length && body[rmEnd] === ' ') rmEnd++;
          lines[li] = head + body.slice(0, t.start) + body.slice(rmEnd);
          changed = true;
        }
      }
    }
    return changed ? lines.join('\n') : abcText;
  }

  function findVoiceInsertPoint(abcText, voiceIdx) {
    const lines = abcText.split('\n');
    const targetV = voiceIdx + 1;
    let inVoice = voiceIdx === 0;
    let lastLineEnd = abcText.length;
    let pos = 0;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const vm = /^\s*V\s*:\s*(\d+)/.exec(ln);
      if (vm) inVoice = parseInt(vm[1], 10) === targetV;
      if (inVoice && !/^\s*[A-Za-z%]\s*:/.test(ln) && !/^\s*%%/.test(ln)) {
        lastLineEnd = pos + ln.length;
      }
      pos += ln.length + 1;
    }
    return lastLineEnd;
  }

  function resolveAfterNoteInsertPos(abcText, refNote) {
    const afterSameLine = abcText.slice(refNote.endChar, Math.min(abcText.length, refNote.endChar + 24)).split('\n')[0];
    const plainBarM = /^[ \t]*\|(?![|:\]1-9])/.exec(afterSameLine);
    if (plainBarM) {
      return { insertPos: refNote.endChar + plainBarM[0].length, crossedPlainBar: true };
    }
    return { insertPos: refNote.endChar, crossedPlainBar: false };
  }

  function insertNoteInAbc(abcText, analysis, opts, ABCJS) {
    if (!analysis || !analysis.tune) {
      return { ok: false, abcText, message: T('Δεν βρέθηκε ασφαλές σημείο εισαγωγής (σφάλμα σύνταξης ABC).') };
    }

    const voiceIdx = opts.voiceIdx || 0;
    const voiceNotes = analysis.notes.filter(n => n.voiceIdx === voiceIdx);

    // Replace initial full-bar placeholder rest in grand-staff V:1 or V:2 ONLY when it's a full-bar placeholder and cursorNoteIdx is null
    const vMetaPhInit = analysis.voicesMeta[voiceIdx];
    const barCapPhInit = vMetaPhInit ? vMetaPhInit.meterWhole : 1.0;
    if (voiceNotes.length === 1 && voiceNotes[0].isRest && barCapPhInit !== Infinity &&
        voiceNotes[0].actualWhole >= barCapPhInit - 0.002 &&
        (voiceIdx > 0 || /^\s*V\s*:\s*2\b/m.test(abcText)) &&
        (opts.cursorNoteIdx === null || opts.cursorNoteIdx === undefined)) {
      const ph = voiceNotes[0];
      const parsed = parseNoteSlice(ph.rawSlice);
      const durWhole = (opts.durWhole || 0.25) * (opts.dotted ? 1.5 : 1);
      const lenStr = wholeToAbcLen(durWhole, ph.unitWhole);
      if (lenStr === null) return { ok: false, abcText, message: T('Η διάρκεια δεν μπορεί να γραφτεί στο ABC.') };

      if (opts.midi === null || opts.midi === undefined) {
        parsed.core = 'z';
      } else {
        const d = (typeof opts.diatonic === 'number') ? opts.diatonic : midiToClosestDiatonic(opts.midi, ph.keyStr, ph.keyAccMap);
        const oct = Math.floor(d / 7);
        const li = ((d % 7) + 7) % 7;
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const diff = opts.midi - nat;
        const accPrefix = diff !== (ph.keyAccMap[LETTERS[li]] || 0) ? accDiffToPrefix(diff) : '';
        parsed.core = accPrefix + diatonicToAbcBase(d);
      }
      parsed.len = lenStr;

      const vMetaPh = analysis.voicesMeta[voiceIdx];
      const barCapPh = vMetaPh ? vMetaPh.meterWhole : 1.0;
      const fillsBar = barCapPh !== Infinity && Math.abs(durWhole - barCapPh) < 0.002;
      let repEnd = ph.endChar;
      const afterSlice = abcText.slice(ph.endChar, ph.endChar + 8);
      const barM = /^[ \t]*\|(?![|:\]1-9])/.exec(afterSlice);
      if (barM && !fillsBar) repEnd += barM[0].length;
      const res = applyEdits(abcText, [{ start: ph.startChar, end: repEnd, text: rebuildNoteSlice(parsed) }]);
      return res.ok ? { ok: true, abcText: res.abcText, insertedAt: ph.startChar } : res;
    }

    // Check if inserting next to broken rhythm > or <
    if (ABCJS && typeof opts.cursorNoteIdx === 'number' && opts.cursorNoteIdx >= 0) {
      const exp = expandBrokenRhythmIfNeeded(abcText, ABCJS, opts.cursorNoteIdx);
      if (exp.changed) {
        abcText = exp.abcText;
        analysis = exp.analysis;
      }
    }

    const hdrKey = (analysis.hdr && analysis.hdr.keyLine ? analysis.hdr.keyLine.split(/\s+/)[0] : 'C') || 'C';
    const vMeta = analysis.voicesMeta[voiceIdx] || {
      keyStr: hdrKey, keyAccMap: getKeyAccMap(hdrKey, null), meterWhole: getMeterWhole(analysis.hdr.meter),
      unitWhole: analysis.hdr.unitWhole, lastEndChar: findVoiceInsertPoint(abcText, voiceIdx)
    };

    const durWhole = (opts.durWhole || 0.25) * (opts.dotted ? 1.5 : 1);
    const isRest = opts.midi === null || opts.midi === undefined;

    let insertPos = vMeta.lastEndChar || findVoiceInsertPoint(abcText, voiceIdx);
    let targetBarIdx = voiceNotes.length > 0 ? voiceNotes[voiceNotes.length - 1].barIdx : 0;
    let refNote = null;
    let afterNoteIdx = voiceNotes.length > 0 ? voiceNotes[voiceNotes.length - 1].idx + 1 : 0;
    let atEnd = true;

    if (typeof opts.cursorNoteIdx === 'number' && opts.cursorNoteIdx >= 0 && opts.cursorNoteIdx < analysis.notes.length) {
      refNote = analysis.notes[opts.cursorNoteIdx];
      if (opts.insertMode === 'before') {
        if (refNote.inTuplet) return { ok: false, abcText, message: T('Δεν μπαίνει νέα νότα μέσα σε ομάδα (π.χ. τρίηχο).') };
        insertPos = refNote.startChar;
        targetBarIdx = refNote.barIdx;
        afterNoteIdx = refNote.idx;
        atEnd = false;
      } else {
        if (refNote.inTuplet && opts.cursorNoteIdx + 1 < analysis.notes.length && analysis.notes[opts.cursorNoteIdx + 1].inTuplet) {
          return { ok: false, abcText, message: T('Δεν μπαίνει νέα νότα μέσα σε ομάδα (π.χ. τρίηχο).') };
        }
        const isLastVoiceNote = voiceNotes.length > 0 && refNote.idx === voiceNotes[voiceNotes.length - 1].idx;
        if (isLastVoiceNote) {
          const posInfo = resolveAfterNoteInsertPos(abcText, refNote);
          insertPos = posInfo.insertPos;
          targetBarIdx = refNote.barIdx;
          afterNoteIdx = refNote.idx + 1;
          atEnd = true;
          if (posInfo.crossedPlainBar) opts._crossedBar = true;
        } else {
          insertPos = refNote.endChar;
          targetBarIdx = refNote.barIdx;
          afterNoteIdx = refNote.idx + 1;
          atEnd = false;
        }
      }
    } else if (voiceNotes.length > 0) {
      refNote = voiceNotes[voiceNotes.length - 1];
      const posInfo = resolveAfterNoteInsertPos(abcText, refNote);
      insertPos = posInfo.insertPos;
      targetBarIdx = refNote.barIdx;
      afterNoteIdx = refNote.idx + 1;
      atEnd = true;
      if (posInfo.crossedPlainBar) opts._crossedBar = true;
    } else {
      // Καμία νότα ακόμα. Οι κενές γραμμές στο τέλος φεύγουν: στο ABC η κενή γραμμή κλείνει το κομμάτι και η νότα δεν θα φαινόταν
      abcText = abcText.replace(/\s+$/, '');
      if (abcText.length > 0) abcText += '\n';
      insertPos = abcText.length;
    }

    const keyAccMap = refNote ? refNote.keyAccMap : vMeta.keyAccMap;
    const keyStr = refNote ? refNote.keyStr : vMeta.keyStr;
    const unitWhole = refNote ? refNote.unitWhole : vMeta.unitWhole;

    const lenCheck = wholeToAbcLen(durWhole, unitWhole);
    if (lenCheck === null) return { ok: false, abcText, message: T('Η διάρκεια δεν μπορεί να γραφτεί στο ABC.') };

    const pickupWhole = opts.pickupWhole || 0;
    const curBarObj = analysis.bars.find(b => b.voiceIdx === voiceIdx && b.barIdx === targetBarIdx);
    const curWhole = curBarObj ? curBarObj.actualWhole : 0;
    const barCap = (targetBarIdx === 0 && pickupWhole > 0) ? pickupWhole : vMeta.meterWhole;
    const hasClosingBar = curBarObj && Boolean(curBarObj.barEndChar && curBarObj.barEndChar < curBarObj.endChar);
    let opensNewBar = Boolean(opts._crossedBar);
    let barHasOpenV2 = false;
    if (curBarObj) {
      const barSlice = abcText.slice(curBarObj.startChar, curBarObj.endChar);
      barHasOpenV2 = /(\[2\b|\|2\b)/.test(barSlice) && !/(\|\||\|\]|:\|)/.test(barSlice.slice(barSlice.search(/(\[2\b|\|2\b)/)));
    }

    // B0.1: New bar starts ONLY with key signature (never carry previous bar's accidentals)
    // When there is no barline yet (manual bars), activeAcc carries across the barless run so sound is exact!
    const activeAcc = opensNewBar ? {} : computeBarActiveAccBeforeNote(analysis, afterNoteIdx, voiceIdx, targetBarIdx);

    let pitchBase = 'z';
    let noteLetter = '', noteOct = 0, desiredDiff = 0;
    if (!isRest) {
      const d = (typeof opts.diatonic === 'number') ? opts.diatonic : midiToClosestDiatonic(opts.midi, keyStr, keyAccMap);
      noteOct = Math.floor(d / 7);
      const li = ((d % 7) + 7) % 7;
      noteLetter = LETTERS[li];
      const nat = (noteOct + 1) * 12 + LETTER_SEMIS[li];
      desiredDiff = opts.midi - nat;
      const accKey = `${noteLetter}_${noteOct}`;
      const curDiff = (activeAcc[accKey] !== undefined) ? activeAcc[accKey] : (keyAccMap[noteLetter] || 0);
      const accPrefix = desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '';
      pitchBase = accPrefix + diatonicToAbcBase(d);
    }

    // Triplet start: write (3<n1> z<len> z<len> without auto barlines
    if (opts.tripletStart) {
      const leadSp = (insertPos > 0 && abcText[insertPos - 1] !== ' ' && abcText[insertPos - 1] !== '\n') ? ' ' : '';
      const tripStr = `${leadSp}(3${pitchBase}${lenCheck}z${lenCheck}z${lenCheck}`;
      const res = applyEdits(abcText, [{ start: insertPos, end: insertPos, text: tripStr }]);
      return res.ok ? { ok: true, abcText: res.abcText, insertedAt: insertPos } : res;
    }

    const edits = [];
    if (opensNewBar && barHasOpenV2 && hasClosingBar && curBarObj) {
      const mBar = /^\s*(\|)(?!\||:|])/.exec(abcText.slice(Math.max(0, curBarObj.barEndChar - 2), curBarObj.endChar + 2));
      if (mBar) {
        const bPos = Math.max(0, curBarObj.barEndChar - 2) + mBar.index + mBar[0].indexOf('|');
        if (bPos < insertPos) edits.push({ start: bPos, end: bPos + 1, text: '||' });
      }
    }
    const leadSp = (insertPos > 0 && abcText[insertPos - 1] !== ' ' && abcText[insertPos - 1] !== '\n') ? ' ' : '';
    const trailSp = atEnd ? '' : ' ';
    const token = `${leadSp}${pitchBase}${lenCheck}${trailSp}`;
    edits.push({ start: insertPos, end: insertPos, text: token });
    if (!isRest && !atEnd) {
      const keepMap = { ...activeAcc, [`${noteLetter}_${noteOct}`]: desiredDiff };
      updateLaterSamePitchInBar(analysis, afterNoteIdx, voiceIdx, targetBarIdx, noteLetter, noteOct, keepMap, edits);
    }

    const res = applyEdits(abcText, edits);
    if (!res.ok) return res;

    let nextText = res.abcText;
    if (!isRest && refNote && refNote.hasLyric) {
      const lineNonRestBefore = analysis.notes.filter(n => n.voiceIdx === voiceIdx && n.line === refNote.line && !n.isRest && n.idx < afterNoteIdx).length;
      nextText = updateLyricsForLine(nextText, refNote.line, lineNonRestBefore, 'insert');
    }

    return { ok: true, abcText: nextText, insertedAt: insertPos };
  }

  function replaceNotePitchInSlice(abcText, analysis, noteIdx, midi, diatonic) {
    const n = analysis.notes[noteIdx];
    if (!n) return { ok: false, abcText };
    const activeAcc = computeBarActiveAccBeforeNote(analysis, noteIdx);
    const parsed = parseNoteSlice(n.rawSlice);
    if (midi === null || midi === undefined) {
      parsed.core = 'z';
    } else {
      const d = typeof diatonic === 'number' ? diatonic : midiToClosestDiatonic(midi, n.keyStr, n.keyAccMap);
      const oct = Math.floor(d / 7);
      const li = ((d % 7) + 7) % 7;
      const letter = LETTERS[li];
      const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
      const diff = midi - nat;
      const accKey = `${letter}_${oct}`;
      const curDiff = (activeAcc[accKey] !== undefined) ? activeAcc[accKey] : (n.keyAccMap[letter] || 0);
      parsed.core = (diff !== curDiff ? accDiffToPrefix(diff) : '') + diatonicToAbcBase(d);
    }
    const newText = rebuildNoteSlice(parsed);
    return applyEdits(abcText, [{ start: n.startChar, end: n.endChar, text: newText }]);
  }

  function findTiedChainIndices(analysis, noteIdx) {
    const start = analysis.notes[noteIdx];
    if (!start) return [noteIdx];
    const indices = [noteIdx];
    let cur = start, curIdx = noteIdx;
    while (cur && cur.pitches[0] && cur.pitches[0].endTie && curIdx > 0) {
      let prevIdx = curIdx - 1;
      while (prevIdx >= 0 && analysis.notes[prevIdx].voiceIdx !== start.voiceIdx) prevIdx--;
      if (prevIdx < 0) break;
      const prev = analysis.notes[prevIdx];
      if (prev.pitches[0] && prev.pitches[0].startTie) { indices.unshift(prevIdx); cur = prev; curIdx = prevIdx; }
      else break;
    }
    cur = start; curIdx = noteIdx;
    while (cur && cur.pitches[0] && cur.pitches[0].startTie) {
      let nextIdx = curIdx + 1;
      while (nextIdx < analysis.notes.length && analysis.notes[nextIdx].voiceIdx !== start.voiceIdx) nextIdx++;
      if (nextIdx >= analysis.notes.length) break;
      const next = analysis.notes[nextIdx];
      if (next.pitches[0] && next.pitches[0].endTie) { indices.push(nextIdx); cur = next; curIdx = nextIdx; }
      else break;
    }
    return indices;
  }

  function changePitchInAbc(abcText, analysis, noteIdx, dir, chromatic, explicitAcc) {
    const target = analysis.notes[noteIdx];
    if (!target || target.isRest) return { ok: false, abcText };

    const chain = findTiedChainIndices(analysis, noteIdx);
    const edits = [];

    for (const idx of chain) {
      const n = analysis.notes[idx];
      const activeAcc = computeBarActiveAccBeforeNote(analysis, idx);
      const activeBefore = computeBarActiveAccBeforeNote(analysis, idx);
      const parsed = parseNoteSlice(n.rawSlice);
      const newPitchesCore = n.pitches.map(p => {
        const oldOct = Math.floor(p.diatonic / 7);
        const oldLi = ((p.diatonic % 7) + 7) % 7;
        const oldLetter = LETTERS[oldLi];

        let newD = p.diatonic;
        let newMidi = p.midi;
        if (explicitAcc) newMidi = diatonicToMidi(p.diatonic, n.keyStr, explicitAcc, n.keyAccMap);
        else if (chromatic) newMidi = p.midi + dir;
        else { newD = p.diatonic + dir; newMidi = diatonicToMidi(newD, n.keyStr, null, n.keyAccMap); }

        const oct = Math.floor(newD / 7);
        const li = ((newD % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const desiredDiff = newMidi - nat;
        const accKey = `${letter}_${oct}`;
        const curDiff = (activeAcc[accKey] !== undefined) ? activeAcc[accKey] : (n.keyAccMap[letter] || 0);
        const accPrefix = (desiredDiff !== curDiff) ? accDiffToPrefix(desiredDiff) : '';
        activeAcc[accKey] = desiredDiff;

        updateLaterSamePitchInBar(analysis, idx + 1, n.voiceIdx, n.barIdx, letter, oct, { ...activeAcc }, edits);
        if (oldLetter !== letter || oldOct !== oct) {
          updateLaterSamePitchInBar(analysis, idx + 1, n.voiceIdx, n.barIdx, oldLetter, oldOct, { ...activeBefore }, edits);
        }
        return accPrefix + diatonicToAbcBase(newD);
      });

      parsed.core = n.isChord ? `[${newPitchesCore.join('')}]` : newPitchesCore[0];
      edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) });
    }

    return applyEdits(abcText, edits);
  }

  function changeDurationInAbc(abcText, analysis, noteIdx, newDurWhole, ABCJS) {
    let n = analysis.notes[noteIdx];
    if (!n) return { ok: false, abcText };
    if (n.inTuplet) {
      return { ok: false, abcText, message: T('Δεν αλλάζει η διάρκεια μεμονωμένης νότας μέσα σε ομάδα (π.χ. τρίηχο).') };
    }
    if (ABCJS) {
      const exp = expandBrokenRhythmIfNeeded(abcText, ABCJS, noteIdx);
      if (exp.changed) { abcText = exp.abcText; analysis = exp.analysis; n = analysis.notes[noteIdx]; }
    }
    const parsed = parseNoteSlice(n.rawSlice);
    const lenStr = wholeToAbcLen(newDurWhole, n.unitWhole);
    if (lenStr === null) return { ok: false, abcText, message: T('Η διάρκεια δεν μπορεί να γραφτεί στο ABC.') };
    parsed.len = lenStr;
    parsed.broken = '';
    return applyEdits(abcText, [{ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) }]);
  }

  function deleteNoteInAbc(abcText, analysis, noteIdx, ABCJS) {
    let n = analysis.notes[noteIdx];
    if (!n) return { ok: false, abcText };

    if (n.inTuplet) {
      const edits = [];
      if (!n.isRest && n.pitches.length > 0) {
        const activeBefore = computeBarActiveAccBeforeNote(analysis, noteIdx);
        n.pitches.forEach(p => {
          const oct = Math.floor(p.diatonic / 7);
          const li = ((p.diatonic % 7) + 7) % 7;
          updateLaterSamePitchInBar(analysis, noteIdx + 1, n.voiceIdx, n.barIdx, LETTERS[li], oct, { ...activeBefore }, edits);
        });
      }
      const parsed = parseNoteSlice(n.rawSlice);
      parsed.core = 'z';
      edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) });
      return applyEdits(abcText, edits);
    }

    if (ABCJS) {
      const exp = expandBrokenRhythmIfNeeded(abcText, ABCJS, noteIdx);
      if (exp.changed) { abcText = exp.abcText; analysis = exp.analysis; n = analysis.notes[noteIdx]; }
    }

    const edits = [];
    if (!n.isRest && n.pitches.length > 0) {
      const activeBefore = computeBarActiveAccBeforeNote(analysis, noteIdx);
      n.pitches.forEach(p => {
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        updateLaterSamePitchInBar(analysis, noteIdx + 1, n.voiceIdx, n.barIdx, LETTERS[li], oct, { ...activeBefore }, edits);
      });
    }

    const parsed = parseNoteSlice(n.rawSlice);
    const keepSlurs = (parsed.prefix.match(/\(/g) || []).join('') + (parsed.suffix.match(/\)/g) || []).join('');
    edits.push({ start: n.startChar, end: n.endChar, text: keepSlurs.replace('()', '') });
    const res = applyEdits(abcText, edits);
    if (!res.ok) return res;

    let nextText = res.abcText;
    if (!n.isRest && n.hasLyric) {
      const sylIdx = analysis.notes.filter(x => x.voiceIdx === n.voiceIdx && x.line === n.line && !x.isRest && x.idx < n.idx).length;
      nextText = updateLyricsForLine(nextText, n.line, sylIdx, 'delete');
    }
    return { ok: true, abcText: nextText };
  }

  function setChordSymbolInAbc(abcText, analysis, noteIdx, chordStr) {
    const n = analysis.notes[noteIdx];
    if (!n) return { ok: false, abcText };
    const parsed = parseNoteSlice(n.rawSlice);
    // Φεύγει η παλιά συγχορδία. Οι σημειώσεις κειμένου ("^…", "_…", "<…", ">…", "@…") μένουν.
    const cleanedPrefix = parsed.prefix.replace(/"([^"]*)"/g, (full, inner) => (/^[\^_<>@]/.test(inner) ? full : ''));
    chordStr = String(chordStr || '').replace(/["\r\n]/g, '').trim();
    parsed.prefix = (chordStr ? `"${chordStr}"` : '') + cleanedPrefix;
    return applyEdits(abcText, [{ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) }]);
  }

  function insertBarSymbolInAbc(abcText, analysis, noteIdx, symbolType) {
    const n = (typeof noteIdx === 'number' && noteIdx >= 0 && noteIdx < analysis.notes.length)
      ? analysis.notes[noteIdx]
      : analysis.notes[analysis.notes.length - 1];
    if (!n) return { ok: false, abcText };

    if (symbolType === 'bar') {
      const nextCh = abcText[n.endChar] || '';
      const barTok = (nextCh === '|' || nextCh === ':' || nextCh === '[') ? ' | ' : ' |';
      return applyEdits(abcText, [{ start: n.endChar, end: n.endChar, text: barTok }]);
    }

    if (symbolType === 'start') {
      const before = abcText.slice(Math.max(0, n.startChar - 16), n.startChar);
      const bm = /(\s*)(:\||\|+)\s*$/.exec(before);
      if (bm) {
        const repStart = n.startChar - bm[0].length;
        const tok = bm[2] === ':|' ? ':: ' : '|: ';
        return applyEdits(abcText, [{ start: repStart, end: n.startChar, text: bm[1] + tok }]);
      }
      return applyEdits(abcText, [{ start: n.startChar, end: n.startChar, text: '|: ' }]);
    }

    if (symbolType === 'end') {
      const after = abcText.slice(n.endChar, Math.min(abcText.length, n.endChar + 16));
      const am = /^\s*(\|:|\|+)(\s*)/.exec(after);
      if (am) {
        const repEnd = n.endChar + am[0].length;
        const tok = am[1] === '|:' ? ' ::' : ' :|';
        return applyEdits(abcText, [{ start: n.endChar, end: repEnd, text: tok + (am[2] || ' ') }]);
      }
      return applyEdits(abcText, [{ start: n.endChar, end: n.endChar, text: ' :| ' }]);
    }

    if (symbolType === 'vend') {
      const barNotes = analysis.notes.filter(x => x.voiceIdx === n.voiceIdx && x.barIdx === n.barIdx);
      const lastN = barNotes[barNotes.length - 1] || n;
      const after = abcText.slice(lastN.endChar, Math.min(abcText.length, lastN.endChar + 24));
      const alreadyClosed = /^\s*(\|\||\|\]|:\|)/.exec(after);
      if (alreadyClosed) return { ok: true, abcText };
      const singleBar = /^\s*(\|)(?!\||:|])/.exec(after);
      if (singleBar) {
        const bStart = lastN.endChar + singleBar[0].indexOf('|');
        return applyEdits(abcText, [{ start: bStart, end: bStart + 1, text: '||' }]);
      }
      return applyEdits(abcText, [{ start: lastN.endChar, end: lastN.endChar, text: ' ||' }]);
    }

    if (symbolType === 'v1' || symbolType === 'v2') {
      const tag = symbolType === 'v1' ? '[1 ' : '[2 ';
      const edits = [];
      const before = abcText.slice(Math.max(0, n.startChar - 16), n.startChar);
      const bm = /(:\||\|:|\|+)\s*$/.exec(before);
      if (bm) {
        const barEnd = n.startChar - bm[0].length + bm[1].length;
        edits.push({ start: barEnd, end: n.startChar, text: tag });
      } else {
        edits.push({ start: n.startChar, end: n.startChar, text: tag });
      }
      if (symbolType === 'v2') {
        const hasNextBar = analysis.bars.some(b => b.voiceIdx === n.voiceIdx && b.barIdx > n.barIdx);
        if (hasNextBar) {
          const barNotes = analysis.notes.filter(x => x.voiceIdx === n.voiceIdx && x.barIdx === n.barIdx);
          const lastN = barNotes[barNotes.length - 1] || n;
          const after = abcText.slice(lastN.endChar, Math.min(abcText.length, lastN.endChar + 24));
          const singleBar = /^\s*(\|)(?!\||:|])/.exec(after);
          if (singleBar) {
            const bStart = lastN.endChar + singleBar[0].indexOf('|');
            edits.push({ start: bStart, end: bStart + 1, text: '||' });
          }
        }
      }
      return applyEdits(abcText, edits);
    }

    if (symbolType.startsWith('[P:')) {
      return applyEdits(abcText, [{ start: n.startChar, end: n.startChar, text: `${symbolType} ` }]);
    }
    return { ok: false, abcText };
  }

  // A4.5 & A4.9: Safe rebar — preserves w:, %, %%, recalculates accidentals in new bars, updates w: | & _
  function rebarFromBar(abcText, analysis, startBarIdx, pickupWhole = 0) {
    const uneven = analysis.unevenBars[0];
    const bIdx = typeof startBarIdx === 'number' ? startBarIdx : (uneven ? uneven.barIdx : 0);
    const voiceIdx = uneven ? uneven.voiceIdx : 0;
    const meterWhole = (analysis.voicesMeta[voiceIdx] && analysis.voicesMeta[voiceIdx].meterWhole) || getMeterWhole(analysis.hdr.meter);
    if (meterWhole === Infinity) return { ok: false, abcText };

    const segNotes = [];
    const baseKeyStr = (analysis.notes.find(n => n.voiceIdx === voiceIdx && n.barIdx === bIdx) || {}).keyStr;
    for (const n of analysis.notes) {
      if (n.voiceIdx !== voiceIdx || n.barIdx < bIdx) continue;
      if (baseKeyStr !== undefined && n.keyStr !== baseKeyStr) break;
      const barObj = analysis.bars.find(b => b.voiceIdx === voiceIdx && b.barIdx === n.barIdx);
      if (n.barIdx > bIdx && barObj && barObj.hasRepeatOrPart) break;
      segNotes.push(n);
    }
    if (segNotes.length === 0) return { ok: false, abcText };

    const edits = [];
    let newBarIdx = bIdx;
    let barWhole = 0;
    let barAcc = {};

    const formatPitchesForBar = (n, parsed, curBarAcc) => {
      if (n.isRest || !n.pitches.length) return parsed.core;
      const tokens = n.isChord ? splitChordCore(parsed.core) : [parsed.core];
      const outTokens = n.pitches.map((p, pi) => {
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const desiredDiff = p.midi - nat;
        const accKey = `${letter}_${oct}`;
        const curDiff = (curBarAcc[accKey] !== undefined) ? curBarAcc[accKey] : (n.keyAccMap[letter] || 0);
        curBarAcc[accKey] = desiredDiff;
        const base = diatonicToAbcBase(p.diatonic);
        return (desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '') + base;
      });
      return n.isChord ? `[${outTokens.join('')}]` : outTokens[0];
    };

    // Track lyric adjustments per music line (tie-splits add _ and bar crossings adjust |)
    const barEndNoteIdxOnLine = {};

    for (let i = 0; i < segNotes.length; i++) {
      const n = segNotes[i];
      const cap = (newBarIdx === 0 && pickupWhole > 0) ? pickupWhole : meterWhole;

      if (i > 0) {
        const prev = segNotes[i - 1];
        const gap = abcText.slice(prev.endChar, n.startChar);
        if (gap.includes('|') && !/w\s*:/.test(gap) && !/^%/.test(gap)) {
          const cleanedGap = gap.replace(/\|+/g, ' ').replace(/ {2,}/g, ' ');
          if (cleanedGap !== gap) edits.push({ start: prev.endChar, end: n.startChar, text: cleanedGap });
        }
      }

      if (barWhole + n.actualWhole <= cap + 0.002) {
        const p = parseNoteSlice(n.rawSlice);
        const newCore = formatPitchesForBar(n, p, barAcc);
        if (newCore !== p.core) {
          p.core = newCore;
          edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(p) });
        }
        barWhole += n.actualWhole;
        if (Math.abs(barWhole - cap) < 0.002 && i < segNotes.length - 1) {
          edits.push({ start: n.endChar, end: n.endChar, text: ' | ' });
          if (!barEndNoteIdxOnLine[n.line]) barEndNoteIdxOnLine[n.line] = [];
          barEndNoteIdxOnLine[n.line].push(n.idx);
          newBarIdx++;
          barWhole = 0;
          barAcc = {};
        }
      } else if (!n.inTuplet && !n.isChord && n.pitches.length <= 1) {
        const space = cap - barWhole;
        const rem = n.actualWhole - space;
        const s1Parts = splitValidWholeDurs(space, n.unitWhole);
        const s2Parts = splitValidWholeDurs(rem, n.unitWhole);
        if (!s1Parts || !s2Parts) {
          return { ok: false, abcText, message: T('Η διάρκεια δεν μπορεί να γραφτεί στο ABC.') };
        }
        const p = parseNoteSlice(n.rawSlice);
        const core1 = formatPitchesForBar(n, p, barAcc);
        const str1 = s1Parts.map((d, ci) => `${ci === 0 ? core1 : core1.replace(/^[\^_=]+/, '')}${wholeToAbcLen(d, n.unitWhole)}${n.isRest ? '' : '-'}`).join('');

        newBarIdx++;
        barAcc = {};
        // B0.1: Tied continuation in new bar has NO accidental prefix and does NOT set barAcc
        const core2 = n.isRest ? 'z' : diatonicToAbcBase(n.pitches[0].diatonic);
        const str2 = s2Parts.map((d, ci) => `${core2}${wholeToAbcLen(d, n.unitWhole)}${(!n.isRest && ci < s2Parts.length - 1) ? '-' : ''}`).join('');

        edits.push({ start: n.startChar, end: n.endChar, text: `${p.leading}${p.prefix}${str1} | ${str2}${p.tie}${p.suffix}` });
        barWhole = rem % meterWhole;
        if (Math.abs(barWhole - meterWhole) < 0.002) { barWhole = 0; newBarIdx++; barAcc = {}; }
      } else {
        return { ok: false, abcText, message: T('Μη ασφαλές μοίρασμα μέτρου πάνω σε ομάδα ή συγχορδία.') };
      }
    }

    const res = applyEdits(abcText, edits);
    if (!res.ok) return { ok: false, abcText, message: T('Αδυναμία μοιράσματος μέτρων.') };

    // A4.9: Re-align | inside w: lines to match new bar boundaries
    const outLines = res.abcText.split('\n');
    const lineNotesBefore = {};
    let lNo = 0;
    for (let li = 0; li < outLines.length; li++) {
      if (/^\s*w\s*:/.test(outLines[li]) && li > 0) {
        const musicLine = outLines[li - 1];
        const barCounts = [];
        let cnt = 0;
        const barSegs = musicLine.split('|');
        barSegs.forEach((seg, si) => {
          const noteMatches = seg.match(/(?:\[[A-Ga-g][^\]]*\]|[\^_=]*[A-Ga-g][,']*)/g) || [];
          cnt += noteMatches.length;
          if (si < barSegs.length - 1) barCounts.push(cnt);
        });
        const colonPos = outLines[li].indexOf(':');
        const head = outLines[li].slice(0, colonPos + 1);
        const body = outLines[li].slice(colonPos + 1);
        if (body.includes('|')) {
          const syls = tokenizeLyricBody(body, false).map(t => t.text);
          const rebuilt = [];
          let bPtr = 0;
          syls.forEach((s, idx) => {
            rebuilt.push(s);
            while (bPtr < barCounts.length && idx + 1 === barCounts[bPtr]) {
              rebuilt.push('|');
              bPtr++;
            }
          });
          outLines[li] = `${head} ${rebuilt.join(' ')}`;
        }
      }
    }
    return { ok: true, abcText: outLines.join('\n') };
  }

  function updateHeaderInAbc(abcText, field, value) {
    const lines = String(abcText || '').replace(/\r\n/g, '\n').split('\n');
    const findTag = (tag) => lines.findIndex(l => new RegExp(`^\\s*${tag}\\s*:`).test(l));
    const kIdx = findTag('K');

    if (field === 'title') {
      const idx = findTag('T');
      if (idx >= 0) lines[idx] = `T:${value}`;
      else lines.splice(Math.max(1, findTag('X') + 1), 0, `T:${value}`);
    } else if (field === 'composer') {
      const idx = findTag('C');
      const v = String(value || '').trim();
      if (idx >= 0) {
        if (v) lines[idx] = `C:${v}`;
        else lines.splice(idx, 1);
      } else if (v) {
        const tIdx = findTag('T');
        lines.splice(tIdx >= 0 ? tIdx + 1 : Math.max(1, findTag('X') + 1), 0, `C:${v}`);
      }
    } else if (field === 'meter') {
      const idx = findTag('M');
      // Χωρίς L: η μονάδα βγαίνει από το μέτρο. Τη γράφουμε, αλλιώς αλλάζουν όλες οι διάρκειες.
      const lIdx = findTag('L');
      if (lIdx < 0 || (kIdx >= 0 && lIdx > kIdx)) {
        const unit = m => { const w = getMeterWhole(m); return w !== Infinity && w < 0.75 ? '1/16' : '1/8'; };
        const old = unit(idx >= 0 ? lines[idx].replace(/^\s*M\s*:/, '').replace(/%.*$/, '').trim() : '4/4');
        if (old !== unit(value)) {
          lines.splice(idx >= 0 ? idx + 1 : (kIdx >= 0 ? kIdx : lines.length), 0, `L:${old}`);
        }
      }
      if (idx >= 0) lines[idx] = `M:${value}`;
      else lines.splice(kIdx >= 0 ? kIdx : lines.length, 0, `M:${value}`);
    } else if (field === 'tempo') {
      const idx = findTag('Q');
      if (idx >= 0) {
        // Το μενού δείχνει ♩, άρα γράφεται πάντα σε τέταρτα. Λέξεις όπως "Allegro" μένουν.
        const words = lines[idx].match(/"[^"]*"/g) || [];
        lines[idx] = `Q:${words.length ? words.join(' ') + ' ' : ''}1/4=${value}`;
      } else {
        lines.splice(kIdx >= 0 ? kIdx : lines.length, 0, `Q:1/4=${value}`);
      }
    } else if (field === 'clef') {
      if (kIdx >= 0) {
        const cleaned = lines[kIdx].replace(/\s+clef=\S+/gi, '').trimEnd();
        const clefPart = value && value !== 'treble' ? ` clef=${value}` : '';
        lines[kIdx] = cleaned + clefPart;
      }
    }
    return lines.join('\n');
  }

  // A3.7: Replace entire key spec (tonic, mode, exp, accidentals) keeping only params (clef=, octave=, transpose=); apply to ALL voices
  function changeKeyPreservingSoundInAbc(abcText, analysis, newKeyStr) {
    const lines = String(abcText || '').split('\n');
    const kIdx = lines.findIndex(l => /^\s*K\s*:/.test(l));
    const newKeyMap = getKeyAccMap(newKeyStr, null);

    if (kIdx >= 0) {
      const paramM = /\s+((?:clef|octave|transpose|stafflines|middle|cue|perc)=.*|%.*)$/i.exec(lines[kIdx]);
      const params = paramM ? ' ' + paramM[1].trim() : '';
      lines[kIdx] = `K:${newKeyStr || 'none'}${params}`;
      // If multi-voice tune has explicit initial [K:<oldKey>] at the start of V:2.. voices, keep them synced
      const oldInitialKey = analysis && analysis.hdr ? analysis.hdr.initialKeyStr : '';
      if (oldInitialKey) {
        const seenV = new Set();
        for (let li = kIdx + 1; li < lines.length; li++) {
          const vm = /^\s*V\s*:\s*(\S+)/i.exec(lines[li]);
          if (vm) {
            const vid = vm[1].toUpperCase();
            if (!seenV.has(vid)) {
              seenV.add(vid);
              if (seenV.size > 1 && li + 1 < lines.length) {
                const escOld = oldInitialKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                lines[li + 1] = lines[li + 1].replace(new RegExp(`^(\\s*)\\[K\\s*:\\s*${escOld}\\s*\\]`, 'i'), `$1[K:${newKeyStr || 'none'}]`);
              }
            }
          }
        }
      }
    } else {
      lines.unshift(`K:${newKeyStr || 'none'}`);
    }
    const textWithNewKey = lines.join('\n');
    const shift = textWithNewKey.length - abcText.length;

    const edits = [];
    const changedNoteChars = [];
    const perVoiceState = {};

    for (const n of analysis.notes) {
      if (n.afterMidTuneKeyChange) continue;
      if (!perVoiceState[n.voiceIdx]) perVoiceState[n.voiceIdx] = { bar: -1, activeAcc: {} };
      const pvs = perVoiceState[n.voiceIdx];
      if (n.barIdx !== pvs.bar) { pvs.bar = n.barIdx; pvs.activeAcc = {}; }
      if (n.isRest) continue;

      const parsed = parseNoteSlice(n.rawSlice);
      let noteChanged = false;

      // Also preserve grace notes {B} inside prefix
      if (parsed.prefix.includes('{')) {
        parsed.prefix = parsed.prefix.replace(/\{([^}]+)\}/g, (full, inner) => {
          const newInner = inner.replace(/([\^_=]*)([A-Ga-g])([,']*)/g, (_gm, oldAcc, ltr, octMarks) => {
            const up = ltr.toUpperCase();
            const li = LETTERS.indexOf(up);
            let oct = ltr === up ? 4 : 5;
            for (const ch of octMarks) { if (ch === ',') oct--; else if (ch === "'") oct++; }
            const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
            let origDiff = (n.keyAccMap[up] || 0);
            if (oldAcc === '^') origDiff = 1;
            else if (oldAcc === '^^') origDiff = 2;
            else if (oldAcc === '_') origDiff = -1;
            else if (oldAcc === '__') origDiff = -2;
            else if (oldAcc === '=') origDiff = 0;
            const accKey = `${up}_${oct}`;
            const curDiff = (pvs.activeAcc[accKey] !== undefined) ? pvs.activeAcc[accKey] : (newKeyMap[up] || 0);
            const needed = (origDiff !== curDiff) ? accDiffToPrefix(origDiff) : '';
            pvs.activeAcc[accKey] = origDiff;
            if (needed !== oldAcc) noteChanged = true;
            return needed + ltr + octMarks;
          });
          return `{${newInner}}`;
        });
      }

      const newCores = n.pitches.map(p => {
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const desiredDiff = p.midi - nat;
        const accKey = `${letter}_${oct}`;
        const curDiff = (pvs.activeAcc[accKey] !== undefined) ? pvs.activeAcc[accKey] : (newKeyMap[letter] || 0);
        const neededPrefix = (desiredDiff !== curDiff) ? accDiffToPrefix(desiredDiff) : '';
        pvs.activeAcc[accKey] = desiredDiff;

        const oldPrefixMatch = /^([\^_=]*)/.exec(p.name || '');
        const oldPrefix = oldPrefixMatch ? oldPrefixMatch[1] : '';
        if (neededPrefix !== oldPrefix) noteChanged = true;
        return neededPrefix + diatonicToAbcBase(p.diatonic);
      });

      if (noteChanged) {
        parsed.core = n.isChord ? `[${newCores.join('')}]` : newCores[0];
        const start = n.startChar + shift;
        const end = n.endChar + shift;
        edits.push({ start, end, text: rebuildNoteSlice(parsed) });
        changedNoteChars.push(start);
      }
    }

    const res = applyEdits(textWithNewKey, edits);
    return {
      abcText: res.abcText,
      changedCount: edits.length,
      changedNoteChars
    };
  }

  // Multi-note copy, delete, paste (Item 4)
  function copyNotesRangeInAbc(abcText, analysis, noteIndices) {
    if (!analysis || !noteIndices || noteIndices.length === 0) return { items: [], abcClipboard: '' };
    const sorted = [...new Set(noteIndices)].sort((a, b) => a - b);
    const first = analysis.notes[sorted[0]];
    if (!first) return { items: [], abcClipboard: '' };
    const vIdx = first.voiceIdx;
    const items = [];
    const clipParts = [];
    for (const idx of sorted) {
      const n = analysis.notes[idx];
      if (!n || n.voiceIdx !== vIdx) continue;
      items.push({
        isRest: n.isRest,
        isChord: n.isChord,
        durationWhole: n.durationWhole,
        chord: n.chord || '',
        pitches: (n.pitches || []).map(p => ({ midi: p.midi, diatonic: p.diatonic }))
      });
      clipParts.push(abcText.slice(n.startChar, n.endChar).trim());
    }
    return { items, abcClipboard: clipParts.join(' ') };
  }

  function deleteNotesRangeInAbc(abcText, analysis, noteIndices, ABCJS) {
    if (!analysis || !noteIndices || noteIndices.length === 0) return { ok: false, abcText };
    const sorted = [...new Set(noteIndices)].sort((a, b) => a - b);
    if (sorted.length === 1) return deleteNoteInAbc(abcText, analysis, sorted[0], ABCJS);
    const first = analysis.notes[sorted[0]];
    if (!first) return { ok: false, abcText };
    const vIdx = first.voiceIdx;
    const delSet = new Set(sorted.filter(i => analysis.notes[i] && analysis.notes[i].voiceIdx === vIdx));
    const edits = [];
    const affectedBars = new Set();

    for (const idx of sorted) {
      if (!delSet.has(idx)) continue;
      const n = analysis.notes[idx];
      affectedBars.add(n.barIdx);
      if (n.inTuplet) {
        const parsed = parseNoteSlice(n.rawSlice);
        parsed.core = 'z';
        edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) });
      } else {
        edits.push({ start: n.startChar, end: n.endChar, text: '' });
      }
    }

    // Recalculate accidentals for surviving notes in affected bars so sound never changes
    for (const barIdx of affectedBars) {
      const barNotes = analysis.notes.filter(x => x.voiceIdx === vIdx && x.barIdx === barIdx && !delSet.has(x.idx));
      const accMap = {};
      for (const bn of barNotes) {
        if (bn.isRest || !bn.pitches.length) continue;
        const parsed = parseNoteSlice(bn.rawSlice);
        const tokens = bn.isChord ? splitChordCore(parsed.core) : [parsed.core];
        let changed = false;
        const newToks = bn.pitches.map((p, pi) => {
          const oct = Math.floor(p.diatonic / 7);
          const li = ((p.diatonic % 7) + 7) % 7;
          const letter = LETTERS[li];
          const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
          const diff = p.midi - nat;
          const accKey = `${letter}_${oct}`;
          const curDiff = (accMap[accKey] !== undefined) ? accMap[accKey] : (bn.keyAccMap[letter] || 0);
          const prefix = diff !== curDiff ? accDiffToPrefix(diff) : '';
          accMap[accKey] = diff;
          const desired = prefix + diatonicToAbcBase(p.diatonic);
          if ((tokens[pi] || '').replace(/[=^_]/g, '') !== desired.replace(/[=^_]/g, '') || tokens[pi] !== desired) changed = true;
          return desired;
        });
        if (changed) {
          parsed.core = bn.isChord ? `[${newToks.join('')}]` : newToks[0];
          edits.push({ start: bn.startChar, end: bn.endChar, text: rebuildNoteSlice(parsed) });
        }
      }
    }

    const res = applyEdits(abcText, edits);
    return res.ok ? { ok: true, abcText: res.abcText } : res;
  }

  function pasteNotesInAbc(abcText, analysis, afterNoteIdx, voiceIdx, items) {
    if (!analysis || !items || items.length === 0) return { ok: false, abcText };
    const vIdx = typeof voiceIdx === 'number' ? voiceIdx : 0;
    const vMeta = analysis.voicesMeta[vIdx] || analysis.voicesMeta[0] || { unitWhole: analysis.hdr.unitWhole, keyStr: analysis.hdr.keyLine, keyAccMap: getKeyAccMap(analysis.hdr.keyLine, null) };
    const unitWhole = vMeta.unitWhole || analysis.hdr.unitWhole || 0.125;
    const voiceNotes = analysis.notes.filter(n => n.voiceIdx === vIdx);

    let refNote = (afterNoteIdx >= 0 && analysis.notes[afterNoteIdx] && analysis.notes[afterNoteIdx].voiceIdx === vIdx)
      ? analysis.notes[afterNoteIdx]
      : (voiceNotes.length > 0 ? voiceNotes[voiceNotes.length - 1] : null);
    let targetBarIdx = refNote ? refNote.barIdx : 0;
    const keyStr = refNote ? refNote.keyStr : (vMeta.keyStr || analysis.hdr.keyLine || 'C');
    const keyAccMap = refNote ? refNote.keyAccMap : (vMeta.keyAccMap || getKeyAccMap(keyStr, null));
    const atEnd = !refNote || (voiceNotes.length > 0 && refNote.idx === voiceNotes[voiceNotes.length - 1].idx);
    let insertPos = refNote ? refNote.endChar : abcText.length;
    let opensNewBar = false;
    if (atEnd && refNote) {
      const posInfo = resolveAfterNoteInsertPos(abcText, refNote);
      insertPos = posInfo.insertPos;
      opensNewBar = posInfo.crossedPlainBar;
    }

    const runningAcc = opensNewBar ? {} : computeBarActiveAccBeforeNote(analysis, refNote ? refNote.idx : -1, vIdx, targetBarIdx);
    if (!opensNewBar && refNote && !refNote.isRest) {
      for (const p of refNote.pitches) {
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        runningAcc[`${letter}_${oct}`] = p.midi - nat;
      }
    }

    const outTokens = [];
    for (const it of items) {
      const lenStr = wholeToAbcLen(it.durationWhole, unitWhole);
      const safeLen = lenStr !== null ? lenStr : wholeToAbcLen(0.25, unitWhole) || '2';
      const chordPrefix = it.chord ? `"${it.chord}"` : '';
      if (it.isRest || !it.pitches || it.pitches.length === 0) {
        outTokens.push(`${chordPrefix}z${safeLen}`);
      } else {
        const pitchStrs = it.pitches.map(p => {
          const d = typeof p.diatonic === 'number' ? p.diatonic : midiToClosestDiatonic(p.midi, keyStr, keyAccMap);
          const oct = Math.floor(d / 7);
          const li = ((d % 7) + 7) % 7;
          const letter = LETTERS[li];
          const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
          const diff = p.midi - nat;
          const accKey = `${letter}_${oct}`;
          const curDiff = (runningAcc[accKey] !== undefined) ? runningAcc[accKey] : (keyAccMap[letter] || 0);
          const prefix = diff !== curDiff ? accDiffToPrefix(diff) : '';
          runningAcc[accKey] = diff;
          return prefix + diatonicToAbcBase(d);
        });
        const core = pitchStrs.length > 1 ? `[${pitchStrs.join('')}]` : pitchStrs[0];
        outTokens.push(`${chordPrefix}${core}${safeLen}`);
      }
    }

    const leadSp = (insertPos > 0 && abcText[insertPos - 1] !== ' ' && abcText[insertPos - 1] !== '\n') ? ' ' : '';
    const edits = [{ start: insertPos, end: insertPos, text: `${leadSp}${outTokens.join(' ')}${atEnd ? '' : ' '}` }];

    // Preserve sound of later notes in the same bar
    if (!atEnd && refNote) {
      const laterNotes = analysis.notes.filter(n => n.voiceIdx === vIdx && n.barIdx === targetBarIdx && n.idx > refNote.idx);
      const checkAcc = { ...runningAcc };
      for (const ln of laterNotes) {
        if (ln.isRest || !ln.pitches.length) continue;
        const parsed = parseNoteSlice(ln.rawSlice);
        const tokens = ln.isChord ? splitChordCore(parsed.core) : [parsed.core];
        let changed = false;
        const newToks = ln.pitches.map((p, pi) => {
          const oct = Math.floor(p.diatonic / 7);
          const li = ((p.diatonic % 7) + 7) % 7;
          const letter = LETTERS[li];
          const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
          const diff = p.midi - nat;
          const accKey = `${letter}_${oct}`;
          const curDiff = (checkAcc[accKey] !== undefined) ? checkAcc[accKey] : (ln.keyAccMap[letter] || 0);
          const prefix = diff !== curDiff ? accDiffToPrefix(diff) : '';
          checkAcc[accKey] = diff;
          const desired = prefix + diatonicToAbcBase(p.diatonic);
          if (tokens[pi] !== desired) changed = true;
          return desired;
        });
        if (changed) {
          parsed.core = ln.isChord ? `[${newToks.join('')}]` : newToks[0];
          edits.push({ start: ln.startChar, end: ln.endChar, text: rebuildNoteSlice(parsed) });
        }
      }
    }

    const res = applyEdits(abcText, edits);
    return res.ok ? { ok: true, abcText: res.abcText, pastedCount: items.length } : res;
  }

  // Item 1: Convert grand piano (2 staves) back to a single staff with newClef
  function convertGrandToSingleStaff(abcText, newClef) {
    const lines = String(abcText || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let activeVoice = '1';
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*%%score\b/i.test(ln)) continue;
      const vHeader = /^\s*V\s*:\s*(\S+)/i.exec(ln);
      if (vHeader) {
        activeVoice = vHeader[1];
        continue;
      }
      const inlineV = /^\s*\[V\s*:\s*([^\]]+)\]\s*(.*)$/i.exec(ln);
      if (inlineV) {
        const vid = inlineV[1].trim();
        if (vid === '1' || vid.toUpperCase() === 'R') {
          if (inlineV[2].trim()) out.push(inlineV[2]);
        }
        continue;
      }
      if (activeVoice !== '1' && activeVoice.toUpperCase() !== 'R') continue;
      out.push(ln);
    }
    return updateHeaderInAbc(out.join('\n'), 'clef', newClef);
  }

  // Item 4: Chromatic +/-1 semitone shift for a group of notes (single undo, key-aware spelling, preserves outside notes)
  function changePitchRangeInAbc(abcText, analysis, noteIndices, semitoneDir) {
    if (!analysis || !noteIndices || noteIndices.length === 0) return { ok: false, abcText };
    const sorted = [...new Set(noteIndices)].sort((a, b) => a - b);
    const first = analysis.notes[sorted[0]];
    if (!first) return { ok: false, abcText };
    const vIdx = first.voiceIdx;
    const selSet = new Set(sorted.filter(i => analysis.notes[i] && analysis.notes[i].voiceIdx === vIdx));
    // Expand tied chains (forward & backward) so tied notes like ^F4- | F4 shift together
    const voiceNotesAll = analysis.notes.filter(x => x.voiceIdx === vIdx);
    const vPosMap = new Map(voiceNotesAll.map((x, vi) => [x.idx, vi]));
    const queue = [...selSet];
    const tiedContinuations = new Set();
    const hasTieOut = (x) => Boolean(x && (x.endTie || /-\s*$/.test(x.rawSlice || '')));
    while (queue.length > 0) {
      const idx = queue.shift();
      const n = analysis.notes[idx];
      const vp = vPosMap.get(idx);
      if (hasTieOut(n) && vp !== undefined && vp + 1 < voiceNotesAll.length) {
        const nxt = voiceNotesAll[vp + 1];
        if (!nxt.isRest && !selSet.has(nxt.idx)) {
          selSet.add(nxt.idx);
          tiedContinuations.add(nxt.idx);
          queue.push(nxt.idx);
        }
      }
      if (vp !== undefined && vp > 0) {
        const prev = voiceNotesAll[vp - 1];
        if (hasTieOut(prev) && !prev.isRest) {
          tiedContinuations.add(idx);
          if (!selSet.has(prev.idx)) {
            selSet.add(prev.idx);
            queue.push(prev.idx);
          }
        }
      }
    }
    const affectedBars = new Set();
    let hasNonRest = false;

    for (const idx of selSet) {
      const n = analysis.notes[idx];
      affectedBars.add(n.barIdx);
      if (!n.isRest && n.pitches.length > 0) {
        hasNonRest = true;
        for (const p of n.pitches) {
          const nextMidi = p.midi + semitoneDir;
          if (nextMidi < 24 || nextMidi > 96) return { ok: false, abcText };
        }
      }
    }
    if (!hasNonRest) return { ok: false, abcText };

    const edits = [];
    for (const barIdx of affectedBars) {
      const barNotes = analysis.notes.filter(x => x.voiceIdx === vIdx && x.barIdx === barIdx);
      const accMap = {};
      for (const bn of barNotes) {
        if (bn.isRest || !bn.pitches.length) continue;
        const inGroup = selSet.has(bn.idx);
        const parsed = parseNoteSlice(bn.rawSlice);
        const tokens = bn.isChord ? splitChordCore(parsed.core) : [parsed.core];
        let changed = false;
        const newToks = bn.pitches.map((p, pi) => {
          const targetMidi = inGroup ? (p.midi + semitoneDir) : p.midi;
          const targetDiat = inGroup ? midiToClosestDiatonic(targetMidi, bn.keyStr, bn.keyAccMap) : p.diatonic;
          const oct = Math.floor(targetDiat / 7);
          const li = ((targetDiat % 7) + 7) % 7;
          const letter = LETTERS[li];
          const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
          const diff = targetMidi - nat;
          const accKey = `${letter}_${oct}`;
          const curDiff = (accMap[accKey] !== undefined) ? accMap[accKey] : (bn.keyAccMap[letter] || 0);
          const prefix = diff !== curDiff ? accDiffToPrefix(diff) : '';
          accMap[accKey] = diff;
          const desired = prefix + diatonicToAbcBase(targetDiat);
          if (tokens[pi] !== desired) changed = true;
          return desired;
        });
        if (changed) {
          parsed.core = bn.isChord ? `[${newToks.join('')}]` : newToks[0];
          edits.push({ start: bn.startChar, end: bn.endChar, text: rebuildNoteSlice(parsed) });
        }
      }
    }
    if (edits.length === 0) return { ok: false, abcText };
    const res = applyEdits(abcText, edits);
    return res.ok ? { ok: true, abcText: res.abcText } : res;
  }

  // Item 2 & 4: Step duration up/down (32nd..whole, preserving dot, single undo, refuses triplets/bounds)
  const DUR_LADDER = [0.03125, 0.0625, 0.125, 0.25, 0.5, 1];
  function getSteppedDuration(durWhole, stepDir) {
    let isDot = false;
    let idx = -1;
    for (let i = 0; i < DUR_LADDER.length; i++) {
      if (Math.abs(durWhole - DUR_LADDER[i]) < 0.002) { idx = i; break; }
      if (Math.abs(durWhole - DUR_LADDER[i] * 1.5) < 0.002) { idx = i; isDot = true; break; }
    }
    if (idx < 0) return null;
    const nextIdx = idx + (stepDir > 0 ? 1 : -1);
    if (nextIdx < 0 || nextIdx >= DUR_LADDER.length) return null;
    return DUR_LADDER[nextIdx] * (isDot ? 1.5 : 1);
  }

  function stepDurationRangeInAbc(abcText, analysis, noteIndices, stepDir, ABCJS) {
    if (!analysis || !noteIndices || noteIndices.length === 0) return { ok: false, abcText };
    const sorted = [...new Set(noteIndices)].sort((a, b) => a - b);
    const original = abcText;
    // c>d → c3/2 d/2 πριν αλλάξει η αξία, αλλιώς το > ξαναπολλαπλασιάζει τη νέα διάρκεια
    if (ABCJS) {
      for (const idx of sorted) {
        const exp = expandBrokenRhythmIfNeeded(abcText, ABCJS, idx);
        if (exp.changed) { abcText = exp.abcText; analysis = exp.analysis; }
      }
    }
    const edits = [];
    for (const idx of sorted) {
      const n = analysis.notes[idx];
      if (!n || n.inTuplet) return { ok: false, abcText: original };
      const target = getSteppedDuration(n.durationWhole, stepDir);
      if (target === null) return { ok: false, abcText: original };
      const lenStr = wholeToAbcLen(target, n.unitWhole);
      if (lenStr === null) return { ok: false, abcText: original };
      const parsed = parseNoteSlice(n.rawSlice);
      parsed.len = lenStr;
      edits.push({ start: n.startChar, end: n.endChar, text: rebuildNoteSlice(parsed) });
    }
    const res = applyEdits(abcText, edits);
    return res.ok ? { ok: true, abcText: res.abcText } : res;
  }

  function validateJoinNotesSelection(abcText, analysis, noteIndices) {
    if (!analysis || !Array.isArray(noteIndices)) {
      return { ok: false, reason: T('Επίλεξε 2 ή περισσότερες συνεχόμενες νότες') };
    }
    const sorted = [...new Set(noteIndices)].filter(i => i >= 0 && i < analysis.notes.length).sort((a, b) => a - b);
    if (sorted.length < 2) {
      return { ok: false, reason: T('Επίλεξε 2 ή περισσότερες συνεχόμενες νότες') };
    }
    const notes = sorted.map(i => analysis.notes[i]);
    const vIdx = notes[0].voiceIdx;
    if (notes.some(n => n.voiceIdx !== vIdx)) {
      return { ok: false, reason: T('Οι νότες πρέπει να είναι στο ίδιο χέρι') };
    }
    const vNotes = analysis.notes.filter(n => n.voiceIdx === vIdx);
    const startVPos = vNotes.findIndex(n => n.idx === sorted[0]);
    if (startVPos < 0 || startVPos + sorted.length > vNotes.length) {
      return { ok: false, reason: T('Οι νότες πρέπει να είναι συνεχόμενες') };
    }
    for (let k = 0; k < sorted.length; k++) {
      if (vNotes[startVPos + k].idx !== sorted[k]) {
        return { ok: false, reason: T('Οι νότες πρέπει να είναι συνεχόμενες') };
      }
    }
    if (notes.some(n => n.isRest || !n.pitches || n.pitches.length === 0)) {
      return { ok: false, reason: T('Δεν γίνεται ένωση όταν υπάρχει παύση') };
    }
    const first = notes[0];
    const last = notes[notes.length - 1];
    if (notes.some(n => n.barIdx !== first.barIdx || n.keyStr !== first.keyStr || n.clef !== first.clef || n.unitWhole !== first.unitWhole)) {
      return { ok: false, reason: T('Δεν γίνεται ένωση πάνω από διαστολή ή αλλαγή μέτρου/τόνου') };
    }
    for (let k = 0; k < notes.length - 1; k++) {
      const between = abcText.slice(notes[k].endChar, notes[k + 1].startChar);
      if (/[|:]|\[[MKLV]\s*:/.test(between)) {
        return { ok: false, reason: T('Δεν γίνεται ένωση πάνω από διαστολή ή αλλαγή μέτρου/τόνου') };
      }
    }
    if (notes.some(n => n.inTuplet)) {
      return { ok: false, reason: T('Δεν γίνεται ένωση σε τρίηχο') };
    }
    if (notes.some(n => n.hasBrokenRhythm || /[<>]/.test(n.rawSlice))) {
      return { ok: false, reason: T('Δεν γίνεται ένωση σε ρυθμό > ή <') };
    }
    if (notes.some(n => /-\s*$/.test(n.rawSlice) || n.pitches.some(p => p.startTie || p.endTie))) {
      return { ok: false, reason: T('Δεν γίνεται ένωση σε δεμένη νότα (σύζευξη)') };
    }
    if (notes.some(n => /\{/.test(n.rawSlice))) {
      return { ok: false, reason: T('Δεν γίνεται ένωση σε αποτζιατούρα') };
    }
    const byMidi = new Map();
    notes.forEach(n => {
      n.pitches.forEach(p => {
        if (!byMidi.has(p.midi)) byMidi.set(p.midi, p);
      });
    });
    const uniquePitches = [...byMidi.values()].sort((a, b) => a.midi - b.midi);
    if (uniquePitches.length < 2) {
      return { ok: false, reason: T('Χρειάζονται τουλάχιστον 2 διαφορετικά ύψη') };
    }
    if (uniquePitches.length > 6) {
      return { ok: false, reason: T('Έως 6 διαφορετικά ύψη ανά συγχορδία') };
    }
    return { ok: true, notes, uniquePitches };
  }

  function parsePrefixTokens(prefixStr) {
    const out = { chordSymbol: '', textAnnots: [], decorations: [], openSlurs: 0, other: [] };
    let s = String(prefixStr || '');
    while (s.length > 0) {
      const qm = /^"([^"]*)"/.exec(s);
      if (qm) {
        const inner = qm[1];
        if (/^[\^_<>@]/.test(inner)) out.textAnnots.push(qm[0]);
        else if (!out.chordSymbol) out.chordSymbol = qm[0];
        s = s.slice(qm[0].length);
        continue;
      }
      const dm = /^(?:![^!]*!|\+[^+]*\+|[.~HLMOPSTuv])/.exec(s);
      if (dm) {
        out.decorations.push(dm[0]);
        s = s.slice(dm[0].length);
        continue;
      }
      const tm = /^\(\d+(?::\d+:\d+)?/.exec(s);
      if (tm) {
        out.other.push(tm[0]);
        s = s.slice(tm[0].length);
        continue;
      }
      if (s[0] === '(') {
        out.openSlurs++;
        s = s.slice(1);
        continue;
      }
      out.other.push(s[0]);
      s = s.slice(1);
    }
    return out;
  }

  function joinNotesToChordInAbc(abcText, analysis, noteIndices, ABCJS) {
    const val = validateJoinNotesSelection(abcText, analysis, noteIndices);
    if (!val.ok) return { ok: false, abcText, message: val.reason };
    const { notes, uniquePitches } = val;
    const first = notes[0];
    const last = notes[notes.length - 1];
    const parsedList = notes.map(n => parseNoteSlice(n.rawSlice));
    const parsed0 = parsedList[0];

    const firstChord = (notes.find(n => n.chord) || {}).chord || '';
    const annots = [];
    const decors = [];
    const others = [];
    let totalOpenSlurs = 0;
    let totalCloseSlurs = 0;
    const otherSuffixParts = [];

    parsedList.forEach(p => {
      const pt = parsePrefixTokens(p.prefix);
      pt.textAnnots.forEach(a => { if (!annots.includes(a)) annots.push(a); });
      pt.decorations.forEach(d => { if (!decors.includes(d)) decors.push(d); });
      pt.other.forEach(o => { if (!others.includes(o)) others.push(o); });
      totalOpenSlurs += pt.openSlurs;

      const suf = String(p.suffix || '');
      for (let i = 0; i < suf.length; i++) {
        if (suf[i] === ')') totalCloseSlurs++;
        else if (!/\s/.test(suf[i])) otherSuffixParts.push(suf[i]);
      }
    });

    const matchedSlurs = Math.min(totalOpenSlurs, totalCloseSlurs);
    const keepOpenSlurs = totalOpenSlurs - matchedSlurs;
    const keepCloseSlurs = totalCloseSlurs - matchedSlurs;

    const finalPrefix =
      '('.repeat(keepOpenSlurs) +
      (firstChord ? `"${firstChord}"` : '') +
      annots.join('') +
      decors.join('') +
      others.join('');
    const trailSpace = (parsedList[parsedList.length - 1].suffix.match(/\s*$/) || [''])[0];
    const finalSuffix = ')'.repeat(keepCloseSlurs) + otherSuffixParts.join('') + trailSpace;

    const barActive = computeBarActiveAccBeforeNote(analysis, first.idx);
    const chordTokens = uniquePitches.map(p => {
      const oct = Math.floor(p.diatonic / 7);
      const li = ((p.diatonic % 7) + 7) % 7;
      const letter = LETTERS[li];
      const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
      const desiredDiff = p.midi - nat;
      const accKey = `${letter}_${oct}`;
      const curDiff = (barActive[accKey] !== undefined) ? barActive[accKey] : (first.keyAccMap[letter] || 0);
      const prefix = desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '';
      barActive[accKey] = desiredDiff;
      return prefix + diatonicToAbcBase(p.diatonic);
    });

    const chordSlice = `${finalPrefix}[${chordTokens.join('')}]${parsed0.len || ''}${finalSuffix}`;
    const edits = [{ start: first.startChar, end: last.endChar, text: chordSlice }];

    // Preserve sounding pitch of all later notes in the same bar
    for (let i = 0; i < analysis.notes.length; i++) {
      const bn = analysis.notes[i];
      if (bn.voiceIdx !== first.voiceIdx || bn.barIdx !== first.barIdx || bn.idx <= last.idx) continue;
      if (bn.isRest || !bn.pitches || !bn.pitches.length) continue;
      const parsed = parseNoteSlice(bn.rawSlice);
      const tokens = bn.isChord ? splitChordCore(parsed.core) : [parsed.core];
      let changed = false;
      const newToks = bn.pitches.map((p, pi) => {
        if (p.endTie && !p.accidental) return tokens[pi] || '';
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const desiredDiff = p.midi - nat;
        const accKey = `${letter}_${oct}`;
        const curDiff = (barActive[accKey] !== undefined) ? barActive[accKey] : (bn.keyAccMap[letter] || 0);
        const prefix = desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '';
        barActive[accKey] = desiredDiff;
        const desired = prefix + diatonicToAbcBase(p.diatonic);
        if (tokens[pi] !== desired) changed = true;
        return desired;
      });
      if (changed) {
        parsed.core = bn.isChord ? `[${newToks.join('')}]` : newToks[0];
        edits.push({ start: bn.startChar, end: bn.endChar, text: rebuildNoteSlice(parsed) });
      }
    }

    const res = applyEdits(abcText, edits);
    if (!res.ok) return res;
    let out = res.abcText;

    // Keep first syllable on the chord; delete k-1 subsequent syllables so later lyrics stay aligned
    let firstSylIdx = 0;
    for (let i = 0; i < first.idx; i++) {
      const pn = analysis.notes[i];
      if (pn && pn.voiceIdx === first.voiceIdx && pn.line === first.line && !pn.isRest) firstSylIdx++;
    }
    for (let d = 0; d < notes.length - 1; d++) {
      out = updateLyricsForLine(out, first.line, firstSylIdx + 1, 'delete');
    }

    return { ok: true, abcText: out, chordStartChar: first.startChar };
  }

  function validateSplitChordNote(note) {
    if (!note || note.isRest || !note.isChord || !note.pitches || note.pitches.length < 2) {
      return { ok: false, reason: T('Επίλεξε ένα ακόρντο για χωρισμό') };
    }
    if (note.inTuplet) return { ok: false, reason: T('Δεν γίνεται χωρισμός σε τρίηχο') };
    if (note.hasBrokenRhythm || /[<>]/.test(note.rawSlice)) return { ok: false, reason: T('Δεν γίνεται χωρισμός σε ρυθμό > ή <') };
    if (/-\s*$/.test(note.rawSlice) || note.pitches.some(p => p.startTie || p.endTie)) {
      return { ok: false, reason: T('Δεν γίνεται χωρισμός σε δεμένο ακόρντο (σύζευξη)') };
    }
    if (/\{/.test(note.rawSlice)) return { ok: false, reason: T('Δεν γίνεται χωρισμός σε αποτζιατούρα') };
    return { ok: true };
  }

  function splitChordToNotesInAbc(abcText, analysis, noteIdx, ABCJS) {
    const n = analysis && analysis.notes ? analysis.notes[noteIdx] : null;
    const val = validateSplitChordNote(n);
    if (!val.ok) return { ok: false, abcText, message: val.reason };

    const byMidi = new Map();
    n.pitches.forEach(p => { if (!byMidi.has(p.midi)) byMidi.set(p.midi, p); });
    const sortedPitches = [...byMidi.values()].sort((a, b) => a.midi - b.midi);
    const parsed = parseNoteSlice(n.rawSlice);
    const barActive = computeBarActiveAccBeforeNote(analysis, noteIdx);

    const noteSlices = sortedPitches.map((p, i) => {
      const oct = Math.floor(p.diatonic / 7);
      const li = ((p.diatonic % 7) + 7) % 7;
      const letter = LETTERS[li];
      const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
      const desiredDiff = p.midi - nat;
      const accKey = `${letter}_${oct}`;
      const curDiff = (barActive[accKey] !== undefined) ? barActive[accKey] : (n.keyAccMap[letter] || 0);
      const prefix = desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '';
      barActive[accKey] = desiredDiff;
      const pref = i === 0 ? (parsed.prefix || '') : '';
      const suf = i === sortedPitches.length - 1 ? (parsed.suffix || '') : '';
      return `${pref}${prefix}${diatonicToAbcBase(p.diatonic)}${parsed.len || ''}${suf}`;
    });

    const edits = [{ start: n.startChar, end: n.endChar, text: noteSlices.join(' ') }];

    // Preserve sounding pitch of all later notes in the same bar
    for (let i = 0; i < analysis.notes.length; i++) {
      const bn = analysis.notes[i];
      if (bn.voiceIdx !== n.voiceIdx || bn.barIdx !== n.barIdx || bn.idx <= noteIdx) continue;
      if (bn.isRest || !bn.pitches || !bn.pitches.length) continue;
      const pBn = parseNoteSlice(bn.rawSlice);
      const tokens = bn.isChord ? splitChordCore(pBn.core) : [pBn.core];
      let changed = false;
      const newToks = bn.pitches.map((p, pi) => {
        if (p.endTie && !p.accidental) return tokens[pi] || '';
        const oct = Math.floor(p.diatonic / 7);
        const li = ((p.diatonic % 7) + 7) % 7;
        const letter = LETTERS[li];
        const nat = (oct + 1) * 12 + LETTER_SEMIS[li];
        const desiredDiff = p.midi - nat;
        const accKey = `${letter}_${oct}`;
        const curDiff = (barActive[accKey] !== undefined) ? barActive[accKey] : (bn.keyAccMap[letter] || 0);
        const prefix = desiredDiff !== curDiff ? accDiffToPrefix(desiredDiff) : '';
        barActive[accKey] = desiredDiff;
        const desired = prefix + diatonicToAbcBase(p.diatonic);
        if (tokens[pi] !== desired) changed = true;
        return desired;
      });
      if (changed) {
        pBn.core = bn.isChord ? `[${newToks.join('')}]` : newToks[0];
        edits.push({ start: bn.startChar, end: bn.endChar, text: rebuildNoteSlice(pBn) });
      }
    }

    const res = applyEdits(abcText, edits);
    if (!res.ok) return res;
    let out = res.abcText;

    let firstSylIdx = 0;
    for (let i = 0; i < n.idx; i++) {
      const pn = analysis.notes[i];
      if (pn && pn.voiceIdx === n.voiceIdx && pn.line === n.line && !pn.isRest) firstSylIdx++;
    }
    for (let d = 0; d < sortedPitches.length - 1; d++) {
      out = updateLyricsForLine(out, n.line, firstSylIdx + 1, 'insert');
    }

    return { ok: true, abcText: out, splitCount: sortedPitches.length };
  }

  function transposeVoiceClefInAbc(abcText, oldClef, newClef, mode, targetVoiceIdx = 0) {
    const soundOct = (c) => (c === 'treble-8' || c === 'bass-8') ? -1 : 0;
    const staffBase = (c) => (c === 'bass' || c === 'bass-8') ? -12 : 0;
    const delta = mode === 'positions'
      ? (staffBase(newClef) - staffBase(oldClef))
      : ((soundOct(oldClef) - soundOct(newClef)) * 7);
    if (!delta) return abcText;

    const lines = String(abcText || '').split('\n');
    let inBody = false;
    let curVoiceIdx = 0;

    const shiftMusicSegment = (seg) => {
      let out = '';
      let i = 0;
      while (i < seg.length) {
        const ch = seg[i];
        if (ch === '%') {
          out += seg.slice(i);
          break;
        }
        if (ch === '"' || ch === '!' || ch === '+') {
          const close = seg.indexOf(ch, i + 1);
          if (close > i) {
            out += seg.slice(i, close + 1);
            i = close + 1;
            continue;
          }
        }
        if (ch === '[') {
          const inlineM = /^\[[A-Za-z]\s*:[^\]]*\]/.exec(seg.slice(i));
          if (inlineM) {
            out += inlineM[0];
            i += inlineM[0].length;
            continue;
          }
        }
        const nm = /^([\^_=]*)([A-Ga-g][,']*)/.exec(seg.slice(i));
        if (nm) {
          const d = abcNameToDiatonic(nm[2]) + delta;
          out += nm[1] + diatonicToAbcBase(d);
          i += nm[0].length;
          continue;
        }
        out += ch;
        i++;
      }
      return out;
    };

    return lines.map(ln => {
      const t = ln.trim();
      if (!inBody) {
        if (/^\s*K\s*:/.test(ln)) inBody = true;
        return ln;
      }
      if (!t || t.startsWith('%')) return ln;
      const vh = /^\s*V\s*:\s*(\S+)/i.exec(ln);
      if (vh) {
        const vid = vh[1].toUpperCase();
        curVoiceIdx = (vid === '1' || vid === 'R') ? 0 : (vid === '2' || vid === 'L') ? 1 : 99;
        return ln;
      }
      if (/^\s*[A-Za-z]\s*:/.test(ln)) return ln;
      const iv = /^(\s*\[V\s*:\s*([^\]]+)\]\s*)(.*)$/i.exec(ln);
      if (iv) {
        const vid = iv[2].trim().toUpperCase();
        curVoiceIdx = (vid === '1' || vid === 'R') ? 0 : (vid === '2' || vid === 'L') ? 1 : 99;
        if (curVoiceIdx !== targetVoiceIdx) return ln;
        return iv[1] + shiftMusicSegment(iv[3]);
      }
      if (curVoiceIdx !== targetVoiceIdx) return ln;
      return shiftMusicSegment(ln);
    }).join('\n');
  }

  function buildMatchingRestVoice(abcText, analysis, voiceIdx = 0) {
    const norm = String(abcText || '').replace(/\r\n/g, '\n');
    const lines = norm.split('\n');
    const vNotes = (analysis && Array.isArray(analysis.notes)) ? analysis.notes.filter(n => n.voiceIdx === voiceIdx) : [];
    const vMeta = (analysis && analysis.voicesMeta && analysis.voicesMeta[voiceIdx]) || {};
    const mWhole = vMeta.meterWhole || (analysis && analysis.hdr ? getMeterWhole(analysis.hdr.meter) : 1.0);
    const uWhole = vMeta.unitWhole || (analysis && analysis.hdr ? analysis.hdr.unitWhole : 0.125);
    const defaultRest = `z${wholeToAbcLen(mWhole === Infinity ? 1.0 : mWhole, uWhole) || '4'}`;
    if (vNotes.length === 0) return defaultRest;

    const wholeToRests = (w, unit) => {
      if (w <= 0.0005) return '';
      const exact = wholeToAbcLen(w, unit);
      if (exact !== null) return `z${exact}`;
      const pieces = [];
      let rem = w;
      const cands = [2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.1875, 0.125, 0.09375, 0.0625, 0.03125];
      let guard = 0;
      while (rem > 0.001 && guard++ < 12) {
        const fit = cands.find(c => c <= rem + 0.001 && wholeToAbcLen(c, unit) !== null);
        if (!fit) break;
        pieces.push(`z${wholeToAbcLen(fit, unit)}`);
        rem -= fit;
      }
      return pieces.join(' ');
    };

    const tokRe = /\[[KML]\s*:[^\]]*\]|:\|[1-9]|:\|\|?:?|::|\|\||\|\]|\[\||\|:|:\||\|[1-9]|\[[1-9]|\|/g;
    const findLineTokens = (ln) => {
      const toks = [];
      let i = 0;
      while (i < ln.length) {
        const ch = ln[i];
        if (ch === '%') break;
        if (ch === '"') {
          const close = ln.indexOf('"', i + 1);
          i = close > i ? close + 1 : i + 1;
          continue;
        }
        if (ch === '[') {
          const inl = /^\[([A-Za-z])\s*:([^\]]*)\]/.exec(ln.slice(i));
          if (inl) {
            const tag = inl[1].toUpperCase();
            if (tag === 'K' || tag === 'M' || tag === 'L') {
              const cleaned = tag === 'K' ? `[K:${inl[2].replace(/\s+clef=\S+/gi, '').trim()}]` : inl[0];
              toks.push({ index: i, len: inl[0].length, text: cleaned, fieldTag: tag, fieldVal: inl[2].trim() });
            }
            i += inl[0].length;
            continue;
          }
        }
        tokRe.lastIndex = i;
        const m = tokRe.exec(ln);
        if (m && m.index === i) {
          toks.push({ index: i, len: m[0].length, text: m[0], fieldTag: null });
          i += m[0].length;
          continue;
        }
        i++;
      }
      return toks;
    };

    const kIdx = lines.findIndex(l => /^\s*K\s*:/.test(l));
    let pos = 0;
    for (let li = 0; li <= kIdx; li++) pos += lines[li].length + 1;

    const bodySliceText = lines.slice(kIdx + 1).join('\n');
    const hasMidKey = /\[K\s*:|^\s*K\s*:/im.test(bodySliceText);
    const hasMidMeter = /\[M\s*:|^\s*M\s*:/im.test(bodySliceText);
    const hasMidUnit = /\[L\s*:|^\s*L\s*:/im.test(bodySliceText);
    const initialKey = (analysis && analysis.hdr && analysis.hdr.initialKeyStr !== undefined)
      ? (analysis.hdr.initialKeyStr || 'none')
      : 'C';
    let initPrefix = '';
    if (hasMidKey) initPrefix += `[K:${initialKey}]`;
    if (hasMidMeter && analysis && analysis.hdr && analysis.hdr.meter) initPrefix += `[M:${analysis.hdr.meter}]`;
    if (hasMidUnit && analysis && analysis.hdr && analysis.hdr.unitStr) initPrefix += `[L:${analysis.hdr.unitStr}]`;

    const outLines = [];
    let curUnit = uWhole;
    let appliedInitPrefix = false;
    for (let li = kIdx + 1; li < lines.length; li++) {
      const ln = lines[li];
      const lineStart = pos;
      pos += ln.length + 1;
      const t = ln.trim();
      if (!t || t.startsWith('%')) continue;
      if (/^\s*(?:w|P|T|C|V|Q)\s*:/i.test(ln)) continue;
      if (/^\s*L\s*:\s*1\s*\/\s*(\d+)/i.test(ln)) {
        const lm = /^\s*L\s*:\s*1\s*\/\s*(\d+)/i.exec(ln);
        if (lm) curUnit = 1 / parseInt(lm[1], 10);
        outLines.push(t);
        continue;
      }
      if (/^\s*(?:M|K)\s*:/i.test(ln)) {
        outLines.push(t.replace(/\s+clef=\S+/gi, '').trim());
        continue;
      }

      const hasCont = /\\\s*(?:%.*)?$/.test(ln);
      const toks = findLineTokens(ln);
      let segStartOff = 0;
      let built = '';
      for (const tok of toks) {
        const absStart = lineStart + segStartOff;
        const absEnd = lineStart + tok.index;
        let segWhole = 0;
        for (const n of vNotes) {
          if (n.startChar >= absStart && n.startChar < absEnd) {
            segWhole += (typeof n.actualWhole === 'number' ? n.actualWhole : (n.durationWhole || 0));
          }
        }
        if (segWhole > 0.0005) {
          const r = wholeToRests(segWhole, curUnit);
          if (r) built += (built && !/[|\]\s]$/.test(built) ? ' ' : '') + r;
        }
        if (tok.fieldTag === 'L') {
          const lm = /^1\s*\/\s*(\d+)/.exec(tok.fieldVal || '');
          if (lm) curUnit = 1 / parseInt(lm[1], 10);
        }
        built += tok.text;
        segStartOff = tok.index + tok.len;
      }
      if (segStartOff < ln.length) {
        const absStart = lineStart + segStartOff;
        const absEnd = lineStart + ln.length;
        let segWhole = 0;
        for (const n of vNotes) {
          if (n.startChar >= absStart && n.startChar < absEnd) {
            segWhole += (typeof n.actualWhole === 'number' ? n.actualWhole : (n.durationWhole || 0));
          }
        }
        if (segWhole > 0.0005) {
          const r = wholeToRests(segWhole, curUnit);
          if (r) built += (built && !/[|\]\s]$/.test(built) ? ' ' : '') + r;
        }
      }
      let outLn = built.trim();
      if (outLn) {
        if (!appliedInitPrefix && initPrefix) {
          if (!/^\[K\s*:/i.test(outLn)) outLn = `${initPrefix}${outLn}`;
          appliedInitPrefix = true;
        }
        if (hasCont && !outLn.endsWith('\\')) outLn += ' \\';
        outLines.push(outLn);
      }
    }

    return outLines.length > 0 ? outLines.join('\n') : defaultRest;
  }

  return {
    LETTERS,
    LETTER_SEMIS,
    KEY_SIG_ACC,
    FLAT_KEYS,
    METERS,
    DUR_LADDER,
    getSteppedDuration,
    getMeterWhole,
    parseCustomMeter,
    getKeyAccMap,
    diatonicToMidi,
    midiToClosestDiatonic,
    wholeToAbcLen,
    splitTunes,
    tabErrorText,
    parseNoteSlice,
    analyzeAbc,
    getAudioSchedule,
    insertNoteInAbc,
    replaceNotePitchInSlice,
    changePitchInAbc,
    changePitchRangeInAbc,
    changeDurationInAbc,
    stepDurationRangeInAbc,
    deleteNoteInAbc,
    copyNotesRangeInAbc,
    deleteNotesRangeInAbc,
    pasteNotesInAbc,
    validateJoinNotesSelection,
    joinNotesToChordInAbc,
    validateSplitChordNote,
    splitChordToNotesInAbc,
    setChordSymbolInAbc,
    insertBarSymbolInAbc,
    rebarFromBar,
    convertGrandToSingleStaff,
    transposeVoiceClefInAbc,
    buildMatchingRestVoice,
    updateHeaderInAbc,
    changeKeyPreservingSoundInAbc
  };
}));
