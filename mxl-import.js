/* AbcPentagram — εισαγωγή MusicXML (.mxl, .musicxml, .xml). Μετατροπή: xml2abc.js (W. Vree, LGPL). */
(function () {
  'use strict';
  const MAX_FILE = 10 * 1024 * 1024, MAX_XML = 60 * 1024 * 1024;
  const LIBS = ['libs/jquery.slim.min.js', 'libs/xml2abc.js'];
  let libsReady = null;
  const T = text => (window.AbcI18n ? window.AbcI18n.t(text) : text);

  function fail(msg) { const e = new Error(msg); e.userMessage = msg; return e; }

  function loadScript(src) {
    return new Promise((ok, bad) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok;
      s.onerror = () => { s.remove(); bad(fail(T('Δεν φορτώθηκε ο μετατροπέας MusicXML. Δοκίμασε ξανά.'))); };
      document.head.appendChild(s);
    });
  }
  function ensureLibs() {
    if (!libsReady) {
      libsReady = LIBS.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve())
        .catch(e => { libsReady = null; throw e; });
    }
    return libsReady;
  }

  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') throw fail(T('Ο browser σου δεν ανοίγει .mxl. Αποθήκευσε το αρχείο ως .musicxml και ξαναδοκίμασε.'));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = []; let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_XML) { reader.cancel(); throw fail(T('Το αρχείο είναι πολύ μεγάλο.')); }
      parts.push(value);
    }
    const out = new Uint8Array(size); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  // Διαβάζει το MusicXML μέσα από το συμπιεσμένο .mxl (zip)
  async function unzipScore(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let end = u8.length - 22;
    while (end >= 0 && dv.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw fail(T('Το αρχείο .mxl είναι χαλασμένο.'));
    const files = {}; let at = dv.getUint32(end + 16, true);
    for (let n = dv.getUint16(end + 10, true); n > 0; n--) {
      const nameLen = dv.getUint16(at + 28, true);
      const name = new TextDecoder().decode(u8.subarray(at + 46, at + 46 + nameLen));
      files[name] = { method: dv.getUint16(at + 10, true), size: dv.getUint32(at + 20, true), local: dv.getUint32(at + 42, true) };
      at += 46 + nameLen + dv.getUint16(at + 30, true) + dv.getUint16(at + 32, true);
    }
    const read = async f => {
      const start = f.local + 30 + dv.getUint16(f.local + 26, true) + dv.getUint16(f.local + 28, true);
      const raw = u8.subarray(start, start + f.size);
      if (f.method === 0) return raw;
      if (f.method === 8) return inflate(raw);
      throw fail(T('Το αρχείο .mxl έχει συμπίεση που δεν υποστηρίζεται.'));
    };
    let path = '';
    if (files['META-INF/container.xml']) {
      const c = new DOMParser().parseFromString(decodeXml(await read(files['META-INF/container.xml'])), 'text/xml');
      const r = c.getElementsByTagName('rootfile')[0];
      path = r ? r.getAttribute('full-path') || '' : '';
    }
    if (!files[path]) path = Object.keys(files).find(n => /\.(musicxml|xml)$/i.test(n) && !/^META-INF\//.test(n)) || '';
    if (!path) throw fail(T('Δεν βρέθηκε παρτιτούρα μέσα στο .mxl.'));
    return read(files[path]);
  }

  function decodeXml(u8) {
    let enc = 'utf-8';
    if (u8[0] === 0xff && u8[1] === 0xfe) enc = 'utf-16le';
    else if (u8[0] === 0xfe && u8[1] === 0xff) enc = 'utf-16be';
    else {
      const m = /encoding=["']([\w-]+)["']/i.exec(new TextDecoder('latin1').decode(u8.subarray(0, 200)));
      if (m) enc = m[1];
    }
    let dec; try { dec = new TextDecoder(enc); } catch (e) { dec = new TextDecoder('utf-8'); }
    return dec.decode(u8).replace(/^\uFEFF/, '');
  }

  function cleanAbc(text) {
    const page = /^%%(scale|pagewidth|pageheight|leftmargin|rightmargin|topmargin|botmargin|staffsep|sysstaffsep|musicspace)\b/;
    let L = text.replace(/\r/g, '').split('\n').filter(l => !page.test(l) && !/^I:linebreak/.test(l));
    L = L.map(l => {
      // «V:1 treble-8» → «V:1 clef=treble-8»: αλλιώς η ABCJS το παίζει μία οκτάβα ψηλότερα
      if (/^V:/.test(l)) {
        return l.replace(/^(V:\s*\S+)\s+((?:treble|bass|alto|tenor|perc|none)\d?(?:[+-](?:8|15))?)(?=\s|$)/, '$1 clef=$2')
          .replace(/ s?nm="(?:\\n|\s|MusicXML Part)*"/g, '').trimEnd();
      }
      if (/^([A-Za-z]:|%)/.test(l)) return l;
      let out = '', quoted = false;
      for (const c of l) {
        if (c === '"') quoted = !quoted;
        if (!quoted && c === '$') continue;
        if (!quoted && c === '%') break;
        out += c;
      }
      return out.trimEnd();
    }).filter(l => l.trim() !== '')
      // «Dmin» → «Dm», όπως τα γράφει η εφαρμογή
      .map(l => (/^[A-JL-Za-z]:|^%/.test(l) ? l : l.replace(/(^|\[)(K:\s*[A-G][b#]?)min\b/g, '$1$2m')));
    // Αλλαγή τόνου μέσα σε φωνή περνά στην επόμενη: κάθε φωνή ξαναδηλώνει τον αρχικό τόνο
    const ki = L.findIndex(l => /^K:/.test(l));
    const key = ki >= 0 ? L[ki].slice(2).trim().split(/\s/)[0] || 'C' : 'C';
    if (L.slice(ki + 1).some(l => /\[K:[A-G]/.test(l))) {
      const seen = new Set();
      for (let i = ki + 1; i < L.length; i++) {
        const m = /^V:\s*(\S+)$/.exec(L[i]);
        if (!m || seen.has(m[1])) continue;
        seen.add(m[1]);
        if (seen.size > 1 && L[i + 1] && !/^([A-Za-z]:|\s*\[K:)/.test(L[i + 1])) L[i + 1] = `[K:${key}]` + L[i + 1].trimStart();
      }
    }
    // Μία φωνή: απλό κείμενο χωρίς V:, με το κλειδί στο K:
    const ids = new Set(L.map(l => (/^V:\s*(\S+)/.exec(l) || [])[1]).filter(Boolean));
    if (ids.size === 1 && !L.some(l => /^V:.*(transpose|map|stafflines)=/.test(l))) {
      const c = /clef=(\S+)/.exec(L.find(l => /^V:.*clef=/.test(l)) || '');
      if (c && c[1] !== 'treble' && ki >= 0 && !/clef=/.test(L[ki])) L[ki] += ` clef=${c[1]}`;
      L = L.filter(l => !/^V:/.test(l) && !/^%%score/.test(l));
    }
    return L.join('\n') + '\n';
  }

  const kids = (n, tag) => Array.from(n.children).filter(c => c.tagName === tag);
  const val = (n, tag) => { const e = n.getElementsByTagName(tag)[0]; return e ? e.textContent.trim() : ''; };

  // Τα ύψη που ακούγονται σύμφωνα με το MusicXML (χωρίς αποτζιατούρες και κρουστά)
  function pitchesOfXml(doc) {
    const out = [], base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    let drums = false;
    for (const part of doc.getElementsByTagName('part')) {
      const shift = {};
      for (const m of kids(part, 'measure')) for (const n of kids(m, 'note').length ? m.children : []) {
        if (n.tagName === 'attributes') for (const t of kids(n, 'transpose')) shift[t.getAttribute('number') || '*'] = +(val(t, 'chromatic') || 0) + 12 * +(val(t, 'octave-change') || 0);
        if (n.tagName !== 'note') continue;
        if (kids(n, 'unpitched').length) drums = true;
        const p = kids(n, 'pitch')[0];
        if (!p || kids(n, 'grace').length || n.getAttribute('print-object') === 'no' || kids(n, 'tie').some(t => t.getAttribute('type') === 'stop')) continue;
        const staff = (kids(n, 'staff')[0] || {}).textContent || '1';
        out.push(base[val(p, 'step')] + Math.round(+(val(p, 'alter') || 0)) + 12 * (+val(p, 'octave') + 1) + (shift[staff] ?? shift['*'] ?? 0));
      }
    }
    return { list: out, drums };
  }
  function pitchesOfAbc(abc) {
    const out = [], v = ABCJS.renderAbc(document.createElement('div'), abc, {})[0];
    v.setUpAudio({ chordsOff: true });
    for (const line of v.lines) for (const st of line.staff || []) for (const vo of st.voices) for (const e of vo) {
      if (e.el_type === 'note' && !e.rest) for (const m of e.midiPitches || []) out.push(m.pitch);
    }
    return out;
  }
  function countDiff(a, b) {
    const c = new Map(); let miss = 0, extra = 0;
    a.forEach(x => c.set(x, (c.get(x) || 0) + 1)); b.forEach(x => c.set(x, (c.get(x) || 0) - 1));
    c.forEach(x => { if (x > 0) miss += x; else extra -= x; });
    return Math.max(miss, extra);
  }

  // → { abc, title, total, diff, drums }  ή σφάλμα με e.userMessage στα ελληνικά
  async function importMusicXml(arrayBuffer) {
    try { return await convert(arrayBuffer); } catch (e) {
      if (!e.userMessage) { console.error('[AbcPentagram] εισαγωγή MusicXML:', e); e.userMessage = 'Το αρχείο δεν ανοίγει. Ίσως είναι χαλασμένο.'; }
      throw e;
    }
  }
  async function convert(arrayBuffer) {
    let u8 = new Uint8Array(arrayBuffer);
    if (!u8.length) throw fail(T('Το αρχείο είναι κενό.'));
    if (u8.length > MAX_FILE) throw fail(T('Το αρχείο είναι πολύ μεγάλο (πάνω από 10 MB).'));
    if (u8[0] === 0x50 && u8[1] === 0x4b) u8 = await unzipScore(u8);
    const doc = new DOMParser().parseFromString(decodeXml(u8), 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) throw fail(T('Το αρχείο δεν διαβάζεται ως MusicXML.'));
    const root = doc.documentElement.tagName;
    if (root === 'score-timewise') throw fail(T('Αυτή η μορφή MusicXML (timewise) δεν υποστηρίζεται.'));
    if (root !== 'score-partwise') throw fail(T('Το αρχείο δεν είναι παρτιτούρα MusicXML.'));
    if (!doc.getElementsByTagName('note').length) throw fail(T('Η παρτιτούρα δεν έχει νότες.'));
    await ensureLibs();
    const res = window.vertaal(doc, {});
    if (!res || !/^K:/m.test(res[0])) throw fail(T('Η μετατροπή απέτυχε.'));
    if (res[1]) console.info('[AbcPentagram] xml2abc:', res[1]);
    const abc = cleanAbc(res[0]), x = pitchesOfXml(doc);
    let diff = -1;
    try { diff = countDiff(x.list, pitchesOfAbc(abc)); } catch (e) { console.error('[AbcPentagram] έλεγχος εισαγωγής:', e); }
    return { abc, title: (/^T:(.*)$/m.exec(abc) || [])[1] || '', total: x.list.length, diff, drums: x.drums };
  }

  window.MxlImport = { importMusicXml };
})();
