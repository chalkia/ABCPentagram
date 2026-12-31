(function () {
  'use strict';

  const M = window.AbcModel;
  const CFG = window.APP_CONFIG || {};
  const APP_NAME = CFG.APP_NAME || 'AbcPentagram';
  const APP_TAGLINE = CFG.APP_TAGLINE || 'Γράψε παρτιτούρα απλά';
  // Μεταφράσεις: τα ελληνικά κείμενα είναι τα κλειδιά, τα αγγλικά στο i18n.js. T(ελληνικό κείμενο, τιμές)
  // Αν μια σελίδα δεν φορτώνει το i18n.js, ο editor ανοίγει κανονικά στα ελληνικά
  const I18N = window.AbcI18n || {
    t: (text, params) => String(text).replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? String(params[k]) : m)),
    getLang: () => 'el',
    setLang: () => 'el',
    isLang: v => v === 'el',
    getBrowserLang: () => 'el',
    applyStatic: () => {}
  };
  const T = I18N.t;
  const APP_VERSION = CFG.APP_VERSION || '0.1';
  const COPYRIGHT_HOLDER = String(CFG.COPYRIGHT_HOLDER || '').trim();
  const FEEDBACK_FORM_URL = String(CFG.FEEDBACK_FORM_URL || '').trim();

  // Προαιρετικό APP_CONFIG.STORAGE_PREFIX: ξεχωριστή αποθήκευση όταν ο editor μπαίνει σε άλλη σελίδα του ίδιου origin
  const DEFAULT_STORAGE_PREFIX = 'abcpentagram';
  const STORAGE_PREFIX = (typeof CFG.STORAGE_PREFIX === 'string' && CFG.STORAGE_PREFIX.trim()) || DEFAULT_STORAGE_PREFIX;
  const LS_ABC = `${STORAGE_PREFIX}.abc`;
  const LS_SETTINGS = `${STORAGE_PREFIX}.settings`;
  const LS_ZOOM_DESKTOP = `${STORAGE_PREFIX}.zoom`;
  const LS_ZOOM_MOBILE = `${STORAGE_PREFIX}.zoomMobile`;
  const LS_CLEF_CHANGE = `${STORAGE_PREFIX}.clefChange`;
  const ZOOM_STEPS = [50, 67, 75, 90, 100, 110, 125, 150, 175, 200];
  const ABCJS_STAFF_UNITS = 31.7;
  const DESKTOP_BASE_STAFF_PX = 49.0;
  const MOBILE_BASE_STAFF_PX = 34.0;
  const SOUND_PRESETS = ['piano', 'guitar', 'bouzouki', 'violin', 'accordion'];

  const solName = name => T(name, null, 'νότα'); // Ντο/Do. Οι σταθερές μένουν στα ελληνικά, η μετάφραση γίνεται στην εμφάνιση
  const NOTE_NAMES_EL = ['Ντο', 'Ντο♯', 'Ρε', 'Μι♭', 'Μι', 'Φα', 'Φα♯', 'Σολ', 'Σολ♯', 'Λα', 'Σι♭', 'Σι'];
  const NOTE_NAMES_EN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const NOTE_NAMES_EL_FLAT = ['Ντο', 'Ρε♭', 'Ρε', 'Μι♭', 'Μι', 'Φα', 'Σολ♭', 'Σολ', 'Λα♭', 'Λα', 'Σι♭', 'Σι'];
  const NOTE_NAMES_EN_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  const KEY_CHORDS = {
    '': ['C', 'Dm', 'Em', 'F', 'G', 'Am'],
    'Am': ['Am', 'Dm', 'E', 'E7', 'C', 'G', 'F'],
    'Em': ['Em', 'Am', 'B7', 'G', 'C', 'D'],
    'Bm': ['Bm', 'Em', 'F#7', 'G', 'D', 'A'],
    'F#m': ['F#m', 'Bm', 'C#7', 'D', 'A', 'E'],
    'C#m': ['C#m', 'F#m', 'G#7', 'A', 'E', 'B'],
    'Dm': ['Dm', 'Gm', 'A', 'A7', 'Bb', 'C', 'F'],
    'Gm': ['Gm', 'Cm', 'D', 'D7', 'Eb', 'F', 'Bb'],
    'Cm': ['Cm', 'Fm', 'G', 'G7', 'Ab', 'Bb', 'Eb'],
    'Fm': ['Fm', 'Bbm', 'C', 'C7', 'Db', 'Eb', 'Ab'],
    'C': ['C', 'F', 'G', 'G7', 'Am', 'Dm'],
    'G': ['G', 'C', 'D', 'D7', 'Em', 'Am'],
    'D': ['D', 'G', 'A', 'A7', 'Bm', 'Em'],
    'A': ['A', 'D', 'E', 'E7', 'F#m', 'Bm'],
    'E': ['E', 'A', 'B', 'B7', 'C#m', 'F#m'],
    'F': ['F', 'Bb', 'C', 'C7', 'Dm', 'Gm'],
    'Bb': ['Bb', 'Eb', 'F', 'F7', 'Gm', 'Cm'],
    'Eb': ['Eb', 'Ab', 'Bb', 'Bb7', 'Cm', 'Fm'],
    'Ab': ['Ab', 'Db', 'Eb', 'Eb7', 'Fm', 'Bbm']
  };

  const TAB_LABELS = { bouzouki4: 'Μπουζούκι 4χ', bouzouki3: 'Μπουζούκι 3χ', guitar: 'Κιθάρα', bass: 'Μπάσο 4χ', baglamas: 'Μπαγλαμάς' };
  // Όνομα της γραμμής στο αρχείο. Χωρίς ρύθμιση μένει αυτό που έχει ήδη το αρχείο, αλλιώς «tab»
  const TAB_DIRECTIVE = /^(?:[A-Za-z]\w*-)?tab$/i.test(CFG.TAB_DIRECTIVE || '') ? CFG.TAB_DIRECTIVE : '';

  const AT = window.AbcTab || null; // abc-tab.js. Χωρίς αυτό δεν υπάρχει ταμπλατούρα, όλα τα άλλα δουλεύουν

  function readTab() { return AT ? AT.read(state.abcText) : null; }

  // Η ταμπλατούρα του κειμένου, έτοιμη για σχεδίαση, ή null
  function getTab() {
    const dir = readTab();
    if (!dir || !dir.tuning) return null;
    return AT.getTab(state.abcText, { label: dir.instrument === 'custom' ? undefined : T(TAB_LABELS[dir.instrument]) });
  }

  // Το τελευταίο όργανο, για να γυρίζει από «Παρτιτούρα» σε ταμπλατούρα χωρίς νέα επιλογή
  let lastTab = null;

  // Ό,τι έδωσε το AbcTab.finish για την παρτιτούρα στην οθόνη
  let tabLayout = null;

  // Πλαίσιο στοιχείου σε συντεταγμένες του svg. Στο «Μόνο ταμπλατούρα» οι γραμμές έχουν μετακινηθεί με transform
  function svgBox(el) {
    const b = el.getBBox();
    const w = el.closest('g.abcjs-staff-wrapper');
    const t = w && w.transform.baseVal.numberOfItems ? w.transform.baseVal.consolidate() : null;
    return t ? { x: b.x, y: b.y + t.matrix.f, width: b.width, height: b.height } : b;
  }

  const BUILTIN_EXAMPLES = {
    1: [
      'X:1',
      'T:Υπόδειγμα 1 — Μία φωνή',
      'C:AbcPentagram',
      'M:4/4',
      'L:1/8',
      'Q:1/4=100',
      'K:Dm',
      'P:A',
      'A2|:"Dm"d2 d2 e2 f2|"Gm"g3 f e2 d2|"C"e2 c2 (3cde f2|"A7"e4 ^c2 A2|',
      '"Dm"d2 d2 e2 f2|"Gm"g3 f e2 d2|1"A7"e2 ^c2 A2 B2|"Dm"d6 A2:|2"A7"e2 ^c2 e2 g2|"Dm"d6 z2||',
      'P:B',
      '"F"f2 a2 a3 g|"C"g2 e2-e2 c2|"Gm"B2 d2 g2 f2|"A7"e8|',
      '"Dm"f2 d2 "Gm"g2 d2|"A7"e2 ^c2 "Dm"d2 F2|"A7"E2 ^C2 E2 A2|"Dm"D8|]'
    ].join('\n') + '\n',
    2: [
      'X:2',
      'T:Υπόδειγμα 2 — Πιάνο (Σολ και Φα)',
      'C:AbcPentagram',
      'M:3/4',
      'L:1/4',
      'Q:1/4=90',
      'K:G',
      '%%score {1 2}',
      'V:1 clef=treble',
      'V:2 clef=bass',
      '[V:1] "G"B2 d|"C"c2 e|"D7"d3/2 c/ A|"G"B3|',
      '[V:2] G,, D, G,|C, G, C|D, A, F,|G,, D, G,|',
      '[V:1] "Em"e2 g|"Am"c2 e|"D7"d c A|"G"G3|]',
      '[V:2] E,, B,, E,|A,, E, A,|D, A, F,|G,,3|]'
    ].join('\n') + '\n'
  };

  // Ο τίτλος των παραδειγμάτων ακολουθεί τη γλώσσα, η μουσική μένει ίδια
  function localizeExample(abc) { return abc.replace(/^T:(.*)$/m, (_f, title) => `T:${T(title.trim())}`); }

  // --- Γλώσσα ---
  // Σειρά: APP_CONFIG.LANG → αποθηκευμένη ρύθμιση → γλώσσα του browser (el → ελληνικά, αλλιώς αγγλικά)
  let savedLang; // μόνο όταν ο χρήστης τη διάλεξε από τις Ρυθμίσεις
  try {
    const s = JSON.parse(localStorage.getItem(LS_SETTINGS) || '{}');
    if (s && I18N.isLang(s.lang)) savedLang = s.lang;
  } catch (_) { /* κλειστό ή χαλασμένο localStorage */ }
  I18N.setLang(I18N.isLang(CFG.LANG) ? CFG.LANG : (savedLang || I18N.getBrowserLang()));

  const DEFAULT_ABC = localizeExample(BUILTIN_EXAMPLES[1]);

  const state = {
    abcText: DEFAULT_ABC,
    analysis: null,
    audioSchedule: [],
    selectedNoteIdx: 0,
    selectedIndices: new Set([0]),
    clipboardItems: [],
    cursorNoteIdx: null, // null means append at end of activeVoice
    insertBeforeFirst: false,
    activeVoice: 0,
    activeDurWhole: 0.25,
    activeDotted: false,
    pickupWhole: 0,
    tripletRemaining: 0,
    tripletSlotChars: [],
    baseOctave: 3,
    solfege: I18N.getLang() === 'en' ? 'en' : 'el', // αρχική τιμή· μετά είναι ανεξάρτητη ρύθμιση
    sound: 'piano',
    theme: 'slate',
    clefChangeMode: 'notes', // 'notes' | 'positions'
    dockMode: 'piano', // 'piano' | 'abc'
    inputMode: 'write', // 'write' | 'practice' (never persisted to localStorage)
    zoomDesktop: 100,
    zoomMobile: 100,
    lastRenderError: false,
    lastInsertedRef: null,
    lastPlaybackEvents: [],
    dirty: false,
    history: [],
    historyPos: -1,
    playingTimers: [],
    playingStartChar: -1,
    keyChangedChars: [],
    keyInfoText: '',
    rebarDismissed: false,
    telemetry: { startedAt: null, undos: 0, warnings: 0, codeOpens: 0 }
  };

  let textSyncTimer = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSelectedNote() {
    if (!state.analysis || state.selectedNoteIdx < 0 || state.selectedNoteIdx >= state.analysis.notes.length) return null;
    return state.analysis.notes[state.selectedNoteIdx];
  }

  function getActiveVoiceMeta() {
    if (!state.analysis || !state.analysis.voicesMeta.length) {
      // Κενή παρτιτούρα: δεν υπάρχει ακόμα φωνή, άρα κλειδί και οπλισμός διαβάζονται από τη γραμμή K:
      const hdr = state.analysis && state.analysis.hdr;
      const cm = /clef=(treble-8|bass-8|treble|bass)/i.exec((hdr && hdr.keyLine) || '');
      return {
        voiceIdx: 0, clef: cm ? cm[1].toLowerCase() : 'treble',
        keyStr: (hdr && hdr.initialKeyStr) || 'C', keyAccMap: {}, unitWhole: (hdr && hdr.unitWhole) || 0.125
      };
    }
    return state.analysis.voicesMeta[state.activeVoice] || state.analysis.voicesMeta[0];
  }

  function getVoiceOctaveShift(clef) {
    return (clef === 'treble-8' || clef === 'bass-8') ? -12 : 0;
  }

  function syncOctaveToClef() {
    const vm = getActiveVoiceMeta();
    state.baseOctave = (vm.clef === 'bass' || vm.clef === 'bass-8') ? 2 : 3;
    scrollPianoToOctave(state.baseOctave);
  }

  // --- Audio Synth (Local WebAudio) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(midi, sec = 0.28, out = null) {
    if (midi === null || midi === undefined) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const now = ctx.currentTime;
    const dur = Math.max(0.08, sec);
    const stopAt = now + dur + 0.08;
    const sound = SOUND_PRESETS.includes(state.sound) ? state.sound : 'piano';

    const master = ctx.createGain();
    master.connect(out || ctx.destination);

    if (sound === 'guitar') {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(Math.min(4200, freq * 6), now);
      lpf.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.8), now + Math.min(dur, 0.35));
      lpf.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, now);
      const g1 = ctx.createGain();
      g1.gain.value = 0.55;
      osc1.connect(g1); g1.connect(lpf);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, now);
      const g2 = ctx.createGain();
      g2.gain.value = 0.55;
      osc2.connect(g2); g2.connect(lpf);

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.006);
      master.gain.exponentialRampToValueAtTime(0.001, now + Math.max(dur, 0.18));
      osc1.start(now); osc2.start(now);
      osc1.stop(stopAt); osc2.stop(stopAt);
    } else if (sound === 'bouzouki') {
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.setValueAtTime(200, now);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.value = 2.2;
      lpf.frequency.setValueAtTime(Math.min(6000, freq * 9), now);
      lpf.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 3), now + Math.min(dur, 0.25));
      hpf.connect(lpf); lpf.connect(master);

      // Double-course strings (slight detune ±4.5 cents)
      [-4.5, 4.5].forEach((cents, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(cents, now);
        const g = ctx.createGain();
        g.gain.value = 0.5;
        osc.connect(g); g.connect(hpf);
        osc.start(now); osc.stop(stopAt);
      });

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.004);
      master.gain.exponentialRampToValueAtTime(0.001, now + Math.max(dur * 0.9, 0.15));
    } else if (sound === 'violin') {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.value = 1.4;
      lpf.frequency.setValueAtTime(Math.min(3400, freq * 4.5), now);
      lpf.connect(master);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.5, now);
      lfoGain.gain.setValueAtTime(8, now); // +-8 cents vibrato
      lfo.connect(lfoGain); lfoGain.connect(osc.detune);

      osc.connect(lpf);
      const atk = Math.min(0.055, dur * 0.35);
      const rel = Math.min(0.05, dur * 0.25);
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.16, now + atk);
      master.gain.setValueAtTime(0.16, Math.max(now + atk, now + dur - rel));
      master.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);

      osc.start(now); lfo.start(now);
      osc.stop(stopAt); lfo.stop(stopAt);
    } else if (sound === 'accordion') {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(2400, now);
      lpf.connect(master);

      [-6, 6].forEach((cents, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(cents, now);
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.55 : 0.32;
        osc.connect(g); g.connect(lpf);
        osc.start(now); osc.stop(stopAt);
      });

      const atk = Math.min(0.018, dur * 0.2);
      const rel = Math.min(0.045, dur * 0.25);
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.17, now + atk);
      master.gain.setValueAtTime(0.17, Math.max(now + atk, now + dur - rel));
      master.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
    } else {
      // Piano (default)
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(Math.min(5200, freq * 7), now);
      lpf.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.2), now + Math.min(dur, 0.4));
      lpf.connect(master);

      [[1, 'triangle', 0.85], [2, 'sine', 0.28], [3, 'sine', 0.12]].forEach(([mult, type, amp]) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq * mult, now);
        const g = ctx.createGain();
        g.gain.value = amp;
        osc.connect(g); g.connect(lpf);
        osc.start(now); osc.stop(stopAt);
      });

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.008);
      master.gain.exponentialRampToValueAtTime(0.001, now + Math.max(dur, 0.22));
    }
  }

  function getVoiceNotePos(analysis, noteIdx) {
    if (!analysis || !Array.isArray(analysis.notes) || noteIdx < 0 || noteIdx >= analysis.notes.length) return null;
    const target = analysis.notes[noteIdx];
    let pos = 0;
    for (let i = 0; i < noteIdx; i++) {
      if (analysis.notes[i].voiceIdx === target.voiceIdx) pos++;
    }
    return { voiceIdx: target.voiceIdx, voiceNotePos: pos };
  }

  // Οι ενέργειες ομάδας του μοντέλου δουλεύουν σε μία φωνή. Με επιλογή δύο φωνών (από το κείμενο) εφαρμόζονται
  // μία φορά για κάθε φωνή, και το αποτέλεσμα είναι μία αλλαγή, άρα μία αναίρεση.
  function applyPerVoice(list, fn) {
    const refs = list.map(i => getVoiceNotePos(state.analysis, i)).filter(Boolean);
    const voices = [...new Set(refs.map(r => r.voiceIdx))];
    let text = state.abcText;
    let analysis = state.analysis;
    let res = { ok: false, abcText: text };
    for (const v of voices) {
      if (v !== voices[0]) analysis = M.analyzeAbc(text, ABCJS, { pickupWhole: state.pickupWhole });
      const vNotes = analysis.notes.filter(n => n.voiceIdx === v);
      const idxs = refs.filter(r => r.voiceIdx === v).map(r => vNotes[r.voiceNotePos]).filter(Boolean).map(n => n.idx);
      res = fn(text, analysis, idxs);
      if (!res.ok) return { ...res, abcText: state.abcText };
      text = res.abcText;
    }
    return { ...res, abcText: text };
  }

  function getLastInsertedNote(analysis = state.analysis) {
    const ref = state.lastInsertedRef;
    if (!ref || !analysis || !Array.isArray(analysis.notes)) return null;
    let pos = 0;
    for (let i = 0; i < analysis.notes.length; i++) {
      const n = analysis.notes[i];
      if (n.voiceIdx === ref.voiceIdx) {
        if (pos === ref.voiceNotePos) return n;
        pos++;
      }
    }
    return null;
  }

  function getVoiceBeatPos(analysis, ref) {
    if (!ref || !analysis || !Array.isArray(analysis.notes)) return null;
    let beat = 0;
    let pos = 0;
    for (let i = 0; i < analysis.notes.length; i++) {
      const n = analysis.notes[i];
      if (n.voiceIdx === ref.voiceIdx) {
        if (pos === ref.voiceNotePos) return beat;
        beat += (typeof n.actualWhole === 'number' ? n.actualWhole : (n.durationWhole || 0));
        pos++;
      }
    }
    return null;
  }

  function findRefByBeatPos(analysis, voiceIdx, targetBeat) {
    if (targetBeat === null || !analysis || !Array.isArray(analysis.notes)) return null;
    let beat = 0;
    let pos = 0;
    let bestPos = null;
    let bestDiff = Infinity;
    for (let i = 0; i < analysis.notes.length; i++) {
      const n = analysis.notes[i];
      if (n.voiceIdx === voiceIdx) {
        const diff = Math.abs(beat - targetBeat);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestPos = pos;
        }
        beat += (typeof n.actualWhole === 'number' ? n.actualWhole : (n.durationWhole || 0));
        pos++;
      }
    }
    return bestPos !== null ? { voiceIdx, voiceNotePos: bestPos } : null;
  }

  // --- Unified History (Text + Selection) ---
  function captureSelection() {
    return {
      selectedNoteIdx: state.selectedNoteIdx,
      selectedIndices: [...state.selectedIndices],
      cursorNoteIdx: state.cursorNoteIdx,
      insertBeforeFirst: Boolean(state.insertBeforeFirst)
    };
  }

  function applySelectionSnapshot(sel) {
    if (!sel) return;
    const max = state.analysis && Array.isArray(state.analysis.notes) ? state.analysis.notes.length : 0;
    const clampIdx = (i) => (typeof i === 'number' && i >= 0 && i < max) ? i : (max > 0 ? Math.max(0, Math.min(max - 1, i)) : -1);
    const validSet = new Set((sel.selectedIndices || []).filter(i => typeof i === 'number' && i >= 0 && i < max));
    if (validSet.size === 0 && typeof sel.selectedNoteIdx === 'number' && sel.selectedNoteIdx >= 0 && max > 0) {
      validSet.add(clampIdx(sel.selectedNoteIdx));
    }
    state.selectedIndices = validSet;
    state.selectedNoteIdx = (typeof sel.selectedNoteIdx === 'number' && sel.selectedNoteIdx >= 0 && max > 0)
      ? clampIdx(sel.selectedNoteIdx)
      : (validSet.size > 0 ? [...validSet].sort((a, b) => a - b)[0] : -1);
    state.cursorNoteIdx = (typeof sel.cursorNoteIdx === 'number' && max > 0) ? clampIdx(sel.cursorNoteIdx) : null;
    state.insertBeforeFirst = Boolean(sel.insertBeforeFirst);
  }

  function snapshot() {
    return JSON.stringify({
      abcText: state.abcText,
      selectedNoteIdx: state.selectedNoteIdx,
      selectedIndices: [...state.selectedIndices],
      cursorNoteIdx: state.cursorNoteIdx,
      insertBeforeFirst: Boolean(state.insertBeforeFirst),
      lastInsertedRef: state.lastInsertedRef ? { ...state.lastInsertedRef } : null,
      activeVoice: state.activeVoice,
      pickupWhole: state.pickupWhole,
      tripletRemaining: state.tripletRemaining,
      tripletSlotChars: state.tripletSlotChars
    });
  }

  function pushHistory(selBeforeOpt) {
    const snap = snapshot();
    const cur = state.historyPos >= 0 ? state.history[state.historyPos] : null;
    if (cur && cur.snap === snap) return;
    state.history = state.history.slice(0, state.historyPos + 1);
    state.history.push({ snap, selBefore: selBeforeOpt || null });
    state.historyPos = state.history.length - 1;
    updateUndoButtons();
  }

  function restoreSnapshot(snapStr, overrideSel) {
    const s = JSON.parse(snapStr);
    state.abcText = s.abcText;
    state.selectedNoteIdx = s.selectedNoteIdx;
    state.selectedIndices = Array.isArray(s.selectedIndices)
      ? new Set(s.selectedIndices)
      : (typeof s.selectedNoteIdx === 'number' && s.selectedNoteIdx >= 0 ? new Set([s.selectedNoteIdx]) : new Set());
    state.cursorNoteIdx = s.cursorNoteIdx;
    state.insertBeforeFirst = Boolean(s.insertBeforeFirst);
    state.lastInsertedRef = (s.lastInsertedRef && typeof s.lastInsertedRef.voiceNotePos === 'number')
      ? { voiceIdx: s.lastInsertedRef.voiceIdx || 0, voiceNotePos: s.lastInsertedRef.voiceNotePos }
      : null;
    state.activeVoice = s.activeVoice || 0;
    state.pickupWhole = s.pickupWhole || 0;
    state.tripletRemaining = s.tripletRemaining || 0;
    state.tripletSlotChars = s.tripletSlotChars || [];
    const ed = document.getElementById('abc-text-editor');
    if (ed) ed.value = state.abcText;
    updateLineNumbers();
    renderAll({ skipEditorValueSync: true });
    if (overrideSel) {
      applySelectionSnapshot(overrideSel);
      renderSelectionAndCursor();
    }
    updateUndoButtons();
    syncEditorSelectionToScore();
  }

  function doUndo() {
    flushPendingTextSync();
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    if (state.historyPos <= 0) return;
    const undoneEntry = state.history[state.historyPos];
    state.historyPos--;
    state.telemetry.undos++;
    restoreSnapshot(state.history[state.historyPos].snap, undoneEntry ? undoneEntry.selBefore : null);
  }

  function doRedo() {
    flushPendingTextSync();
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    if (state.historyPos >= state.history.length - 1) return;
    state.historyPos++;
    restoreSnapshot(state.history[state.historyPos].snap, null);
  }

  function updateUndoButtons() {
    const disUndo = state.historyPos <= 0;
    const disRedo = state.historyPos >= state.history.length - 1;
    document.getElementById('btn-undo').disabled = disUndo;
    document.getElementById('btn-redo').disabled = disRedo;
    const uMenu = document.getElementById('btn-undo-menu');
    const rMenu = document.getElementById('btn-redo-menu');
    if (uMenu) uMenu.disabled = disUndo;
    if (rMenu) rMenu.disabled = disRedo;
  }

  function flushPendingTextSync() {
    if (textSyncTimer) {
      clearTimeout(textSyncTimer);
      textSyncTimer = null;
      const ed = document.getElementById('abc-text-editor');
      if (ed && ed.value !== state.abcText) {
        dismissClefBanner();
        dismissKeyBanner();
        dismissMxlBanner();
        state.abcText = ed.value;
        state.dirty = true;
        state.lastInsertedRef = null;
        pushHistory();
        renderAll({ skipEditorValueSync: true });
      }
    }
  }

  function dismissKeyBanner() {
    if (state.keyInfoText) {
      state.keyInfoText = '';
      state.keyChangedChars = [];
      document.getElementById('key-info-banner').classList.remove('is-visible');
    }
  }

  function dismissMxlBanner() {
    const el = document.getElementById('mxl-info-banner');
    if (el) el.classList.remove('is-visible');
  }

  function showMxlBanner(meta) {
    if (!meta) return;
    const el = document.getElementById('mxl-info-banner');
    const txt = document.getElementById('mxl-info-text');
    if (!el || !txt) return;
    let msg = '';
    if (meta.drums) msg = T('Τα κρουστά δεν ακούγονται σωστά.');
    else if (meta.diff === -1) msg = T('Το αρχείο άνοιξε, αλλά δεν μπόρεσα να ελέγξω τις νότες.');
    else if (meta.diff > 0) msg = T('Το αρχείο άνοιξε. Από τις {total} νότες, {diff} ίσως διαφέρουν από το αρχικό.', meta);
    if (!msg) return;
    txt.textContent = msg;
    el.classList.add('is-visible');
  }

  function showWarnBanner(msg) {
    const el = document.getElementById('warn-banner');
    document.getElementById('warn-text').textContent = msg;
    el.classList.add('is-visible');
    state.telemetry.warnings++;
  }

  function ensureSelectOption(selectId, value, label) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const exists = Array.from(sel.options).some(o => o.value === value);
    if (!exists && value !== undefined) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label || value;
      sel.insertBefore(opt, sel.querySelector('option[value="custom"]'));
    }
  }

  function syncHeaderInputs() {
    if (!state.analysis) return;
    const hdr = state.analysis.hdr;
    const titleInp = document.getElementById('inp-title');
    if (titleInp && document.activeElement !== titleInp) titleInp.value = hdr.title;
    const compInp = document.getElementById('inp-composer');
    if (compInp && document.activeElement !== compInp) compInp.value = hdr.composer || '';

    ensureSelectOption('sel-meter', hdr.meter, hdr.meter);
    document.getElementById('sel-meter').value = hdr.meter;

    const kVal = (hdr.initialKeyStr !== undefined
      ? hdr.initialKeyStr
      : (state.analysis.voicesMeta[0] && (state.analysis.voicesMeta[0].initialKeyStr !== undefined ? state.analysis.voicesMeta[0].initialKeyStr : state.analysis.voicesMeta[0].keyStr))) ?? 'C';
    ensureSelectOption('sel-key', kVal, kVal || T('Χωρίς τόνο'));
    document.getElementById('sel-key').value = kVal;

    const sm = state.analysis.staffMode || 'treble';
    ensureSelectOption('sel-staff', sm, sm);
    document.getElementById('sel-staff').value = sm;

    document.getElementById('rng-bpm').value = String(hdr.tempoBpm);
    document.getElementById('lbl-bpm').textContent = String(hdr.tempoBpm);
    document.getElementById('btn-tempo').textContent = `♩=${hdr.tempoBpm}`;
    const pSel = document.getElementById('sel-pickup');
    if (pSel) pSel.value = String(state.pickupWhole || 0);
    const tSel = document.getElementById('sel-tab');
    if (tSel) {
      const dir = readTab();
      // Μία επιλογή του αρχείου (δικό σου κούρδισμα ή άγνωστο όργανο), πριν από το «Δικό σου…»
      const own = document.getElementById('opt-tab-file');
      own.hidden = own.disabled = !dir || (dir.instrument !== null && dir.instrument !== 'custom');
      own.textContent = !dir ? '' : (dir.instrument === 'custom' ? AT.tuningNames(dir.tuning) : `${dir.value} ?`);
      const onlyBtn = document.getElementById('btn-tab-only');
      const grand = Boolean(state.analysis && state.analysis.staffMode === 'grand');
      onlyBtn.hidden = !dir || !dir.tuning;
      onlyBtn.disabled = grand;
      onlyBtn.title = grand ? T('Δεν γίνεται σε πιάνο με δύο πεντάγραμμα') : T('Μόνο ταμπλατούρα, χωρίς πεντάγραμμο');
      onlyBtn.setAttribute('aria-pressed', String(Boolean(dir && dir.only && !grand)));
      if (dir && dir.tuning) lastTab = { instrument: dir.instrument, strings: dir.instrument === 'custom' ? dir.tuning.strings : null };
      tSel.value = !dir ? 'none' : (own.hidden ? dir.instrument : 'file');
    }
  }

  function formatMidiName(midi) {
    if (midi === null || midi === undefined) return T('Παύση');
    const pc = ((midi % 12) + 12) % 12;
    const oct = Math.floor(midi / 12) - 1;
    const vm = getActiveVoiceMeta();
    const useFlat = M.FLAT_KEYS.has(vm.keyStr);
    const names = state.solfege === 'el'
      ? (useFlat ? NOTE_NAMES_EL_FLAT : NOTE_NAMES_EL)
      : (useFlat ? NOTE_NAMES_EN_FLAT : NOTE_NAMES_EN);
    return `${state.solfege === 'el' ? solName(names[pc]) : names[pc]}${oct}`;
  }

  function formatPitchSingle(p) {
    const oct = Math.floor(p.diatonic / 7);
    const li = ((p.diatonic % 7) + 7) % 7;
    const letter = M.LETTERS[li];
    const natMidi = (oct + 1) * 12 + M.LETTER_SEMIS[li];
    const diff = p.midi - natMidi;
    const baseEl = solName(WHITE_NAMES_EL[li]);
    const base = state.solfege === 'el' ? baseEl : letter;
    const accSym = diff === 1 ? '♯' : (diff === -1 ? '♭' : '');
    return `${base}${accSym}${oct}`;
  }

  function formatNoteObjName(n) {
    if (!n || n.isRest || !n.pitches.length) return T('Παύση');
    if (n.isChord && n.pitches.length > 1) {
      const byMidi = new Map();
      n.pitches.forEach(p => { if (!byMidi.has(p.midi)) byMidi.set(p.midi, p); });
      const sorted = [...byMidi.values()].sort((a, b) => a.midi - b.midi);
      return sorted.map(formatPitchSingle).join(' ');
    }
    return formatPitchSingle(n.pitches[0]);
  }

  function updateLineNumbers() {
    const ed = document.getElementById('abc-text-editor');
    const lnEl = document.getElementById('abc-line-numbers');
    if (!ed || !lnEl) return;
    const count = (ed.value || '').split('\n').length;
    let out = '';
    for (let i = 1; i <= count; i++) out += (i > 1 ? '\n' : '') + i;
    lnEl.textContent = out;
    lnEl.scrollTop = ed.scrollTop;
    renderEditorSelLayer();
  }

  // --- Draggable Full-Range Piano (C1–B6) ---
  let pianoBuiltForSolfege = null;
  // Το πλάτος του λευκού πλήκτρου ορίζεται μόνο στη CSS (--white-key-w). Τα μαύρα τοποθετούνται επίσης από τη CSS.
  function getWhiteKeyWidth() {
    const inner = document.querySelector('.piano-inner');
    const cs = inner && window.getComputedStyle(inner); // null σε κρυφό iframe σε ορισμένους browser
    return (cs && parseFloat(cs.getPropertyValue('--white-key-w'))) || 36;
  }
  // Θέση κύλισης σε πλήκτρα (όχι px), ώστε να μένει ίδια όταν αλλάζει το πλάτος ή όταν το πιάνο ήταν κρυφό
  let pianoLeftKeys = null;
  let pianoLayoutKw = 0;
  let pianoRestorePending = false;

  const WHITE_NAMES_EL = ['Ντο', 'Ρε', 'Μι', 'Φα', 'Σολ', 'Λα', 'Σι'];
  const WHITE_NAMES_EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

  function updatePianoThumb() {
    const sc = document.getElementById('piano-scroll');
    const track = document.getElementById('piano-oct-track');
    const thumb = document.getElementById('piano-oct-thumb');
    const lbl = document.getElementById('lbl-oct-range');
    if (!sc || !track || !thumb || !lbl) return;
    if (sc.clientWidth <= 0) { pianoRestorePending = true; return; } // κρυφό: οι τιμές 0 δεν λένε τίποτα για την οκτάβα
    const kw = getWhiteKeyWidth();
    if (pianoLeftKeys !== null && (pianoRestorePending || kw !== pianoLayoutKw)) sc.scrollLeft = pianoLeftKeys * kw;
    pianoRestorePending = false;
    pianoLayoutKw = kw;
    pianoLeftKeys = sc.scrollLeft / kw;
    const maxScroll = Math.max(1, sc.scrollWidth - sc.clientWidth);
    const ratio = sc.scrollLeft / maxScroll;
    const visFrac = Math.min(1, sc.clientWidth / Math.max(1, sc.scrollWidth));
    // Όταν φαίνονται όλα τα πλήκτρα δεν υπάρχει τι να μετακινηθεί
    document.getElementById('piano-octave-bar').classList.toggle('is-all-visible', sc.clientWidth > 0 && sc.scrollWidth - sc.clientWidth <= 1);
    const trackW = track.clientWidth || 220;
    const thumbW = Math.max(28, Math.round(trackW * visFrac));
    const thumbLeft = Math.round(ratio * Math.max(0, trackW - thumbW));
    thumb.style.width = `${thumbW}px`;
    thumb.style.left = `${thumbLeft}px`;

    const firstFull = Math.max(0, Math.min(41, Math.ceil((sc.scrollLeft - 1) / kw)));
    const lastFull = Math.max(firstFull, Math.min(41, Math.floor((sc.scrollLeft + sc.clientWidth + 1) / kw) - 1));
    const startOct = 1 + Math.floor(firstFull / 7);
    const endOct = 1 + Math.floor(lastFull / 7);
    const names = state.solfege === 'el' ? WHITE_NAMES_EL.map(solName) : WHITE_NAMES_EN;
    state.baseOctave = Math.max(1, Math.min(5, startOct));
    lbl.textContent = `${names[firstFull % 7]}${startOct} – ${names[lastFull % 7]}${endOct}`;
  }

  function getSoundingMidisForNote(note) {
    if (!note || note.isRest || !note.pitches || note.pitches.length === 0) return [];
    if (Array.isArray(state.audioSchedule) && state.audioSchedule.length > 0) {
      const matched = [];
      for (let i = 0; i < state.audioSchedule.length; i++) {
        const ev = state.audioSchedule[i];
        if (ev.startChar === note.startChar && typeof ev.pitch === 'number') {
          if (!matched.includes(ev.pitch)) matched.push(ev.pitch);
        }
      }
      if (matched.length > 0) return matched;
    }
    const sh = getVoiceOctaveShift(note.clef);
    const out = [];
    note.pitches.forEach(p => {
      const m = p.midi + sh;
      if (!out.includes(m)) out.push(m);
    });
    return out;
  }

  function updatePianoHighlights() {
    const sc = document.getElementById('piano-scroll');
    if (!sc) return;
    sc.querySelectorAll('.is-note-selected, .is-note-last').forEach(el => {
      el.classList.remove('is-note-selected', 'is-note-last');
    });

    const ln = getLastInsertedNote();
    if (ln && !ln.isRest) {
      getSoundingMidisForNote(ln).forEach(m => {
        const btn = sc.querySelector(`[data-midi="${m}"]`);
        if (btn) btn.classList.add('is-note-last');
      });
    }

    const selList = getSelectedIndicesList();
    if (selList.length === 1 && state.analysis) {
      const selNote = state.analysis.notes[selList[0]];
      if (selNote && !selNote.isRest) {
        getSoundingMidisForNote(selNote).forEach(m => {
          const btn = sc.querySelector(`[data-midi="${m}"]`);
          if (btn) {
            btn.classList.remove('is-note-last');
            btn.classList.add('is-note-selected');
          }
        });
      }
    }
  }

  let pianoScrollThumbTimer = null;
  function scrollPianoToShowMidis(midis) {
    if (!Array.isArray(midis) || midis.length === 0) return;
    const sc = document.getElementById('piano-scroll');
    if (!sc || sc.clientWidth <= 0) return;
    let targetEl = null;
    for (let i = 0; i < midis.length; i++) {
      const el = sc.querySelector(`[data-midi="${midis[i]}"]`);
      if (el) { targetEl = el; break; }
    }
    if (!targetEl) return;
    const keyLeft = targetEl.offsetLeft;
    const keyRight = keyLeft + targetEl.offsetWidth;
    const viewLeft = sc.scrollLeft;
    const viewRight = viewLeft + sc.clientWidth;
    if (keyLeft >= viewLeft && keyRight <= viewRight) return;

    const maxScroll = Math.max(0, sc.scrollWidth - sc.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, Math.round(keyLeft + targetEl.offsetWidth / 2 - sc.clientWidth / 2)));
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof sc.scrollTo !== 'function') {
      sc.scrollLeft = target;
      updatePianoThumb();
    } else {
      sc.scrollTo({ left: target, behavior: 'smooth' });
      if (pianoScrollThumbTimer) clearTimeout(pianoScrollThumbTimer);
      pianoScrollThumbTimer = setTimeout(updatePianoThumb, 450);
    }
  }

  function scrollPianoToOctave(oct) {
    const sc = document.getElementById('piano-scroll');
    if (!sc) return;
    const clamped = Math.max(1, Math.min(5, oct));
    if (sc.clientWidth <= 0) { // κρυφό πιάνο: η θέση εφαρμόζεται μόλις φανεί
      pianoLeftKeys = (clamped - 1) * 7;
      pianoRestorePending = true;
      state.baseOctave = clamped;
      return;
    }
    sc.scrollLeft = (clamped - 1) * 7 * getWhiteKeyWidth();
    pianoRestorePending = false;
    pianoLayoutKw = getWhiteKeyWidth();
    updatePianoThumb();
  }

  function renderPiano() {
    const wrap = document.getElementById('piano-wrap');
    const termWrap = document.getElementById('abc-terminal-wrap');
    const isPiano = state.dockMode === 'piano';
    wrap.style.display = isPiano ? 'flex' : 'none';
    termWrap.style.display = isPiano ? 'none' : 'flex';

    document.querySelectorAll('#dock-mode-seg button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.dockMode === state.dockMode);
    });
    document.querySelectorAll('#dock-practice-seg button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.inputMode === state.inputMode);
    });
    wrap.classList.toggle('is-practice', state.inputMode === 'practice');
    if (!isPiano) {
      updateLineNumbers();
      return;
    }

    const pianoNames = `${state.solfege}/${I18N.getLang()}`;
    if (pianoBuiltForSolfege !== pianoNames) {
      pianoBuiltForSolfege = pianoNames;
      const whitesEl = document.getElementById('piano-whites');
      const blacksEl = document.getElementById('piano-blacks');
      const whiteOffsets = [0, 2, 4, 5, 7, 9, 11];
      const blackOffsets = [
        { pos: 1, semi: 1 }, { pos: 2, semi: 3 },
        { pos: 4, semi: 6 }, { pos: 5, semi: 8 }, { pos: 6, semi: 10 }
      ];
      const cName = state.solfege === 'el' ? solName('Ντο') : 'C';
      let whitesHtml = '';
      let blacksHtml = '';
      const totalOcts = 6; // C1..B6
      for (let o = 0; o < totalOcts; o++) {
        const oct = 1 + o;
        for (let i = 0; i < 7; i++) {
          const midi = (oct + 1) * 12 + whiteOffsets[i];
          const lbl = i === 0 ? `<span class="k-lbl">${cName}${oct}</span>` : '';
          whitesHtml += `<button class="white-key" type="button" data-midi="${midi}" aria-label="${formatMidiName(midi)}">${lbl}</button>`;
        }
        for (const b of blackOffsets) {
          const midi = (oct + 1) * 12 + b.semi;
          blacksHtml += `<button class="black-key" type="button" data-midi="${midi}" style="--after-whites:${o * 7 + b.pos};" aria-label="${formatMidiName(midi)}"></button>`;
        }
      }
      whitesEl.innerHTML = whitesHtml;
      blacksEl.innerHTML = blacksHtml;
      scrollPianoToOctave(state.baseOctave || 3);
    } else {
      updatePianoThumb();
    }
    updatePianoHighlights();
  }

  function renderFretboard() { /* Removed fretboard sidebar; native ABCJS tablature is used instead */ }

  // --- Staff Coordinate Engine ---
  function getSvgPoint(clientX, clientY) {
    const svg = document.querySelector('#abc-paper svg');
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    return ctm ? pt.matrixTransform(ctm.inverse()) : null;
  }

  function getStaffSystems() {
    const svg = document.querySelector('#abc-paper svg');
    if (!svg) return [];
    const staffs = Array.from(svg.querySelectorAll('.abcjs-staff'));
    const numVoices = (state.analysis && state.analysis.voicesMeta.length) || 1;
    let music = -1;
    return staffs.map(st => {
      const b = svgBox(st);
      if (st.classList.contains('abcjs-tab-lines')) return { isTab: true, yTop: b.y, yBottom: b.y + b.height, stepY: 4, xMin: b.x, xMax: b.x + b.width };
      music++;
      const idx = music;
      const vIdx = numVoices > 1 ? (idx % numVoices) : 0;
      const vm = state.analysis && state.analysis.voicesMeta[vIdx];
      const clef = (vm && (vm.clef === 'bass' || vm.clef === 'bass-8')) ? 'bass' : 'treble';
      return { yTop: b.y, yBottom: b.y + b.height, stepY: b.height / 8, xMin: b.x, xMax: b.x + b.width, voiceIdx: vIdx, clef };
    }).filter(s => s.stepY > 1);
  }

  function mapSvgPointToStaffNote(svgPt) {
    const all = getStaffSystems();
    // Στην ταμπλατούρα δεν μπαίνουν νότες, αλλάζει μόνο η θέση
    if (all.some(s => s.isTab && svgPt.y > s.yTop - 6 && svgPt.y < s.yBottom + 6)) return null;
    const systems = all.filter(s => !s.isTab);
    if (systems.length === 0) return null;
    let bestSys = systems[0], bestDist = Infinity;
    for (const s of systems) {
      const d = Math.abs(svgPt.y - (s.yTop + s.yBottom) / 2);
      if (d < bestDist) { bestDist = d; bestSys = s; }
    }
    if (svgPt.x < bestSys.xMin || svgPt.x > bestSys.xMax) return null;
    const k = Math.max(-9, Math.min(16, Math.round((svgPt.y - bestSys.yTop) / bestSys.stepY)));
    const topDiatonic = bestSys.clef === 'bass' ? 26 : 38;
    const diatonic = topDiatonic - k;

    const vm = (state.analysis && state.analysis.voicesMeta[bestSys.voiceIdx]) || getActiveVoiceMeta();
    const midi = M.diatonicToMidi(diatonic, vm.keyStr, null, vm.keyAccMap);
    const snapY = bestSys.yTop + k * bestSys.stepY;

    const voiceNotes = state.analysis ? state.analysis.notes.filter(n => n.voiceIdx === bestSys.voiceIdx) : [];
    const noteEls = Array.from(document.querySelectorAll(`#abc-paper .abcjs-v${bestSys.voiceIdx}.abcjs-note, #abc-paper .abcjs-v${bestSys.voiceIdx}.abcjs-rest`));
    const fallbackEls = noteEls.length > 0 ? noteEls : Array.from(document.querySelectorAll('#abc-paper .abcjs-note, #abc-paper .abcjs-rest'));

    // Η νέα νότα μπαίνει μετά από την τελευταία που είναι αριστερά από το κλικ, στο ίδιο πεντάγραμμο.
    // null: στο τέλος. before: πριν από την πρώτη νότα του κομματιού
    let cursorNoteIdx = null, before = false;
    const inSystem = [];
    for (let i = 0; i < Math.min(fallbackEls.length, voiceNotes.length); i++) {
      const nb = svgBox(fallbackEls[i]);
      const midY = nb.y + nb.height / 2;
      if (midY >= bestSys.yTop - 40 && midY <= bestSys.yBottom + 40) inSystem.push({ pos: i, x: nb.x + nb.width / 2 });
    }
    const onlyRest = voiceNotes.length === 1 && voiceNotes[0].isRest; // παύση που κρατά τη θέση στο κενό πεντάγραμμο
    if (inSystem.length > 0 && !onlyRest) {
      const left = inSystem.filter(q => q.x <= svgPt.x).pop();
      const pos = left ? left.pos : inSystem[0].pos - 1;
      if (pos >= 0 && pos < voiceNotes.length - 1) cursorNoteIdx = voiceNotes[pos].idx;
      else if (pos < 0) { cursorNoteIdx = voiceNotes[0].idx; before = cursorNoteIdx === 0; }
    }
    return { diatonic, midi, snapY, snapX: svgPt.x, k, sys: bestSys, cursorNoteIdx, before, voiceIdx: bestSys.voiceIdx };
  }

  function showGhostNote(mapped) {
    const svg = document.querySelector('#abc-paper svg');
    if (!svg) return;
    clearGhostNote();
    if (!mapped) return;
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'abcp-ghost-note');
    const r = Math.max(4, mapped.sys.stepY * 0.85);
    const ell = document.createElementNS(ns, 'ellipse');
    ell.setAttribute('cx', String(mapped.snapX));
    ell.setAttribute('cy', String(mapped.snapY));
    ell.setAttribute('rx', String(r * 1.25));
    ell.setAttribute('ry', String(r * 0.9));
    const paperAccent = state.theme === 'dark' ? '#7c3aed' : (state.theme === 'slate' ? '#b45309' : '#2980b9');
    ell.setAttribute('fill', paperAccent);
    g.appendChild(ell);
    if (mapped.k <= -2) {
      for (let lk = -2; lk >= mapped.k; lk -= 2) {
        const ly = mapped.sys.yTop + lk * mapped.sys.stepY;
        const ln = document.createElementNS(ns, 'line');
        ln.setAttribute('x1', String(mapped.snapX - r * 2)); ln.setAttribute('x2', String(mapped.snapX + r * 2));
        ln.setAttribute('y1', String(ly)); ln.setAttribute('y2', String(ly));
        ln.setAttribute('stroke', '#334155'); ln.setAttribute('stroke-width', '1.4');
        g.appendChild(ln);
      }
    } else if (mapped.k >= 10) {
      for (let lk = 10; lk <= mapped.k; lk += 2) {
        const ly = mapped.sys.yTop + lk * mapped.sys.stepY;
        const ln = document.createElementNS(ns, 'line');
        ln.setAttribute('x1', String(mapped.snapX - r * 2)); ln.setAttribute('x2', String(mapped.snapX + r * 2));
        ln.setAttribute('y1', String(ly)); ln.setAttribute('y2', String(ly));
        ln.setAttribute('stroke', '#334155'); ln.setAttribute('stroke-width', '1.4');
        g.appendChild(ln);
      }
    }
    svg.appendChild(g);
  }

  function clearGhostNote() {
    document.querySelectorAll('#abc-paper svg .abcp-ghost-note').forEach(el => el.remove());
  }

  let saveTimer = null;
  function saveToStorageImmediate() {
    try {
      localStorage.setItem(LS_ABC, state.abcText);
      localStorage.setItem(LS_SETTINGS, JSON.stringify({
        theme: state.theme,
        solfege: state.solfege,
        lang: savedLang, // undefined → δεν γράφεται
        sound: state.sound,
        baseOctave: state.baseOctave,
        activeDurWhole: state.activeDurWhole,
        activeDotted: state.activeDotted
      }));
      localStorage.setItem(LS_CLEF_CHANGE, state.clefChangeMode);
    } catch (_) { /* ignore quota / disabled storage */ }
  }
  function scheduleStorageSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveToStorageImmediate, 350);
  }
  function loadSavedState() {
    try {
      // One-time migration from legacy v0.1 keys without touching other keys (μόνο για το προεπιλεγμένο πρόθεμα)
      const legacyPrefix = ['noto', 'grafos'].join('');
      const isDefaultPrefix = STORAGE_PREFIX === DEFAULT_STORAGE_PREFIX;
      if (isDefaultPrefix && localStorage.getItem(LS_ABC) === null) {
        const legacyAbc = localStorage.getItem(`${legacyPrefix}.abc`);
        if (typeof legacyAbc === 'string' && legacyAbc.length > 0) {
          localStorage.setItem(LS_ABC, legacyAbc);
        }
      }
      if (isDefaultPrefix && localStorage.getItem(LS_SETTINGS) === null) {
        const legacySet = localStorage.getItem(`${legacyPrefix}.settings`);
        if (typeof legacySet === 'string' && legacySet.length > 0) {
          localStorage.setItem(LS_SETTINGS, legacySet);
        }
      }
      const savedAbc = localStorage.getItem(LS_ABC);
      if (typeof savedAbc === 'string' && savedAbc.length > 0) {
        state.abcText = savedAbc;
      }
      const rawSettings = localStorage.getItem(LS_SETTINGS);
      if (rawSettings) {
        const s = JSON.parse(rawSettings);
        if (s && typeof s === 'object') {
          if (s.theme === 'light' || s.theme === 'dark' || s.theme === 'slate') state.theme = s.theme;
          if (s.solfege === 'el' || s.solfege === 'en') state.solfege = s.solfege;
          if (typeof s.sound === 'string' && SOUND_PRESETS.includes(s.sound)) state.sound = s.sound;
          // Έως την 0.3 η ταμπλατούρα ήταν ρύθμιση οθόνης. Περνά μία φορά στο κείμενο της παρτιτούρας
          const oldTab = s.tabPreset === 'bass4' ? 'bass' : s.tabPreset;
          if (typeof oldTab === 'string' && AT && Object.prototype.hasOwnProperty.call(TAB_LABELS, oldTab) && !readTab()) {
            state.abcText = AT.write(state.abcText, { instrument: oldTab }, TAB_DIRECTIVE || 'tab');
          }
          if (Number.isFinite(s.baseOctave) && s.baseOctave >= 1 && s.baseOctave <= 5) state.baseOctave = s.baseOctave;
          if (Number.isFinite(s.activeDurWhole) && s.activeDurWhole > 0) state.activeDurWhole = s.activeDurWhole;
          if (typeof s.activeDotted === 'boolean') state.activeDotted = s.activeDotted;
        }
      }
      const zDesk = parseInt(localStorage.getItem(LS_ZOOM_DESKTOP) || '', 10);
      if (ZOOM_STEPS.includes(zDesk)) state.zoomDesktop = zDesk;
      const zMob = parseInt(localStorage.getItem(LS_ZOOM_MOBILE) || '', 10);
      if (ZOOM_STEPS.includes(zMob)) state.zoomMobile = zMob;
      const savedClefMode = localStorage.getItem(LS_CLEF_CHANGE);
      if (savedClefMode === 'notes' || savedClefMode === 'positions') state.clefChangeMode = savedClefMode;
    } catch (_) { /* ignore corrupted or disabled localStorage */ }
  }

  function isMobileViewport() { return window.innerWidth <= 767; }
  function getCurrentZoom() { return isMobileViewport() ? state.zoomMobile : state.zoomDesktop; }
  function setCurrentZoom(pct) {
    const val = ZOOM_STEPS.includes(pct) ? pct : 100;
    if (isMobileViewport()) {
      state.zoomMobile = val;
      try { localStorage.setItem(LS_ZOOM_MOBILE, String(val)); } catch (_) {}
    } else {
      state.zoomDesktop = val;
      try { localStorage.setItem(LS_ZOOM_DESKTOP, String(val)); } catch (_) {}
    }
    renderAll();
  }
  function stepZoom(dir) {
    const cur = getCurrentZoom();
    const idx = ZOOM_STEPS.indexOf(cur);
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, (idx >= 0 ? idx : 4) + dir));
    if (ZOOM_STEPS[nextIdx] !== cur) setCurrentZoom(ZOOM_STEPS[nextIdx]);
  }
  function updateZoomUI() {
    const z = getCurrentZoom();
    const atMin = z <= ZOOM_STEPS[0];
    const atMax = z >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
    ['btn-zoom-reset', 'btn-zoom-reset-mob'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = `${z}%`;
    });
    ['btn-zoom-out', 'btn-zoom-out-mob'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = atMin;
    });
    ['btn-zoom-in', 'btn-zoom-in-mob'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = atMax;
    });
  }
  function blankHeaderLinesForDisplay(abc) {
    return String(abc || '').split('\n').map(ln => {
      if (/^\s*[TC]\s*:/.test(ln)) {
        return '%' + ' '.repeat(Math.max(0, ln.length - 1));
      }
      return ln;
    }).join('\n');
  }

  function findInternalBlankLine(text) {
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    let firstNonEmpty = -1;
    let lastNonEmpty = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== '') {
        if (firstNonEmpty < 0) firstNonEmpty = i;
        lastNonEmpty = i;
      }
    }
    if (firstNonEmpty < 0 || lastNonEmpty <= firstNonEmpty) return 0;
    for (let i = firstNonEmpty + 1; i < lastNonEmpty; i++) {
      if (lines[i].trim() === '') return i + 1;
    }
    return 0;
  }

  function fixWrappedEndingNumbers(svg) {
    if (!svg) return;
    const lineBounds = new Map();
    svg.querySelectorAll('.abcjs-staff').forEach(st => {
      const cls = st.getAttribute('class') || '';
      const m = cls.match(/\babcjs-l(\d+)\b/);
      if (!m) return;
      const lineIdx = parseInt(m[1], 10);
      const b = st.getBBox();
      if (b.width <= 0) return;
      const prev = lineBounds.get(lineIdx);
      if (!prev) lineBounds.set(lineIdx, { left: b.x, right: b.x + b.width });
      else {
        prev.left = Math.min(prev.left, b.x);
        prev.right = Math.max(prev.right, b.x + b.width);
      }
    });
    const endings = Array.from(svg.querySelectorAll('g.abcjs-ending')).map(el => {
      const cls = el.getAttribute('class') || '';
      const lm = cls.match(/\babcjs-l(\d+)\b/);
      const vm = cls.match(/\babcjs-v(\d+)\b/);
      const textEl = el.querySelector('text');
      const txt = textEl ? (textEl.textContent || '').trim() : '';
      return {
        el,
        lineIdx: lm ? parseInt(lm[1], 10) : -1,
        voiceIdx: vm ? parseInt(vm[1], 10) : 0,
        textEl,
        txt,
        bbox: el.getBBox()
      };
    });

    endings.forEach(A => {
      if (!A.textEl || !A.txt || A.lineIdx < 0) return;
      const lb = lineBounds.get(A.lineIdx);
      if (!lb) return;
      if (A.bbox.width > 30 || A.bbox.x < lb.right - 18) return;

      const nextLb = lineBounds.get(A.lineIdx + 1);
      if (!nextLb) return;
      const B = endings.find(cand =>
        cand.lineIdx === A.lineIdx + 1 &&
        cand.voiceIdx === A.voiceIdx &&
        (!cand.textEl || !cand.txt) &&
        cand.bbox.x <= nextLb.left + 90
      );
      if (!B) return;

      const tBox = A.textEl.getBBox();
      const origAttrY = parseFloat(A.textEl.getAttribute('y'));
      const dy = Number.isFinite(origAttrY) ? (origAttrY - A.bbox.y) : (tBox.y + tBox.height - A.bbox.y);
      const ns = 'http://www.w3.org/2000/svg';
      const refPath = B.el.querySelector('path');
      if (refPath) {
        const dAttr = refPath.getAttribute('d') || '';
        const hasLeftTick = /v\s*10|V\s*\d+|l\s*0\s*[, ]\s*10/.test(dAttr);
        if (!hasLeftTick) {
          const tick = document.createElementNS(ns, 'path');
          tick.setAttribute('d', `M ${B.bbox.x.toFixed(2)} ${(B.bbox.y + 10).toFixed(2)} L ${B.bbox.x.toFixed(2)} ${B.bbox.y.toFixed(2)}`);
          tick.setAttribute('stroke', refPath.getAttribute('stroke') || '#000000');
          tick.setAttribute('stroke-width', refPath.getAttribute('stroke-width') || '1');
          tick.setAttribute('fill', 'none');
          B.el.insertBefore(tick, B.el.firstChild);
        }
      }

      A.textEl.removeAttribute('transform');
      A.textEl.setAttribute('x', (B.bbox.x + 6).toFixed(2));
      A.textEl.setAttribute('y', (B.bbox.y + dy).toFixed(2));
      A.textEl.querySelectorAll('tspan').forEach(t => t.setAttribute('x', (B.bbox.x + 6).toFixed(2))); // το tspan έχει δική του θέση
      B.el.appendChild(A.textEl);
      A.el.remove();
    });
  }

  function trimSvgToContentWidth(svg, effectiveScale) {
    if (!svg) return;
    const vbStr = svg.getAttribute('viewBox');
    if (!vbStr) return;
    const parts = vbStr.trim().split(/\s+/).map(Number);
    if (parts.length !== 4 || !Number.isFinite(parts[2]) || !Number.isFinite(parts[3])) return;
    const origW = parts[2];
    const origH = parts[3];
    let maxRight = 0;
    svg.querySelectorAll('.abcjs-staff, .abcjs-note, .abcjs-rest, .abcjs-ending, .abcjs-bar').forEach(el => {
      const b = el.getBBox();
      if (b && Number.isFinite(b.x) && Number.isFinite(b.width)) {
        maxRight = Math.max(maxRight, b.x + b.width);
      }
    });
    if (maxRight <= 100) return;
    const targetVbW = Math.min(origW, Math.ceil(maxRight + 14));
    if (targetVbW < origW - 2) {
      svg.setAttribute('viewBox', `${parts[0]} ${parts[1]} ${targetVbW} ${origH}`);
      svg.setAttribute('width', String(Math.ceil(targetVbW * effectiveScale)));
      svg.setAttribute('height', String(Math.ceil(origH * effectiveScale)));
    }
  }

  // --- Main Render (Single Source of Truth: state.abcText) ---
  function renderAll(opts = {}) {
    scheduleStorageSave();
    document.body.className = `theme-${state.theme}`;
    document.querySelectorAll('#settings-theme-seg button, #mob-theme-seg button').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.theme === state.theme);
    });
    const sSel = document.getElementById('sel-sound');
    if (sSel) sSel.value = state.sound;
    const sMob = document.getElementById('sel-sound-mob');
    if (sMob) sMob.value = state.sound;
    document.querySelectorAll('#settings-clef-change-seg button, #mob-clef-change-seg button').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.clefMode === state.clefChangeMode);
    });

    const ed = document.getElementById('abc-text-editor');
    if (!opts.skipEditorValueSync && ed && document.activeElement !== ed) {
      ed.value = state.abcText;
      updateLineNumbers();
    }

    // Multi-tune detection (X:1 ... X:2): warn user that editor works on the first tune only
    const tunesList = M.splitTunes(state.abcText);
    const multiBanner = document.getElementById('multi-tune-banner');
    if (multiBanner) multiBanner.classList.toggle('is-visible', tunesList.length > 1);

    // Check internal blank line (in ABC, a blank line terminates the tune)
    const blankLineNum = tunesList.length <= 1 ? findInternalBlankLine(state.abcText) : 0;
    const blankBanner = document.getElementById('blank-line-banner');
    if (blankBanner) {
      if (blankLineNum > 0) {
        document.getElementById('blank-line-text').textContent = T('Υπάρχει κενή γραμμή στη γραμμή {n} — στο ABC η κενή γραμμή τερματίζει το κομμάτι.', { n: blankLineNum });
        blankBanner.classList.add('is-visible');
      } else {
        blankBanner.classList.remove('is-visible');
      }
    }

    if (typeof ABCJS !== 'undefined') {
      try {
        state.analysis = M.analyzeAbc(state.abcText, ABCJS, { pickupWhole: state.pickupWhole });
        state.audioSchedule = state.analysis && state.analysis.tune ? M.getAudioSchedule(state.analysis.tune) : [];
      } catch (err) {
        console.error('[AbcPentagram] analyzeAbc error:', err);
        showWarnBanner(T('Σφάλμα ανάλυσης ABC — το κείμενό σου έμεινε ακέραιο. Δες τη γραμμή διαγνωστικών.'));
        state.analysis = {
          tune: null,
          hdr: { title: T('Παρτιτούρα'), composer: '', meter: '4/4', unitWhole: 0.125, tempoBpm: 105, keyLine: 'C' },
          staffMode: 'treble', notes: [], bars: [], voicesMeta: [], unevenBars: [],
          errors: [{ line: 1, message: T('Σφάλμα σύνταξης ABC: έλεγξε το κείμενο.'), isError: true }],
          warnings: []
        };
        state.audioSchedule = [];
      }
    }

    syncHeaderInputs();

    const staffSelEl = document.getElementById('sel-staff');
    if (staffSelEl) {
      const vCount = (state.analysis && state.analysis.voicesMeta && state.analysis.voicesMeta.length) || 1;
      const linesAfterK = (() => {
        const arr = String(state.abcText || '').split('\n');
        const kIdx = arr.findIndex(l => /^\s*K\s*:/.test(l));
        return kIdx >= 0 ? arr.slice(kIdx + 1).join('\n') : '';
      })();
      const hasMidTuneClef = /\[K:[^\]]*clef=/i.test(linesAfterK) || /^\s*K\s*:[^\n]*clef=/im.test(linesAfterK);
      const unsupported = vCount > 2 || hasMidTuneClef;
      staffSelEl.disabled = unsupported;
      staffSelEl.title = unsupported
        ? T('Δεν υποστηρίζεται αλλαγή κλειδιού σε αρχείο με περισσότερες από 2 φωνές ή ενδιάμεση αλλαγή κλειδιού')
        : T('Πεντάγραμμο / Κλειδί');
    }

    const tripBtn = document.getElementById('btn-triplet');
    tripBtn.classList.toggle('is-active', state.tripletRemaining > 0);
    tripBtn.textContent = state.tripletRemaining > 0 ? `3 (${state.tripletRemaining})` : '3';

    // Item 3: Green/Red measure status dot on "Χωρισμός σε μέτρα" (no auto banner)
    const rebarDot = document.getElementById('rebar-dot');
    const rebarBtn = document.getElementById('btn-rebar-bars');
    if (rebarDot && rebarBtn) {
      const badBars = (state.analysis && state.analysis.unevenBars) || [];
      const hasErr = badBars.length > 0;
      rebarDot.classList.toggle('is-ok', !hasErr);
      rebarDot.classList.toggle('is-err', hasErr);
      if (hasErr) {
        const nums = [...new Set(badBars.map(b => b.barIdx + 1))].join(', ');
        rebarBtn.title = T('Μέτρα με πρόβλημα ή χωρίς διαστολές: {nums} — πάτα για χωρισμό σε μέτρα', { nums });
      } else {
        rebarBtn.title = T('Όλα τα μέτρα είναι σωστά');
      }
    }

    const voiceSeg = document.getElementById('dock-voice-seg');
    const isGrand = state.analysis && state.analysis.staffMode === 'grand';
    voiceSeg.style.display = isGrand ? 'inline-flex' : 'none';
    voiceSeg.querySelectorAll('button').forEach(b => b.classList.toggle('is-active', parseInt(b.dataset.voice, 10) === state.activeVoice));

    // Diagnostics in ABC Terminal
    const diagEl = document.getElementById('abc-diagnostics');
    diagEl.className = 'abc-diagnostics';
    diagEl.textContent = '';
    if (state.analysis && state.analysis.errors.length > 0) {
      const d = state.analysis.errors[0];
      diagEl.textContent = (d.line ? T('Γραμμή {n}: ', { n: d.line }) : '') + d.message;
      diagEl.classList.add('is-error');
    } else if (state.analysis && state.analysis.warnings.length > 0) {
      const d = state.analysis.warnings[0];
      diagEl.textContent = (d.line ? T('Γραμμή {n}: ', { n: d.line }) : '') + d.message;
      diagEl.classList.add('is-warn');
    }

    // Key-change info banner
    const keyBanner = document.getElementById('key-info-banner');
    if (state.keyInfoText) {
      document.getElementById('key-info-text').textContent = state.keyInfoText;
      keyBanner.classList.add('is-visible');
    } else {
      keyBanner.classList.remove('is-visible');
    }

    // A4.1: Display-only staff when score has 0 notes (never modifies state.abcText)
    let abcForDisplay = state.abcText;
    if (state.analysis && state.analysis.notes.length === 0) {
      if (state.analysis.staffMode === 'grand') {
        abcForDisplay = state.abcText.trimEnd() + '\n%%score {1 2}\nV:1 clef=treble\nx4 |\nV:2 clef=bass\nx4 |';
      } else {
        abcForDisplay = state.abcText.trimEnd() + '\nx4 |';
      }
    }

    // Render SVG directly from abcForDisplay at fixed notebook scale (independent of screen width)
    updateZoomUI();
    if (typeof ABCJS !== 'undefined') {
      const isMob = isMobileViewport();
      const zoomPct = getCurrentZoom();
      const baseStaffPx = isMob ? MOBILE_BASE_STAFF_PX : DESKTOP_BASE_STAFF_PX;
      const effectiveScale = (baseStaffPx / ABCJS_STAFF_UNITS) * (zoomPct / 100);
      const scrollEl = document.getElementById('score-scroll');
      const availPx = Math.max(240, (scrollEl && scrollEl.clientWidth > 40 ? scrollEl.clientWidth - 32 : window.innerWidth - 64));
      const tab = getTab();
      const useTab = Boolean(tab);
      const hasNotes = state.analysis && state.analysis.notes.length > 0;
      const unscaledStaffWidth = Math.max(180, Math.floor((availPx / effectiveScale) - 24));
      const wrapStaffWidth = Math.max(180, Math.floor(availPx - 24));
      const displayAbc = blankHeaderLinesForDisplay(abcForDisplay);
      const renderOpts = {
        scale: effectiveScale,
        add_classes: true,
        staffwidth: hasNotes ? wrapStaffWidth : unscaledStaffWidth,
        paddingtop: 6,
        paddingbottom: 16,
        paddingleft: 12,
        paddingright: 12,
        clickListener: function (abcelem, _tune, _classes, _analysis, _drag, mouseEvent) {
          flushPendingTextSync();
          dismissKeyBanner();
          if (!state.analysis || !abcelem) return;
          const idx = state.analysis.notes.findIndex(n => n.startChar === abcelem.startChar);
          if (idx >= 0) {
            if (mouseEvent && mouseEvent.shiftKey) {
              selectRangeToIndex(idx, { focus: true });
            } else {
              selectNoteByIndex(idx);
            }
          }
        }
      };
      if (hasNotes && !useTab) { // με wrap η ABCJS 6.4.4 χάνει την ταμπλατούρα
        renderOpts.wrap = { minSpacing: 1.5, maxSpacing: 2.8, lastLineLimit: true };
      }
      if (useTab) {
        Object.assign(renderOpts, AT.abcjsOptions(tab, renderOpts));
        if (hasNotes) renderOpts.lineBreaks = AT.lineBreaks(ABCJS, displayAbc, renderOpts);
      }
      let renderOk = false;
      let tune = null;
      tabLayout = null;
      try {
        tune = ABCJS.renderAbc('abc-paper', displayAbc, renderOpts)[0];
        renderOk = true;
      } catch (err) {
        console.warn('[AbcPentagram] renderAbc wrap fallback:', err);
        if (renderOpts.wrap) {
          delete renderOpts.wrap;
          renderOpts.staffwidth = unscaledStaffWidth;
          try {
            ABCJS.renderAbc('abc-paper', displayAbc, renderOpts);
            renderOk = true;
          } catch (err2) {
            console.error('[AbcPentagram] renderAbc error (fallback without wrap):', err2);
          }
        }
      }
      if (renderOk) {
        const renderedSvg = document.querySelector('#abc-paper svg');
        fixWrappedEndingNumbers(renderedSvg);
        if (useTab) {
          // Σε κενή παρτιτούρα το πεντάγραμμο μένει, για να μπει η πρώτη νότα
          tabLayout = AT.finish(renderedSvg, tune, displayAbc, tab, { paper: 'var(--paper-bg)', only: tab.only && hasNotes });
        }
        trimSvgToContentWidth(renderedSvg, effectiveScale);
        if (state.lastRenderError) {
          state.lastRenderError = false;
          const wb = document.getElementById('warn-banner');
          if (wb) wb.classList.remove('is-visible');
        }
      } else {
        state.lastRenderError = true;
        showWarnBanner(T('Σφάλμα σχεδίασης παρτιτούρας — το κείμενο ABC έμεινε ακέραιο.'));
        const paper = document.getElementById('abc-paper');
        if (paper) paper.innerHTML = `<p style="padding:16px;color:#991b1b;font-weight:700;">${T('Αδυναμία σχεδίασης παρτιτούρας — έλεγξε τον κώδικα ABC.')}</p>`;
      }
    }

    renderPiano();
    try { renderSelectionAndCursor(); } catch (err) { console.error('[AbcPentagram] selection render error:', err); }
  }

  function findSvgElementsByNote() {
    const map = new Map();
    if (!state.analysis) return map;
    const notesByVoice = {};
    state.analysis.notes.forEach(n => {
      if (!notesByVoice[n.voiceIdx]) notesByVoice[n.voiceIdx] = [];
      notesByVoice[n.voiceIdx].push(n);
    });

    const numVoices = state.analysis.voicesMeta.length || 1;
    Object.keys(notesByVoice).forEach(vStr => {
      const vIdx = parseInt(vStr, 10);
      const vNotes = notesByVoice[vIdx];
      const q = numVoices > 1
        ? `#abc-paper .abcjs-v${vIdx}.abcjs-note, #abc-paper .abcjs-v${vIdx}.abcjs-rest`
        : '#abc-paper .abcjs-note, #abc-paper .abcjs-rest';
      const els = Array.from(document.querySelectorAll(q));
      vNotes.forEach((n, i) => {
        if (els[i]) map.set(n.idx, els[i]);
      });
    });
    return map;
  }

  function findTabNumbersByNote() {
    const map = new Map();
    if (!state.analysis || !tabLayout || !tabLayout.ok) return map;
    const byStart = new Map(tabLayout.notes.filter(n => n.el).map(n => [n.startChar, n.el]));
    state.analysis.notes.forEach(n => { if (byStart.has(n.startChar)) map.set(n.idx, byStart.get(n.startChar)); });
    return map;
  }

  function getSelectedIndicesList() {
    if (!state.analysis) return [];
    const max = state.analysis.notes.length;
    const arr = [...state.selectedIndices].filter(i => i >= 0 && i < max).sort((a, b) => a - b);
    if (arr.length === 0 && state.selectedNoteIdx >= 0 && state.selectedNoteIdx < max) return [state.selectedNoteIdx];
    return arr;
  }

  function renderSelectionAndCursor() {
    const elMap = findSvgElementsByNote();
    document.querySelectorAll('#abc-paper .abcjs-selected, #abc-paper .abcjs-playing, #abc-paper .abcjs-key-changed, #abc-paper .abcjs-last-inserted').forEach(el => {
      el.classList.remove('abcjs-selected', 'abcjs-playing', 'abcjs-key-changed', 'abcjs-last-inserted');
    });

    // Μαζί με τη νότα φωτίζεται και ο αριθμός της στην ταμπλατούρα
    const numMap = findTabNumbersByNote();
    const mark = (idx, name) => {
      if (elMap.has(idx)) elMap.get(idx).classList.add(name);
      if (numMap.has(idx)) numMap.get(idx).classList.add(name);
    };

    const ln = getLastInsertedNote();
    if (ln) mark(ln.idx, 'abcjs-last-inserted');

    const selList = getSelectedIndicesList();
    selList.forEach(idx => mark(idx, 'abcjs-selected'));
    const playCursorBtn = document.getElementById('btn-play-cursor');
    if (playCursorBtn) {
      const lblSpan = playCursorBtn.querySelector('.hide-narrow-lbl');
      if (selList.length > 1) {
        playCursorBtn.title = T('Αναπαραγωγή επιλεγμένης περιοχής ({n} νότες)', { n: selList.length });
        if (lblSpan) lblSpan.textContent = T('Επιλογή');
      } else {
        playCursorBtn.title = T('Αναπαραγωγή από την επιλεγμένη νότα');
        if (lblSpan) lblSpan.textContent = T('Από εδώ');
      }
    }
    const selNote = getSelectedNote();

    if (state.playingStartChar >= 0 && state.analysis) {
      const pn = state.analysis.notes.find(n => n.startChar === state.playingStartChar);
      if (pn) mark(pn.idx, 'abcjs-playing');
    }

    if (state.keyChangedChars.length > 0 && state.analysis) {
      const chSet = new Set(state.keyChangedChars);
      state.analysis.notes.forEach(n => {
        if (chSet.has(n.startChar) && elMap.has(n.idx)) elMap.get(n.idx).classList.add('abcjs-key-changed');
      });
    }

    // Item 2: Upward position arrow ▲ below the active music staff (no dashed vertical line)
    const svg = document.querySelector('#abc-paper svg');
    if (svg) {
      svg.querySelectorAll('.abcp-abc-cursor, .abcp-pos-arrow').forEach(el => el.remove());
      const isGrand = state.analysis && state.analysis.staffMode === 'grand';
      const wrappers = Array.from(svg.querySelectorAll(':scope > g.abcjs-staff-wrapper'));

      const inActive = selList.filter(i => state.analysis.notes[i].voiceIdx === state.activeVoice);
      const lastSel = (inActive.length > 0 ? inActive : selList).slice(-1)[0];

      let refEl = null;
      let cx = 64;
      let refY = 0;

      if (state.insertBeforeFirst && elMap.has(0)) {
        refEl = elMap.get(0);
        const b = svgBox(refEl);
        cx = Math.max(42, b.x - 5);
        refY = b.y + b.height / 2;
      } else if (lastSel !== undefined && elMap.has(lastSel)) {
        refEl = elMap.get(lastSel);
        const b = svgBox(refEl);
        cx = b.x + b.width + 6;
        refY = b.y + b.height / 2;
      } else if (state.cursorNoteIdx !== null && elMap.has(state.cursorNoteIdx)) {
        refEl = elMap.get(state.cursorNoteIdx);
        const b = svgBox(refEl);
        cx = b.x + b.width + 6;
        refY = b.y + b.height / 2;
      } else if (state.analysis && state.analysis.notes.length > 0) {
        const voiceNotes = state.analysis.notes.filter(n => n.voiceIdx === state.activeVoice);
        const last = voiceNotes[voiceNotes.length - 1] || state.analysis.notes[state.analysis.notes.length - 1];
        if (last && elMap.has(last.idx)) {
          refEl = elMap.get(last.idx);
          const b = svgBox(refEl);
          cx = b.x + b.width + 6;
          refY = b.y + b.height / 2;
        }
      }

      // Find the music staff below which ▲ belongs (never under tablature; active hand in grand piano)
      let arrowY = 84;
      if (wrappers.length > 0) {
        let targetWrap = wrappers[0];
        if (refEl) {
          const wMatch = refEl.closest('g.abcjs-staff-wrapper');
          if (wMatch) targetWrap = wMatch;
        } else {
          targetWrap = wrappers[wrappers.length - 1];
        }
        const wrapStaves = Array.from(targetWrap.querySelectorAll('.abcjs-staff')).filter(s => s.getBBox().height > 2);
        if (wrapStaves.length > 0) {
          let musicStaff = wrapStaves[0];
          if (isGrand && state.activeVoice === 1 && wrapStaves.length >= 2) {
            musicStaff = wrapStaves[1];
          }
          const sb = svgBox(musicStaff);
          arrowY = sb.y + sb.height + 7;
          if (!refEl) cx = sb.x + 56;
        }
      }

      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('class', 'abcp-pos-arrow');
      poly.setAttribute('points', `${cx},${arrowY} ${cx - 5.5},${arrowY + 9} ${cx + 5.5},${arrowY + 9}`);
      const paperAccent = state.theme === 'dark' ? '#7c3aed' : (state.theme === 'slate' ? '#b45309' : '#2980b9');
      poly.setAttribute('fill', paperAccent);
      svg.appendChild(poly);
    }

    if (selList.length > 1) {
      document.getElementById('sel-label').textContent = T('{n} επιλεγμένες', { n: selList.length });
    } else if (selNote) {
      document.getElementById('sel-label').textContent = `${formatNoteObjName(selNote)}${selNote.chord ? ' [' + selNote.chord + ']' : ''}`;
    } else {
      document.getElementById('sel-label').textContent = '—';
    }
    updateSelectionButtonStates();

    const totalNotes = state.analysis ? state.analysis.notes.length : 0;
    const totalBars = state.analysis ? state.analysis.bars.length : 0;
    const metaEl = document.getElementById('score-meta');
    if (metaEl) metaEl.textContent = T('{n} νότες · {m} μέτρα', { n: totalNotes, m: totalBars });
    updatePianoHighlights();
  }

  function computeSelectionCapabilities() {
    const selList = getSelectedIndicesList();
    const notes = state.analysis ? selList.map(i => state.analysis.notes[i]).filter(Boolean) : [];
    const none = notes.length === 0;
    const isSingle = notes.length === 1;
    const isMulti = notes.length > 1;
    const single = isSingle ? notes[0] : null;
    const nonRests = notes.filter(n => !n.isRest && n.pitches && n.pitches.length > 0);
    const anyTuplet = notes.some(n => n.inTuplet);

    const caps = {
      hasSelection: !none,
      isSingle,
      isMulti,
      canPitchUp: false, pitchUpTitle: T('Ημιτόνιο πάνω (↑)'),
      canPitchDown: false, pitchDownTitle: T('Ημιτόνιο κάτω (↓)'),
      canDurInc: false, durIncTitle: T('Μεγαλύτερη αξία (Shift+↑)'),
      canDurDec: false, durDecTitle: T('Μικρότερη αξία (Shift+↓)'),
      canSetDur: false, setDurTitle: T('Αλλαγή αξίας'),
      canSharp: false, sharpTitle: T('Δίεση (♯)'),
      canFlat: false, flatTitle: T('Ύφεση (♭)'),
      canNat: false, natTitle: T('Φυσική (♮)'),
      canDelete: !none, deleteTitle: none ? T('Δεν υπάρχει επιλεγμένη νότα') : T('Διαγραφή (Del)'),
      canChord: isSingle, chordTitle: none ? T('Δεν υπάρχει επιλεγμένη νότα') : (isMulti ? T('Ισχύει μόνο για μία νότα') : T('Συγχορδία στην επιλεγμένη νότα')),
      chordMode: 'join',
      canChordJoinSplit: false,
      chordJoinSplitTitle: T('Επίλεξε 2 ή περισσότερες συνεχόμενες νότες'),
      chordJoinSplitLabel: T('Ένωση νοτών'),
      chordJoinSplitKbd: 'Ctrl+G'
    };

    if (isSingle && single && !single.isRest && single.isChord) {
      caps.chordMode = 'split';
      caps.chordJoinSplitLabel = T('Χωρισμός νοτών');
      caps.chordJoinSplitKbd = 'Ctrl+Shift+G';
      const sv = M.validateSplitChordNote(single);
      if (sv.ok) {
        caps.canChordJoinSplit = true;
        caps.chordJoinSplitTitle = T('Χωρισμός σε ξεχωριστές νότες (Ctrl+Shift+G)');
      } else {
        caps.chordJoinSplitTitle = sv.reason;
      }
    } else if (isMulti) {
      const jv = M.validateJoinNotesSelection(state.abcText, state.analysis, selList);
      if (jv.ok) {
        caps.canChordJoinSplit = true;
        caps.chordJoinSplitTitle = T('Ένωση νοτών: ακούγονται μαζί (Ctrl+G)');
      } else {
        caps.chordJoinSplitTitle = jv.reason;
      }
    }

    if (none) {
      caps.pitchUpTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.pitchDownTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.durIncTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.durDecTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.setDurTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.sharpTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.flatTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      caps.natTitle = T('Δεν υπάρχει επιλεγμένη νότα');
      return caps;
    }

    // Pitch up / down (keyboard bounds: 24..96 = C1..C7)
    if (nonRests.length === 0) {
      caps.pitchUpTitle = T('Δεν ισχύει για παύση');
      caps.pitchDownTitle = T('Δεν ισχύει για παύση');
    } else {
      const maxMidi = Math.max(...nonRests.flatMap(n => n.pitches.map(p => p.midi)));
      const minMidi = Math.min(...nonRests.flatMap(n => n.pitches.map(p => p.midi)));
      if (maxMidi >= 96) {
        caps.pitchUpTitle = T('Στο ανώτατο όριο του κλαβιέ');
      } else {
        caps.canPitchUp = true;
      }
      if (minMidi <= 24) {
        caps.pitchDownTitle = T('Στο κατώτατο όριο του κλαβιέ');
      } else {
        caps.canPitchDown = true;
      }
    }

    // Duration step up / down
    if (anyTuplet) {
      caps.durIncTitle = T('Δεν αλλάζει η αξία σε τρίηχο');
      caps.durDecTitle = T('Δεν αλλάζει η αξία σε τρίηχο');
      caps.setDurTitle = T('Δεν αλλάζει η αξία σε τρίηχο');
    } else {
      caps.canSetDur = true;
      const allCanInc = notes.every(n => M.getSteppedDuration(n.durationWhole, 1) !== null);
      const allCanDec = notes.every(n => M.getSteppedDuration(n.durationWhole, -1) !== null);
      if (allCanInc) caps.canDurInc = true;
      else caps.durIncTitle = isSingle ? T('Είναι ήδη ολόκληρο') : T('Κάποια νότα είναι ήδη ολόκληρο');
      if (allCanDec) caps.canDurDec = true;
      else caps.durDecTitle = isSingle ? T('Είναι ήδη 32ο') : T('Κάποια νότα είναι ήδη 32ο');
    }

    // Accidentals (♯ ♭ ♮)
    if (isMulti) {
      caps.sharpTitle = T('Ισχύει μόνο για μία νότα');
      caps.flatTitle = T('Ισχύει μόνο για μία νότα');
      caps.natTitle = T('Ισχύει μόνο για μία νότα');
    } else if (single.isRest || !single.pitches.length) {
      caps.sharpTitle = T('Δεν ισχύει για παύση');
      caps.flatTitle = T('Δεν ισχύει για παύση');
      caps.natTitle = T('Δεν ισχύει για παύση');
    } else if (single.isChord) {
      caps.sharpTitle = T('Δεν ισχύει για ακόρντο');
      caps.flatTitle = T('Δεν ισχύει για ακόρντο');
      caps.natTitle = T('Δεν ισχύει για ακόρντο');
    } else {
      const p = single.pitches[0];
      const oct = Math.floor(p.diatonic / 7);
      const li = ((p.diatonic % 7) + 7) % 7;
      const natMidi = (oct + 1) * 12 + M.LETTER_SEMIS[li];
      const diff = p.midi - natMidi;
      if (diff === 1) caps.sharpTitle = T('Η νότα έχει ήδη δίεση');
      else caps.canSharp = true;
      if (diff === -1) caps.flatTitle = T('Η νότα έχει ήδη ύφεση');
      else caps.canFlat = true;
      if (diff === 0) caps.natTitle = T('Η νότα είναι ήδη φυσική');
      else caps.canNat = true;
    }

    return caps;
  }

  function updateSelectionButtonStates() {
    const c = computeSelectionCapabilities();
    const setBtn = (id, enabled, title) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.disabled = !enabled;
      el.title = title;
    };
    setBtn('btn-pitch-up', c.canPitchUp, c.pitchUpTitle);
    setBtn('btn-pitch-down', c.canPitchDown, c.pitchDownTitle);
    setBtn('btn-dur-inc', c.canDurInc, c.durIncTitle);
    setBtn('btn-dur-dec', c.canDurDec, c.durDecTitle);
    const dotEl = document.getElementById('btn-dur-dot');
    if (dotEl) {
      dotEl.disabled = !c.canSetDur;
      dotEl.title = c.canSetDur ? T('Παρεστιγμένο (.)') : c.setDurTitle;
      const selNote = c.isSingle ? getSelectedNote() : null;
      const isDot = Boolean(selNote && [1, 0.5, 0.25, 0.125, 0.0625, 0.03125].some(bd => Math.abs(selNote.durationWhole - bd * 1.5) < 0.002));
      dotEl.classList.toggle('is-active', isDot);
    }
    setBtn('btn-acc-sharp', c.canSharp, c.sharpTitle);
    setBtn('btn-acc-flat', c.canFlat, c.flatTitle);
    setBtn('btn-acc-nat', c.canNat, c.natTitle);
    setBtn('btn-delete-note', c.canDelete, c.deleteTitle);
    setBtn('btn-chord-modal', c.canChord, c.chordTitle);
    const jBtn = document.getElementById('btn-chord-join-split');
    if (jBtn) {
      jBtn.disabled = !c.canChordJoinSplit;
      jBtn.title = c.chordJoinSplitTitle;
      jBtn.setAttribute('aria-label', c.chordJoinSplitTitle);
      const u = jBtn.querySelector('use');
      if (u) u.setAttribute('href', c.chordMode === 'split' ? '#ic-chord-split' : '#ic-chord-join');
    }
    const jMenu = document.getElementById('btn-chord-join-menu');
    if (jMenu) {
      jMenu.disabled = !c.canChordJoinSplit;
      jMenu.title = c.chordJoinSplitTitle;
      const u = jMenu.querySelector('use');
      if (u) u.setAttribute('href', c.chordMode === 'split' ? '#ic-chord-split' : '#ic-chord-join');
      const lbl = jMenu.querySelector('.mi-main > span');
      if (lbl) lbl.textContent = c.chordJoinSplitLabel;
      const kbd = jMenu.querySelector('.kbd');
      if (kbd) kbd.textContent = c.chordJoinSplitKbd;
    }
  }

  // Item 1: New note inherits previous note/rest base duration (never dotted, never triplet; default 1/4)
  function getInheritedNoteDuration(cIdx, vIdx) {
    if (!state.analysis || !state.analysis.notes.length) return 0.25;
    let prev = null;
    if (typeof cIdx === 'number' && cIdx >= 0 && state.analysis.notes[cIdx] && state.analysis.notes[cIdx].voiceIdx === vIdx) {
      prev = state.analysis.notes[cIdx];
    } else {
      const vNotes = state.analysis.notes.filter(n => n.voiceIdx === vIdx);
      prev = vNotes.length > 0 ? vNotes[vNotes.length - 1] : null;
    }
    if (!prev || !prev.durationWhole) return 0.25;
    // Do not inherit a whole-measure placeholder rest in an otherwise empty voice
    const vNotesAll = state.analysis.notes.filter(n => n.voiceIdx === vIdx);
    if (vNotesAll.length === 1 && prev.isRest && prev.durationWhole >= 0.99) return 0.25;
    let d = prev.durationWhole;
    if (prev.inTuplet) d = d * 1.5; // undo triplet 2/3 scaling -> base note value
    const cleanDurs = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
    for (const bd of cleanDurs) {
      if (d >= bd - 0.0005) return bd;
    }
    return 0.03125;
  }

  // --- Mutations (Surgical Text Edits) ---
  function applyTextMutation(nextText, nextSelIdx, nextCursorIdx, nextSelSet, opts) {
    const preSel = (opts && opts.preSel) ? opts.preSel : captureSelection();
    if (!(opts && opts.keepClefBanner)) dismissClefBanner();
    if (!(opts && opts.keepKeyBanner)) dismissKeyBanner();
    if (!(opts && opts.keepMxlBanner)) dismissMxlBanner();
    state.abcText = nextText;
    state.dirty = true;
    state.rebarDismissed = false;
    if (nextSelSet instanceof Set) {
      state.selectedIndices = new Set(nextSelSet);
      const sorted = [...nextSelSet].sort((a, b) => a - b);
      state.selectedNoteIdx = typeof nextSelIdx === 'number' ? nextSelIdx : (sorted.length ? sorted[0] : -1);
    } else if (typeof nextSelIdx !== 'undefined') {
      state.selectedNoteIdx = nextSelIdx;
      state.selectedIndices = nextSelIdx >= 0 ? new Set([nextSelIdx]) : new Set();
    }
    if (typeof nextCursorIdx !== 'undefined') state.cursorNoteIdx = nextCursorIdx;
    const ed = document.getElementById('abc-text-editor');
    if (ed) ed.value = state.abcText;
    updateLineNumbers();
    renderAll({ skipEditorValueSync: true });
    if (!(opts && opts.skipHistory)) pushHistory(preSel);
    syncEditorSelectionToScore();
  }

  function insertNote(midi, diatonicOpt, cursorNoteIdxOpt, voiceIdxOpt) {
    flushPendingTextSync();
    dismissKeyBanner();

    // Item 7: Block piano insertion while an internal blank line hides notes
    if (M.splitTunes(state.abcText).length <= 1 && findInternalBlankLine(state.abcText) > 0) {
      const bEl = document.getElementById('blank-line-banner');
      if (bEl) bEl.classList.add('is-visible');
      return;
    }

    const vIdx = (typeof voiceIdxOpt === 'number') ? voiceIdxOpt : state.activeVoice;

    // A3.1: If filling 2nd or 3rd slot of an active triplet, replace the placeholder rest z
    if (state.tripletRemaining > 0 && state.tripletRemaining < 3 && state.tripletSlotChars.length > 0 && state.analysis) {
      const targetStartChar = state.tripletSlotChars.shift();
      const slotNote = state.analysis.notes.find(n => n.startChar >= targetStartChar && n.isRest);
      if (slotNote) {
        const repRes = M.replaceNotePitchInSlice(state.abcText, state.analysis, slotNote.idx, midi, diatonicOpt);
        state.tripletRemaining--;
        if (repRes.ok) {
          if (midi !== null) state.lastInsertedRef = getVoiceNotePos(state.analysis, slotNote.idx);
          applyTextMutation(repRes.abcText, slotNote.idx, slotNote.idx);
          const n = getSelectedNote();
          if (n && !n.isRest && n.pitches[0]) playTone(n.pitches[0].midi + getVoiceOctaveShift(n.clef), 0.28);
          return;
        }
      }
      state.tripletRemaining = 0;
      state.tripletSlotChars = [];
    }

    const cIdx = (typeof cursorNoteIdxOpt !== 'undefined') ? cursorNoteIdxOpt : state.cursorNoteIdx;
    const isTripletStart = state.tripletRemaining === 3;
    const insMode = state.insertBeforeFirst ? 'before' : 'after';
    const nextDur = isTripletStart ? 0.125 : (state.insertBeforeFirst ? 0.25 : getInheritedNoteDuration(cIdx, vIdx));
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const preSel = captureSelection();

    const res = M.insertNoteInAbc(state.abcText, state.analysis, {
      midi,
      diatonic: diatonicOpt,
      durWhole: nextDur,
      dotted: false,
      voiceIdx: vIdx,
      cursorNoteIdx: cIdx,
      insertMode: insMode,
      pickupWhole: state.pickupWhole,
      tripletStart: isTripletStart
    }, ABCJS);

    if (!res.ok) {
      showWarnBanner(res.message || T('Δεν βρέθηκε ασφαλές σημείο εισαγωγής.'));
      return;
    }

    state.insertBeforeFirst = false;
    state.activeVoice = vIdx;

    if (isTripletStart) {
      const tempAn = M.analyzeAbc(res.abcText, ABCJS, { pickupWhole: state.pickupWhole });
      const firstTrip = tempAn.notes.findIndex(n => n.voiceIdx === vIdx && n.startChar >= res.insertedAt);
      if (firstTrip >= 0 && firstTrip + 2 < tempAn.notes.length) {
        state.tripletRemaining = 2;
        state.tripletSlotChars = [
          tempAn.notes[firstTrip + 1].startChar,
          tempAn.notes[firstTrip + 2].startChar
        ];
        if (midi !== null) {
          state.lastInsertedRef = getVoiceNotePos(tempAn, firstTrip);
        } else if (prevRef && prevRef.voiceIdx === vIdx) {
          const tripPos = getVoiceNotePos(tempAn, firstTrip);
          if (tripPos && tripPos.voiceNotePos <= prevRef.voiceNotePos) {
            state.lastInsertedRef = { voiceIdx: vIdx, voiceNotePos: prevRef.voiceNotePos + 3 };
          }
        }
        applyTextMutation(res.abcText, firstTrip, firstTrip);
        const n = getSelectedNote();
        if (n && !n.isRest && n.pitches[0]) playTone(n.pitches[0].midi + getVoiceOctaveShift(n.clef), 0.28);
        return;
      }
    }

    applyTextMutation(res.abcText, undefined, undefined, undefined, { skipHistory: true, preSel });

    if (state.analysis && state.analysis.notes.length > 0) {
      let pickedIdx = state.analysis.notes.length - 1;
      if (typeof res.insertedAt === 'number') {
        const found = state.analysis.notes.findIndex(n => n.voiceIdx === vIdx && n.startChar >= res.insertedAt);
        if (found >= 0) pickedIdx = found;
      }
      state.selectedNoteIdx = pickedIdx;
      state.selectedIndices = new Set([pickedIdx]);
      state.cursorNoteIdx = (cIdx === null && insMode !== 'before') ? null : pickedIdx;
      const pickedRef = getVoiceNotePos(state.analysis, pickedIdx);
      if (midi !== null) {
        state.lastInsertedRef = pickedRef;
      } else if (prevRef && pickedRef && pickedRef.voiceIdx === prevRef.voiceIdx && pickedRef.voiceNotePos <= prevRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: prevRef.voiceIdx, voiceNotePos: prevRef.voiceNotePos + 1 };
      } else {
        state.lastInsertedRef = prevRef;
      }
      const n = getSelectedNote();
      if (n && !n.isRest && n.pitches[0]) {
        playTone(n.pitches[0].midi + getVoiceOctaveShift(n.clef), 0.28);
      }
      renderSelectionAndCursor();
    }
    pushHistory(preSel);
  }

  function doJoinNotesToChord() {
    flushPendingTextSync();
    dismissKeyBanner();
    const caps = computeSelectionCapabilities();
    if (!caps.canChordJoinSplit || caps.chordMode !== 'join') return false;
    const selList = getSelectedIndicesList();
    const preSel = captureSelection();
    const firstRef = getVoiceNotePos(state.analysis, selList[0]);
    const lastRef = getVoiceNotePos(state.analysis, selList[selList.length - 1]);
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const res = M.joinNotesToChordInAbc(state.abcText, state.analysis, selList, ABCJS);
    if (!res.ok) return false;
    const mergedCount = selList.length;
    if (prevRef && firstRef && lastRef && prevRef.voiceIdx === firstRef.voiceIdx) {
      if (prevRef.voiceNotePos >= firstRef.voiceNotePos && prevRef.voiceNotePos <= lastRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: firstRef.voiceIdx, voiceNotePos: firstRef.voiceNotePos };
      } else if (prevRef.voiceNotePos > lastRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: prevRef.voiceIdx, voiceNotePos: prevRef.voiceNotePos - (mergedCount - 1) };
      }
    }
    const targetIdx = selList[0];
    applyTextMutation(res.abcText, targetIdx, targetIdx, new Set([targetIdx]), { skipHistory: true, preSel });
    const chordNote = getSelectedNote();
    if (chordNote && !chordNote.isRest && chordNote.pitches.length) {
      const sh = getVoiceOctaveShift(chordNote.clef);
      chordNote.pitches.forEach(p => playTone(p.midi + sh, 0.28));
    }
    pushHistory(preSel);
    return true;
  }

  function doSplitChordToNotes() {
    flushPendingTextSync();
    dismissKeyBanner();
    const caps = computeSelectionCapabilities();
    if (!caps.canChordJoinSplit || caps.chordMode !== 'split') return false;
    const selList = getSelectedIndicesList();
    const targetIdx = selList[0];
    const preSel = captureSelection();
    const targetRef = getVoiceNotePos(state.analysis, targetIdx);
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const res = M.splitChordToNotesInAbc(state.abcText, state.analysis, targetIdx, ABCJS);
    if (!res.ok) return false;
    const count = res.splitCount || 1;
    if (prevRef && targetRef && prevRef.voiceIdx === targetRef.voiceIdx) {
      if (prevRef.voiceNotePos === targetRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: targetRef.voiceIdx, voiceNotePos: targetRef.voiceNotePos };
      } else if (prevRef.voiceNotePos > targetRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: prevRef.voiceIdx, voiceNotePos: prevRef.voiceNotePos + (count - 1) };
      }
    }
    const nextSet = new Set();
    for (let k = 0; k < count; k++) nextSet.add(targetIdx + k);
    applyTextMutation(res.abcText, targetIdx, targetIdx + count - 1, nextSet, { skipHistory: true, preSel });
    for (let k = 0; k < count; k++) {
      const sn = state.analysis && state.analysis.notes[targetIdx + k];
      if (sn && !sn.isRest && sn.pitches[0]) playTone(sn.pitches[0].midi + getVoiceOctaveShift(sn.clef), 0.24);
    }
    pushHistory(preSel);
    return true;
  }

  function stepSelectedPitch(dir) {
    flushPendingTextSync();
    dismissKeyBanner();
    const caps = computeSelectionCapabilities();
    if (dir > 0 && !caps.canPitchUp) return;
    if (dir < 0 && !caps.canPitchDown) return;
    const selList = getSelectedIndicesList();
    if (selList.length === 0) return;
    const prevSet = new Set(selList);
    const res = applyPerVoice(selList, (t, a, idxs) => M.changePitchRangeInAbc(t, a, idxs, dir));
    if (!res.ok) return;
    applyTextMutation(res.abcText, state.selectedNoteIdx, state.cursorNoteIdx, prevSet);
    const updated = getSelectedNote();
    if (updated && !updated.isRest && updated.pitches.length) {
      const sh = getVoiceOctaveShift(updated.clef);
      updated.pitches.forEach(p => playTone(p.midi + sh, 0.22));
      scrollPianoToShowMidis(getSoundingMidisForNote(updated));
    }
  }

  function toggleSelectedDot() {
    const caps = computeSelectionCapabilities();
    if (!caps.canSetDur) return;
    const selN = getSelectedNote();
    if (!selN) return;
    flushPendingTextSync();
    dismissKeyBanner();
    const baseDurs = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
    let targetDur = selN.durationWhole * 1.5;
    for (const bd of baseDurs) {
      if (Math.abs(selN.durationWhole - bd * 1.5) < 0.002) { targetDur = bd; break; }
    }
    const res = M.changeDurationInAbc(state.abcText, state.analysis, selN.idx, targetDur, ABCJS);
    if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
    applyTextMutation(res.abcText, selN.idx, state.cursorNoteIdx);
  }

  function stepSelectedDuration(stepDir) {
    flushPendingTextSync();
    dismissKeyBanner();
    const caps = computeSelectionCapabilities();
    if (stepDir > 0 && !caps.canDurInc) return;
    if (stepDir < 0 && !caps.canDurDec) return;
    const selList = getSelectedIndicesList();
    if (selList.length === 0) return;
    const prevSet = new Set(selList);
    const res = M.stepDurationRangeInAbc(state.abcText, state.analysis, selList, stepDir, ABCJS);
    if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
    applyTextMutation(res.abcText, state.selectedNoteIdx, state.cursorNoteIdx, prevSet);
  }

  function setSelectedAccidental(acc) {
    flushPendingTextSync();
    dismissKeyBanner();
    const caps = computeSelectionCapabilities();
    if (acc === '#' && !caps.canSharp) return;
    if (acc === 'b' && !caps.canFlat) return;
    if (acc === 'n' && !caps.canNat) return;
    const n = getSelectedNote();
    if (!n) return;
    const res = M.changePitchInAbc(state.abcText, state.analysis, n.idx, 0, false, acc);
    if (!res.ok) return;
    applyTextMutation(res.abcText, n.idx, state.cursorNoteIdx);
    const updated = getSelectedNote();
    if (updated && updated.pitches.length) {
      const sh = getVoiceOctaveShift(updated.clef);
      updated.pitches.forEach(p => playTone(p.midi + sh, 0.22));
    }
  }

  // --- Playback using ABCJS setUpAudio({ chordsOff: true }) ---
  let playbackBus = null; // όλες οι νότες της αναπαραγωγής περνούν από εδώ, για να σωπαίνουν μαζί
  function silencePlaybackBus() {
    if (!playbackBus) return;
    const bus = playbackBus;
    playbackBus = null;
    const now = bus.context.currentTime;
    bus.gain.setValueAtTime(1, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.03);
    setTimeout(() => bus.disconnect(), 200);
  }

  function stopPlayback() {
    silencePlaybackBus();
    state.playingTimers.forEach(t => clearTimeout(t));
    state.playingTimers = [];
    state.playingStartChar = -1;
    document.getElementById('btn-stop').disabled = true;
    renderSelectionAndCursor();
  }

  // Οι ήχοι από στολίδια (τρίλια, μορντέντε, αποτζιατούρα) έρχονται από την ABCJS χωρίς θέση στο κείμενο.
  // Εδώ κάθε ήχος παίρνει τη νότα στην οποία ανήκει (owner). Το state.audioSchedule δεν αλλάζει.
  function getScheduleWithOwners() {
    const notes = state.analysis.notes.filter(n => !n.isRest);
    const voiceByChar = new Map(notes.map(n => [n.startChar, n.voiceIdx]));
    const tracks = new Map();
    state.audioSchedule.forEach(ev => {
      if (!tracks.has(ev.trackIdx)) tracks.set(ev.trackIdx, []);
      tracks.get(ev.trackIdx).push({ ...ev, owner: typeof ev.startChar === 'number' ? ev.startChar : null, isReal: typeof ev.startChar === 'number' });
    });
    const all = [];
    tracks.forEach(evs => {
      let prev = null;
      evs.forEach((ev, i) => {
        if (ev.isReal) { prev = ev.startChar; all.push(ev); return; }
        const nextEv = evs.slice(i + 1).find(x => x.isReal);
        const next = nextEv ? nextEv.startChar : null;
        const voice = voiceByChar.get(prev !== null ? prev : next);
        const inVoice = notes.filter(n => voice === undefined || n.voiceIdx === voice);
        const after = inVoice.find(n => prev === null || n.startChar > prev);
        if (after && (next === null || after.startChar <= next)) ev.owner = after.startChar;
        else {
          const before = inVoice.filter(n => next !== null && n.startChar < next).pop();
          ev.owner = before ? before.startChar : next;
        }
        all.push(ev);
      });
    });
    return all.sort((x, y) => x.start - y.start);
  }

  function getFirstStarts(all) {
    const first = new Map();
    [true, false].forEach(real => all.forEach(ev => {
      if (ev.isReal === real && ev.owner !== null && !first.has(ev.owner)) first.set(ev.owner, ev.start);
    }));
    return first;
  }

  // Μόνο οι επιλεγμένες νότες, μία φορά, με τη σειρά τους. Μέσα σε επανάληψη κάθε νότα υπάρχει στο πρόγραμμα
  // πολλές φορές: κρατάμε το πρώτο πέρασμα, και ό,τι δεν είναι επιλεγμένο ανάμεσα δεν αφήνει κενό χρόνου.
  function getSelectionPlaybackEvents(selList) {
    const EPS = 0.0001;
    const notes = state.analysis.notes;
    const durByChar = new Map(selList.map(i => [notes[i].startChar, notes[i].durationWhole || 0]));
    const selVoices = new Set(selList.map(i => notes[i].voiceIdx));
    const voiceByChar = new Map(notes.map(n => [n.startChar, n.voiceIdx]));
    const all = getScheduleWithOwners();
    const firstStart = getFirstStarts(all);
    const chosen = new Set(all.filter(ev => {
      if (!durByChar.has(ev.owner)) return false;
      const rel = Math.abs(ev.start - firstStart.get(ev.owner));
      return rel < EPS || rel < durByChar.get(ev.owner) - EPS;
    }));
    const out = [];
    let cut = 0;
    let skipFrom = null;
    for (const ev of all) {
      if (chosen.has(ev)) {
        if (skipFrom !== null && ev.start > skipFrom + EPS) cut += ev.start - skipFrom;
        skipFrom = null;
        out.push({ ...ev, start: ev.start - cut });
      } else if (out.length > 0 && skipFrom === null && selVoices.has(voiceByChar.get(ev.owner))
        && ev.start > out[out.length - 1].start + cut + EPS) {
        skipFrom = ev.start;
      }
    }
    return out;
  }

  // Από πού αρχίζει το «Από εδώ». Σε παύση ή στο δεύτερο μισό σύζευξης: η επόμενη νότα της ίδιας φωνής. Καμία → null
  function getStartFromNote(sel) {
    const all = getScheduleWithOwners();
    const own = all.filter(ev => ev.owner === sel.startChar);
    if (own.length > 0) {
      const first = getFirstStarts(all).get(sel.startChar);
      return Math.min(...own.filter(ev => Math.abs(ev.start - first) < Math.max(sel.durationWhole || 0, 0.0002) - 0.0001).map(ev => ev.start), first);
    }
    const voiceByChar = new Map(state.analysis.notes.map(n => [n.startChar, n.voiceIdx]));
    const later = all.filter(ev => ev.owner !== null && ev.owner > sel.startChar && voiceByChar.get(ev.owner) === sel.voiceIdx);
    if (later.length === 0) return null;
    const nextChar = Math.min(...later.map(ev => ev.owner));
    return Math.min(...later.filter(ev => ev.owner === nextChar).map(ev => ev.start));
  }

  function startPlayback(fromCursor) {
    flushPendingTextSync();
    stopPlayback();
    if (!state.audioSchedule || state.audioSchedule.length === 0) return;

    const bpm = (state.analysis && state.analysis.hdr && state.analysis.hdr.tempoBpm) || 105;
    const wholeSec = (60 / bpm) * 4;
    let startOffset = 0;
    let events = null;

    if (fromCursor) {
      const selList = getSelectedIndicesList();
      if (selList.length > 1 && state.analysis) {
        events = getSelectionPlaybackEvents(selList);
        if (events.length > 0) startOffset = events[0].start;
      } else {
        const sel = getSelectedNote();
        if (sel && state.analysis) {
          const from = getStartFromNote(sel);
          if (from === null) { state.lastPlaybackEvents = []; return; }
          startOffset = from;
        }
      }
    }

    if (!events) events = state.audioSchedule.filter(ev => ev.start >= startOffset - 0.0001);
    state.lastPlaybackEvents = events.map(ev => ({ start: ev.start, duration: ev.duration, pitch: ev.pitch, startChar: ev.startChar }));
    if (events.length === 0) return;

    document.getElementById('btn-stop').disabled = false;
    const audioCtx = getAudioCtx();
    if (audioCtx) {
      playbackBus = audioCtx.createGain();
      playbackBus.connect(audioCtx.destination);
    }
    const bus = playbackBus;
    let maxEndMs = 0;

    events.forEach(ev => {
      const atMs = Math.max(0, (ev.start - startOffset) * wholeSec * 1000);
      const durSec = Math.max(0.06, ev.duration * wholeSec * 0.9);
      maxEndMs = Math.max(maxEndMs, atMs + durSec * 1000);
      state.playingTimers.push(setTimeout(() => {
        if (typeof ev.startChar === 'number') {
          state.playingStartChar = ev.startChar;
          renderSelectionAndCursor();
        }
        playTone(ev.pitch, durSec, bus);
      }, atMs));
    });

    state.playingTimers.push(setTimeout(stopPlayback, maxEndMs + 100));
  }

  window.__getAudioSchedule = function () { return state.audioSchedule; };
  window.__getLastPlaybackEvents = function () { return state.lastPlaybackEvents; };
  window.__getAbcText = function () { return state.abcText; };

  // Επίσημη διεπαφή για σελίδα που φιλοξενεί τον editor.
  // loadText: νέα αφετηρία. Το κείμενο φορτώνεται, το ιστορικό αρχίζει από αυτό (η αναίρεση δεν γυρίζει στο προηγούμενο
  // κομμάτι) και δεν εμφανίζεται ερώτηση. Επιστρέφει false, χωρίς καμία αλλαγή, αν δεν δοθεί κείμενο.
  // getText: το κείμενο όπως είναι τώρα, μαζί με ό,τι μόλις γράφτηκε στο τερματικό.
  // getTabView / setTabView: 'score' (παρτιτούρα), 'both' (παρτιτούρα και ταμπλατούρα), 'only' (μόνο ταμπλατούρα). Η προβολή γράφεται
  // στο κείμενο. setTabView('both', 'bouzouki4') ή ('both', 'custom', 'D, A, D'): το όργανο χρειάζεται μόνο αν δεν έχει οριστεί ήδη.
  // Επιστρέφει false, χωρίς αλλαγή, αν δεν είναι γνωστό το όργανο.
  window.AbcEditor = Object.freeze({
    getText() { flushPendingTextSync(); return state.abcText; },
    getTabView() { flushPendingTextSync(); return AT ? AT.getView(state.abcText) : 'score'; },
    setTabView(view, instrument, strings) { return applyTabView(view, instrument, strings); },
    loadText(text) {
      if (typeof text !== 'string' || text.trim() === '') return false;
      clearTimeout(textSyncTimer);
      textSyncTimer = null;
      stopPlayback();
      closeModal();
      closePopovers();
      state.pickupWhole = 0;
      state.tripletRemaining = 0;
      state.tripletSlotChars = [];
      state.history = [];
      state.historyPos = -1;
      loadCleanTune(text);
      return true;
    },
    // setLanguage('el' | 'en') → true/false. Δεν αποθηκεύεται: τη θυμάται η σελίδα που την ορίζει.
    setLanguage
  });

  // --- Modals (XSS-Safe) ---
  function openModal(html) {
    document.getElementById('modal-card').innerHTML = html;
    document.getElementById('modal-scrim').classList.add('is-open');
  }
  function closeModal() {
    document.getElementById('modal-scrim').classList.remove('is-open');
  }

  function openChordModal() {
    const n = getSelectedNote();
    if (!n) return;
    const cur = n.chord || '';
    const k = n.keyStr || 'C';
    const suggestions = KEY_CHORDS[k] || KEY_CHORDS[''];
    openModal(`
      <div class="modal-head"><strong>${T('Συγχορδία πάνω από τη νότα')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body">
        <div style="font-size:0.84rem;color:var(--text-muted);">${T('Προτάσεις από την τονικότητα:')}</div>
        <div class="chord-grid">
          ${suggestions.map(c => `<button class="btn ${c === cur ? 'is-active' : ''}" type="button" data-pick-chord="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
        </div>
        <label style="font-size:0.84rem;font-weight:700;">${T('Ή γράψε ελεύθερα:')}
          <input id="inp-chord-free" class="ctl-input" style="width:100%;margin-top:4px;" placeholder="${T('π.χ. Dm7, A7, F#m')}">
        </label>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-clear-chord>${T('Αφαίρεση')}</button>
        <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
        <button class="btn btn-primary" type="button" data-apply-chord>${T('Εφαρμογή')}</button>
      </div>
    `);
    document.getElementById('inp-chord-free').value = cur;
  }

  const BEAT_NAMES = {
    1: ['ολόκληρο', 'ολόκληρα'], 2: ['μισό', 'μισά'], 4: ['τέταρτο', 'τέταρτα'], 8: ['όγδοο', 'όγδοα'],
    16: ['δέκατο έκτο', 'δέκατα έκτα'], 32: ['τριακοστό δεύτερο', 'τριακοστά δεύτερα']
  };
  function openMeterModal() {
    const cur = /^\(?([\d+\s]+)\)?\s*\/\s*(\d+)$/.exec(String(state.analysis ? state.analysis.hdr.meter : '').trim());
    const beats = cur ? cur[1].replace(/\s/g, '') : '4';
    const den = cur && BEAT_NAMES[cur[2]] ? cur[2] : '4';
    const presets = ['5/8', '6/8', '11/8', '12/8', '5/4', '2+2+3/8', '3+2+2/8', '2+2+2+3/8'];
    openModal(`
      <div class="modal-head"><strong>${T('Δικό σου μέτρο')}</strong><button class="btn" type="button" data-close aria-label="${T('Κλείσιμο')}">✕</button></div>
      <div class="modal-body">
        <div class="chord-grid">
          ${presets.map(m => `<button class="btn" type="button" data-pick-meter="${m}">${m}</button>`).join('')}
        </div>
        <div style="display:flex;gap:10px;align-items:flex-end;">
          <label style="flex:1;min-width:0;font-size:0.84rem;font-weight:700;">${T('Χτύποι')}
            <input id="inp-meter-beats" class="ctl-input" style="width:100%;margin-top:4px;" maxlength="24" autocomplete="off" placeholder="${T('π.χ. 11 ή 3+2+2')}">
          </label>
          <label style="font-size:0.84rem;font-weight:700;">${T('Αξία')}
            <select id="sel-meter-den" class="ctl-input" style="display:block;margin-top:4px;">
              ${Object.keys(BEAT_NAMES).map(d => `<option value="${d}">${d} (${T(BEAT_NAMES[d][1])})</option>`).join('')}
            </select>
          </label>
        </div>
        <div id="meter-preview" role="status" style="font-size:0.84rem;min-height:1.3em;"></div>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
        <button class="btn btn-primary" type="button" data-apply-meter>${T('Εφαρμογή')}</button>
      </div>
    `);
    const inp = document.getElementById('inp-meter-beats');
    const sel = document.getElementById('sel-meter-den');
    inp.value = beats;
    sel.value = den;
    const refresh = () => {
      const r = M.parseCustomMeter(inp.value, sel.value);
      document.getElementById('meter-preview').textContent = r.ok
        ? T('{meter} — {n} {unit} σε κάθε μέτρο', { meter: r.abc, n: r.beats, unit: T(BEAT_NAMES[r.den][r.beats === 1 ? 0 : 1]) })
        : r.error;
      document.querySelector('[data-apply-meter]').disabled = !r.ok;
    };
    inp.addEventListener('input', refresh);
    sel.addEventListener('change', refresh);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyMeterModal(); } });
    document.querySelectorAll('[data-pick-meter]').forEach(b => b.addEventListener('click', () => {
      const [n, d] = b.dataset.pickMeter.split('/');
      inp.value = n; sel.value = d; refresh();
    }));
    refresh();
    inp.focus(); inp.select();
  }
  function applyMeterModal() {
    const r = M.parseCustomMeter(document.getElementById('inp-meter-beats').value, document.getElementById('sel-meter-den').value);
    if (!r.ok) return;
    closeModal();
    flushPendingTextSync();
    if (state.analysis && state.analysis.hdr.meter === r.abc) return;
    dismissKeyBanner();
    applyTextMutation(M.updateHeaderInAbc(state.abcText, 'meter', r.abc));
  }

  function openTabModal() {
    const dir = readTab();
    const start = dir && dir.tuning ? AT.tuningToText(dir.tuning.strings) : 'D, A, D G A d';
    const presets = [['Κιθάρα DADGAD', 'D, A, D G A d'], ['Κιθάρα Drop D', 'D, A, D G B e'], ['Μπουζούκι 4χ Ρε-Σολ-Σι-Μι', 'D, G, B, E'], ['Λαούτο', 'C, G, D A'], ['Βιολί / Μαντολίνο', 'G, D A e'], ['Μπάσο 5χ', 'B,,, E,, A,, D, G,']];
    openModal(`
      <div class="modal-head"><strong>${T('Δικό σου κούρδισμα')}</strong><button class="btn" type="button" data-close aria-label="${T('Κλείσιμο')}">✕</button></div>
      <div class="modal-body">
        <div class="chord-grid">
          ${presets.map(([n, t]) => `<button class="btn" type="button" data-pick-tuning="${t}">${T(n)}</button>`).join('')}
        </div>
        <label style="font-size:0.84rem;font-weight:700;">${T('Χορδές, από τη χαμηλή προς την ψηλή')}
          <input id="inp-tab-tuning" class="ctl-input" style="width:100%;margin-top:4px;" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${T('π.χ. D A D G A D ή Ρε Λα Ρε')}">
        </label>
        <div style="display:flex;gap:8px;align-items:center;font-size:0.84rem;">
          <span>${T('Οκτάβα')}</span>
          <button class="btn" type="button" data-tuning-oct="-1" aria-label="${T('Μία οκτάβα κάτω')}">−</button>
          <button class="btn" type="button" data-tuning-oct="1" aria-label="${T('Μία οκτάβα πάνω')}">+</button>
          <span id="tab-preview" role="status" style="min-height:1.3em;"></span>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
        <button class="btn btn-primary" type="button" data-apply-tab>${T('Εφαρμογή')}</button>
      </div>
    `);
    const inp = document.getElementById('inp-tab-tuning');
    inp.value = start;
    const refresh = () => {
      const r = AT.parseTuning(inp.value);
      document.getElementById('tab-preview').textContent = r.ok ? r.midis.map(formatMidiName).join(' · ') : M.tabErrorText(r);
      document.querySelector('[data-apply-tab]').disabled = !r.ok;
    };
    inp.addEventListener('input', refresh);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyTabModal(); } });
    document.querySelectorAll('[data-pick-tuning]').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.pickTuning; refresh(); }));
    document.querySelectorAll('[data-tuning-oct]').forEach(b => b.addEventListener('click', () => {
      const r = AT.parseTuning(inp.value);
      if (!r.ok) return;
      const next = AT.shiftTuning(r, Number(b.dataset.tuningOct));
      if (Math.min(...next.midis) < 21 || Math.max(...next.midis) > 100) return;
      inp.value = AT.tuningToText(next.strings);
      refresh();
    }));
    refresh();
    inp.focus(); inp.select();
  }
  function applyTabModal() {
    const r = AT.parseTuning(document.getElementById('inp-tab-tuning').value);
    if (!r.ok) return;
    closeModal();
    applyTab({ instrument: 'custom', strings: r.strings });
  }

  function openPartModal() {
    const presets = [T('Εισαγωγή', null, 'μέρος'), T('Κουπλέ'), T('Ρεφρέν'), T('Γέφυρα')];
    openModal(`
      <div class="modal-head"><strong>${T('Ετικέτα μέρους')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body">
        <div class="chord-grid">
          ${presets.map(p => `<button class="btn" type="button" data-pick-part="${escapeHtml(p)}">${escapeHtml(p)}</button>`).join('')}
        </div>
        <label style="font-size:0.84rem;font-weight:700;">${T('Ή ελεύθερο κείμενο:')}
          <input id="inp-part-free" class="ctl-input" style="width:100%;margin-top:4px;" placeholder="${T('π.χ. Σόλο, Φινάλε')}">
        </label>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
        <button class="btn btn-primary" type="button" data-apply-part>${T('Εφαρμογή')}</button>
      </div>
    `);
  }

  let pendingLoadText = null;
  let pendingLoadMxlMeta = null;
  let isOpeningFile = false;
  function requestLoadAbcText(text, skipDirtyCheck, mxlMeta) {
    if (!skipDirtyCheck && state.dirty) {
      pendingLoadText = text;
      pendingLoadMxlMeta = mxlMeta || null;
      openModal(`
        <div class="modal-head"><strong>${T('Μη αποθηκευμένες αλλαγές')}</strong><button class="btn" type="button" data-close>✕</button></div>
        <div class="modal-body"><p style="margin:0;line-height:1.5;">${T('Υπάρχουν αλλαγές που δεν έχουν αποθηκευτεί. Θέλεις να ανοίξεις τη νέα παρτιτούρα;')}</p></div>
        <div class="modal-foot">
          <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
          <button class="btn btn-primary" type="button" data-confirm-open-dirty>${T('Άνοιγμα')}</button>
        </div>
      `);
      return;
    }

    const tunes = M.splitTunes(text);
    if (tunes.length > 1) {
      openModal(`
        <div class="modal-head"><strong>${T('Επιλογή κομματιού ({n})', { n: tunes.length })}</strong><button class="btn" type="button" data-close>✕</button></div>
        <div class="modal-body" id="tune-picker-list"></div>
        <div class="modal-foot"><button class="btn" type="button" data-close>${T('Ακύρωση')}</button></div>
      `);
      const listEl = document.getElementById('tune-picker-list');
      tunes.forEach(t => {
        const btn = document.createElement('button');
        btn.className = 'btn';
        btn.type = 'button';
        btn.style.justifyContent = 'flex-start';
        btn.textContent = `${t.x}. ${t.title}`;
        btn.addEventListener('click', () => {
          closeModal();
          loadCleanTune(t.raw);
          if (mxlMeta) showMxlBanner(mxlMeta);
        });
        listEl.appendChild(btn);
      });
      return;
    }

    closeModal();
    loadCleanTune(tunes[0] ? tunes[0].raw : text);
    if (mxlMeta) showMxlBanner(mxlMeta);
  }

  function loadCleanTune(raw) {
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    const normalized = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    state.abcText = normalized;
    state.dirty = false;
    state.lastInsertedRef = null;
    state.insertBeforeFirst = false;
    state.selectedNoteIdx = 0;
    state.selectedIndices = new Set([0]);
    state.cursorNoteIdx = null;
    state.activeVoice = 0;
    state.keyInfoText = '';
    state.keyChangedChars = [];
    state.rebarDismissed = false;
    const ed = document.getElementById('abc-text-editor');
    if (ed) ed.value = normalized;
    updateLineNumbers();
    renderAll({ skipEditorValueSync: true });
    if (!state.analysis || state.analysis.notes.length === 0) {
      state.selectedNoteIdx = -1;
      state.selectedIndices = new Set();
      renderSelectionAndCursor();
    }
    syncOctaveToClef();
    renderPiano();
    pushHistory();
  }

  function decodeAbcBuffer(buffer) {
    if (buffer.byteLength > 500 * 1024) return null;
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
    catch (_) {
      try { return new TextDecoder('windows-1253').decode(buffer); }
      catch (e) { return new TextDecoder('utf-8').decode(buffer); }
    }
  }

  function readAbcFileObject(file) {
    if (!file || isOpeningFile) return;
    const isMxl = /\.(mxl|musicxml|xml)$/i.test(file.name || '');
    if (!isMxl && file.size > 500 * 1024) {
      openModal(`
        <div class="modal-head"><strong>${T('Πολύ μεγάλο αρχείο')}</strong><button class="btn" type="button" data-close>✕</button></div>
        <div class="modal-body"><p style="margin:0;">${T('Το μέγιστο επιτρεπόμενο μέγεθος είναι 500 KB.')}</p></div>
        <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Εντάξει')}</button></div>
      `);
      return;
    }
    if (isMxl) {
      isOpeningFile = true;
      const inp = document.getElementById('inp-open-file');
      if (inp) inp.disabled = true;
      const mxlEl = document.getElementById('mxl-info-banner');
      const mxlTxt = document.getElementById('mxl-info-text');
      if (mxlEl && mxlTxt) {
        mxlTxt.textContent = T('Άνοιγμα αρχείου…');
        mxlEl.classList.add('is-visible');
      }
    }
    const reader = new FileReader();
    reader.onerror = () => {
      if (isMxl) {
        isOpeningFile = false;
        dismissMxlBanner();
        const inp = document.getElementById('inp-open-file');
        if (inp) inp.disabled = false;
        openModal(`
          <div class="modal-head"><strong>${T('Αδυναμία ανοίγματος')}</strong><button class="btn" type="button" data-close>✕</button></div>
          <div class="modal-body"><p style="margin:0;">${T('Το αρχείο δεν διαβάστηκε.')}</p></div>
          <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Εντάξει')}</button></div>
        `);
      }
    };
    reader.onload = async () => {
      if (!isMxl) {
        const txt = decodeAbcBuffer(reader.result);
        if (txt === null) return;
        // Κάθε παρτιτούρα ABC έχει γραμμή K: — αλλιώς το αρχείο (π.χ. PDF) θα αντικαθιστούσε την ανοιχτή
        if (!/^[ \t\uFEFF]*K:/m.test(txt)) {
          openModal(`
            <div class="modal-head"><strong>${T('Αδυναμία ανοίγματος')}</strong><button class="btn" type="button" data-close>✕</button></div>
            <div class="modal-body"><p style="margin:0;">${T('Το αρχείο δεν είναι παρτιτούρα ABC ή MusicXML.')}</p></div>
            <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Εντάξει')}</button></div>
          `);
          return;
        }
        requestLoadAbcText(txt, false, null);
        return;
      }
      try {
        if (!window.MxlImport || typeof window.MxlImport.importMusicXml !== 'function') {
          throw { userMessage: T('Δεν φορτώθηκε ο μετατροπέας MusicXML.') };
        }
        const res = await window.MxlImport.importMusicXml(reader.result);
        isOpeningFile = false;
        dismissMxlBanner();
        requestLoadAbcText(res.abc, false, { total: res.total, diff: res.diff, drums: res.drums });
      } catch (e) {
        isOpeningFile = false;
        dismissMxlBanner();
        const inp = document.getElementById('inp-open-file');
        if (inp) inp.disabled = false;
        const msg = (e && e.userMessage) ? e.userMessage : T('Το αρχείο δεν ανοίγει. Ίσως είναι χαλασμένο.');
        openModal(`
          <div class="modal-head"><strong>${T('Αδυναμία ανοίγματος')}</strong><button class="btn" type="button" data-close>✕</button></div>
          <div class="modal-body"><p style="margin:0;">${escHtml(msg)}</p></div>
          <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Εντάξει')}</button></div>
        `);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function openLoadModal() {
    openModal(`
      <div class="modal-head"><strong>${T('Άνοιγμα παρτιτούρας')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body">
        <div id="drop-zone-modal" class="drop-zone">
          ${T('Αρχείο ABC ή MusicXML (.mxl) από MuseScore, Sibelius, Finale')}
          <div style="margin-top:8px;">
            <input id="inp-open-file" type="file" accept=".abc,.txt,.mxl,.musicxml,.xml,text/plain,application/xml,text/xml">
          </div>
        </div>
        <label style="font-size:0.84rem;font-weight:700;">${T('Ή επικόλλησε κείμενο ABC:')}
          <textarea id="inp-paste-abc" class="code-textarea" style="min-height:120px;margin-top:4px;" spellcheck="false" placeholder="${T('X:1&#10;T:Τίτλος&#10;M:4/4&#10;K:C&#10;C D E F |')}"></textarea>
        </label>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
        <button class="btn btn-primary" type="button" data-load-pasted>${T('Φόρτωση κειμένου')}</button>
      </div>
    `);
    document.getElementById('inp-open-file').addEventListener('change', e => readAbcFileObject(e.target.files[0]));
    const dz = document.getElementById('drop-zone-modal');
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz.addEventListener('drop', e => {
      e.preventDefault(); dz.classList.remove('is-dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) readAbcFileObject(e.dataTransfer.files[0]);
    });
  }

  function sanitizeFilename(raw) {
    const cleaned = String(raw || '')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .replace(/^\.+|\.+$/g, '');
    return cleaned || 'partitura';
  }

  let pdfLibsPromise = null;
  let pdfFontBase64 = null;
  let pdfFontCodepoints = null;

  function parseTtfCmap(buf) {
    const dv = new DataView(buf);
    const numTables = dv.getUint16(4, false);
    let cmapOffset = -1;
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      const tag = String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3));
      if (tag === 'cmap') { cmapOffset = dv.getUint32(off + 8, false); break; }
    }
    const cps = new Set();
    if (cmapOffset < 0) return cps;
    const numSub = dv.getUint16(cmapOffset + 2, false);
    for (let i = 0; i < numSub; i++) {
      const subOff = cmapOffset + 4 + i * 8;
      const pid = dv.getUint16(subOff, false);
      const eid = dv.getUint16(subOff + 2, false);
      const tblOff = cmapOffset + dv.getUint32(subOff + 4, false);
      const fmt = dv.getUint16(tblOff, false);
      if ((pid === 3 && (eid === 1 || eid === 10)) || pid === 0) {
        if (fmt === 4) {
          const segCount = dv.getUint16(tblOff + 6, false) / 2;
          const endCodesOff = tblOff + 14;
          const startCodesOff = endCodesOff + segCount * 2 + 2;
          const idDeltaOff = startCodesOff + segCount * 2;
          const idRangeOff = idDeltaOff + segCount * 2;
          for (let s = 0; s < segCount; s++) {
            const end = dv.getUint16(endCodesOff + s * 2, false);
            const start = dv.getUint16(startCodesOff + s * 2, false);
            const delta = dv.getInt16(idDeltaOff + s * 2, false);
            const roff = dv.getUint16(idRangeOff + s * 2, false);
            if (start === 0xFFFF && end === 0xFFFF) continue;
            for (let c = start; c <= end; c++) {
              let gid = 0;
              if (roff === 0) gid = (c + delta) & 0xFFFF;
              else {
                const gAddr = idRangeOff + s * 2 + roff + (c - start) * 2;
                gid = dv.getUint16(gAddr, false);
                if (gid !== 0) gid = (gid + delta) & 0xFFFF;
              }
              if (gid !== 0) cps.add(c);
            }
          }
        } else if (fmt === 12) {
          const nGroups = dv.getUint32(tblOff + 12, false);
          for (let g = 0; g < nGroups; g++) {
            const go = tblOff + 16 + g * 12;
            const sc = dv.getUint32(go, false);
            const ec = dv.getUint32(go + 4, false);
            for (let c = sc; c <= Math.min(ec, 0x10FFFF); c++) cps.add(c);
          }
        }
      }
    }
    return cps;
  }

  function bakeCssTransformsToSvgAttr(svgEl) {
    svgEl.querySelectorAll('*').forEach(el => {
      if (!el.style || !el.style.transform) return;
      const cssTf = el.style.transform.trim();
      if (!cssTf || cssTf === 'none') return;
      const orig = (el.style.transformOrigin || '').trim();
      const nums = orig.match(/-?\d*\.?\d+/g);
      const ox = nums && nums[0] ? parseFloat(nums[0]) : 0;
      const oy = nums && nums[1] ? parseFloat(nums[1]) : 0;
      const existing = (el.getAttribute('transform') || '').trim();
      const baked = (ox !== 0 || oy !== 0)
        ? `translate(${ox}, ${oy}) ${cssTf} translate(${-ox}, ${-oy})`
        : cssTf;
      el.setAttribute('transform', existing ? `${existing} ${baked}` : baked);
      el.style.transform = '';
      el.style.transformOrigin = '';
    });
  }

  function loadLocalScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(T('Αποτυχία φόρτωσης {src}', { src })));
      document.head.appendChild(s);
    });
  }
  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    const chunk = 0x8000;
    let bin = '';
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  async function ensurePdfLibs() {
    if (window.location.protocol === 'file:') {
      throw new Error('FILE_PROTOCOL_PDF');
    }
    if (!pdfLibsPromise) {
      pdfLibsPromise = (async () => {
        if (!window.jspdf || !window.jspdf.jsPDF) {
          await loadLocalScript('libs/jspdf.umd.min.js');
        }
        if (!window.jspdf?.jsPDF?.API?.svg && !window.svg2pdf) {
          await loadLocalScript('libs/svg2pdf.umd.min.js');
        }
        if (!pdfFontBase64) {
          const resp = await fetch('libs/DejaVuSans.ttf');
          if (!resp.ok) throw new Error(T('Αποτυχία φόρτωσης γραμματοσειράς'));
          const buf = await resp.arrayBuffer();
          pdfFontCodepoints = parseTtfCmap(buf);
          pdfFontBase64 = arrayBufferToBase64(buf);
        }
        if (document.fonts && document.fonts.load) {
          try { await document.fonts.load('16px AbcpPdfFont'); } catch (_) {}
        }
      })();
    }
    return pdfLibsPromise;
  }

  function showFeedbackCard() {
    if (!FEEDBACK_FORM_URL) return;
    const card = document.getElementById('feedback-card');
    const link = document.getElementById('feedback-card-link');
    if (link) link.href = FEEDBACK_FORM_URL;
    if (card) card.classList.add('is-visible');
  }

  async function exportPdf() {
    const errEl = document.getElementById('save-pdf-error');
    const btn = document.querySelector('[data-download-pdf]');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (btn) { btn.disabled = true; btn.textContent = T('Δημιουργία PDF…'); }
    const host = document.getElementById('pdf-render-host');
    try {
      await ensurePdfLibs();
      host.innerHTML = '';
      const pdfTab = getTab();
      const usePdfTab = Boolean(pdfTab);
      const TARGET_STAFF_MM = 7.0;
      const pdfMarginX = 15;
      const pdfMarginY = 15;
      const pdfUsableW = 210 - pdfMarginX * 2; // 180mm
      const pdfUsableH = 297 - pdfMarginY * 2; // 267mm
      const pdfStaffWidth = Math.floor((pdfUsableW / (TARGET_STAFF_MM / ABCJS_STAFF_UNITS)) - 12);
      const pdfOpts = {
        scale: 1,
        staffwidth: pdfStaffWidth,
        add_classes: true,
        paddingtop: 12,
        paddingbottom: 12,
        paddingleft: 6,
        paddingright: 6,
        format: {
          titlefont: 'AbcpPdfFont 20',
          subtitlefont: 'AbcpPdfFont 16',
          composerfont: 'AbcpPdfFont 14',
          gchordfont: 'AbcpPdfFont 12',
          vocalfont: 'AbcpPdfFont 13',
          tempofont: 'AbcpPdfFont 15 bold'
        }
      };
      if (usePdfTab) {
        pdfOpts.format.tablabelfont = 'AbcpPdfFont 9';
        Object.assign(pdfOpts, AT.abcjsOptions(pdfTab, pdfOpts));
      } else {
        pdfOpts.wrap = { minSpacing: 1.5, maxSpacing: 2.8, preferredMeasuresPerLine: 4, lastLineLimit: true };
      }
      // Item 5: Wrap long barless lines cleanly for PDF ONLY (never alters state.abcText)
      let hadBarlessWrap = false;
      const wrapBarlessAbcForPdf = (src) => {
        return String(src || '').split('\n').map(line => {
          const t = line.trim();
          if (!t || t.startsWith('%') || /^[A-Za-z]\s*:/.test(t) || t.includes('|')) return line;
          const toks = t.split(/\s+/);
          if (toks.length <= 16) return line;
          hadBarlessWrap = true;
          const chunks = [];
          for (let i = 0; i < toks.length; i += 16) chunks.push(toks.slice(i, i + 16).join(' '));
          return chunks.join('\n');
        }).join('\n');
      };
      const pdfAbc = wrapBarlessAbcForPdf(state.abcText);
      if (hadBarlessWrap) delete pdfOpts.wrap;
      let pdfTune = null;
      if (usePdfTab && !hadBarlessWrap) pdfOpts.lineBreaks = AT.lineBreaks(ABCJS, pdfAbc, pdfOpts);
      try {
        pdfTune = ABCJS.renderAbc(host, pdfAbc, pdfOpts)[0];
      } catch (wrapErr) {
        console.warn('[AbcPentagram] PDF renderAbc wrap fallback:', wrapErr);
        if (pdfOpts.wrap) {
          delete pdfOpts.wrap;
          host.innerHTML = '';
          ABCJS.renderAbc(host, pdfAbc, pdfOpts);
        } else {
          throw wrapErr;
        }
      }
      const svg = host.querySelector('svg');
      if (!svg) throw new Error(T('Κενή παρτιτούρα'));
      fixWrappedEndingNumbers(svg);
      let pdfOnlyTab = false;
      if (usePdfTab) pdfOnlyTab = AT.finish(svg, pdfTune, pdfAbc, pdfTab, { paper: 'white' }).only;

      // B2.1: Verify every rendered text character exists in DejaVuSans.ttf cmap
      if (pdfFontCodepoints && pdfFontCodepoints.size > 0) {
        const missingSet = new Set();
        svg.querySelectorAll('text').forEach(tEl => {
          const txt = tEl.textContent || '';
          for (const ch of txt) {
            if (/\s/.test(ch)) continue;
            const cp = ch.codePointAt(0);
            if (!pdfFontCodepoints.has(cp)) missingSet.add(ch);
          }
        });
        if (missingSet.size > 0) {
          throw new Error(`MISSING_GLYPHS:${Array.from(missingSet).join(' ')}`);
        }
      }

      // B2.2: Convert CSS transform + transform-origin (e.g. tempo notehead) to SVG transform attributes
      bakeCssTransformsToSvgAttr(svg);

      // Remove any interactive overlays & enforce black-on-white + AbcpPdfFont
      svg.querySelectorAll('.abcp-abc-cursor, .abcp-pos-arrow, .abcp-ghost-note').forEach(el => el.remove());
      svg.querySelectorAll('.abcjs-selected, .abcjs-playing, .abcjs-key-changed').forEach(el => {
        el.classList.remove('abcjs-selected', 'abcjs-playing', 'abcjs-key-changed');
      });
      svg.querySelectorAll('text, tspan').forEach(el => {
        el.setAttribute('font-family', 'AbcpPdfFont');
        el.style.fontFamily = 'AbcpPdfFont, sans-serif';
        const fill = (el.getAttribute('fill') || '').toLowerCase();
        if (!fill || fill === 'currentcolor' || fill === '#e8e8e8' || fill === '#ffffff' || fill === '#fff') {
          el.setAttribute('fill', '#000000');
        }
      });
      svg.querySelectorAll('path, line, rect, circle, ellipse, polygon, polyline').forEach(el => {
        el.classList.remove('abcjs-note_selected');
        const fill = (el.getAttribute('fill') || '').toLowerCase();
        const stroke = (el.getAttribute('stroke') || '').toLowerCase();
        if (fill === 'currentcolor' || fill === '#e8e8e8' || fill === '#ffffff' || fill === '#fff') {
          el.setAttribute('fill', '#000000');
        }
        if (stroke === 'currentcolor' || stroke === '#e8e8e8' || stroke === '#ffffff' || stroke === '#fff') {
          el.setAttribute('stroke', '#000000');
        }
      });

      const vb = (svg.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
      const rect = svg.getBBox();
      const svgW = (vb.length === 4 && vb[2] > 0) ? vb[2] : Math.max(760, rect.width + 24);
      const svgTotalH = (vb.length === 4 && vb[3] > 0) ? vb[3] : Math.max(120, rect.y + rect.height + 24);

      // B2.3: Group systems by actual .abcjs-staff-wrapper (handles {1 2}, (1 2), single staff)
      const wrapperEls = Array.from(svg.querySelectorAll(':scope > g.abcjs-staff-wrapper'));
      const systems = [];
      if (wrapperEls.length > 0) {
        wrapperEls.forEach((el, idx) => {
          const b = svgBox(el);
          if (b.height > 0) systems.push({ idx, top: b.y, bottom: b.y + b.height });
        });
      } else {
        const staffEls = Array.from(svg.querySelectorAll('.abcjs-staff'));
        staffEls.forEach((el, idx) => {
          const b = svgBox(el);
          if (b.height > 0) systems.push({ idx, top: b.y, bottom: b.y + b.height });
        });
      }
      systems.sort((a, b) => a.top - b.top);

      const slices = [];
      if (systems.length === 0) {
        slices.push({ startY: 0, endY: svgTotalH, sysIndices: [] });
      } else {
        for (let i = 0; i < systems.length; i++) {
          const startY = i === 0 ? 0 : (systems[i - 1].bottom + systems[i].top) / 2;
          const endY = i === systems.length - 1 ? svgTotalH : (systems[i].bottom + systems[i + 1].top) / 2;
          slices.push({ startY, endY, sysIndices: [systems[i].idx] });
        }
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      doc.addFileToVFS('DejaVuSans.ttf', pdfFontBase64);
      doc.addFont('DejaVuSans.ttf', 'AbcpPdfFont', 'normal');
      doc.addFont('DejaVuSans.ttf', 'AbcpPdfFont', 'bold');
      doc.addFont('DejaVuSans.ttf', 'AbcpPdfFont', 'italic');
      doc.addFont('DejaVuSans.ttf', 'AbcpPdfFont', 'bolditalic');
      doc.setFont('AbcpPdfFont', 'normal');

      const marginX = pdfMarginX;
      const marginY = pdfMarginY;
      const usableW = pdfUsableW; // 180mm
      const usableH = pdfUsableH; // 267mm
      const firstPdfStaff = svg.querySelector('.abcjs-staff');
      const svgStaffH = (!pdfOnlyTab && firstPdfStaff && firstPdfStaff.getBBox().height > 5) ? firstPdfStaff.getBBox().height : ABCJS_STAFF_UNITS;
      let scale = TARGET_STAFF_MM / svgStaffH;
      if (svgW * scale > usableW) scale = usableW / svgW;
      const drawW = svgW * scale;

      const pages = [];
      let curStart = slices[0].startY;
      let curEnd = slices[0].endY;
      let curSet = new Set(slices[0].sysIndices);
      for (let i = 1; i < slices.length; i++) {
        const nextEnd = slices[i].endY;
        if ((nextEnd - curStart) * scale <= usableH) {
          curEnd = nextEnd;
          slices[i].sysIndices.forEach(id => curSet.add(id));
        } else {
          pages.push({ startY: curStart, endY: curEnd, sysSet: curSet });
          curStart = slices[i].startY;
          curEnd = slices[i].endY;
          curSet = new Set(slices[i].sysIndices);
        }
      }
      pages.push({ startY: curStart, endY: curEnd, sysSet: curSet });

      const svgNs = 'http://www.w3.org/2000/svg';
      for (let p = 0; p < pages.length; p++) {
        if (p > 0) doc.addPage();
        const pg = pages[p];
        const sliceH = Math.max(10, pg.endY - pg.startY);
        const clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', svgNs);
        clone.setAttribute('viewBox', `0 ${pg.startY} ${svgW} ${sliceH}`);
        clone.setAttribute('width', String(svgW));
        clone.setAttribute('height', String(sliceH));
        clone.setAttribute('overflow', 'hidden');

        // B2.3: Remove systems & top headers that do not belong on this page (< 1 MB output)
        if (wrapperEls.length > 0) {
          const cloneWrappers = Array.from(clone.querySelectorAll(':scope > g.abcjs-staff-wrapper'));
          cloneWrappers.forEach((wEl, idx) => {
            if (!pg.sysSet.has(idx)) wEl.remove();
          });
          if (p > 0) {
            const origChildren = Array.from(clone.children);
            for (const ch of origChildren) {
              if (ch.classList && ch.classList.contains('abcjs-staff-wrapper')) break;
              if (ch.tagName !== 'defs' && ch.tagName !== 'style') ch.remove();
            }
          }
        }

        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, 210, 297, 'F');
        await doc.svg(clone, { x: marginX, y: marginY, width: drawW, height: sliceH * scale });
      }

      const title = (state.analysis && state.analysis.hdr && state.analysis.hdr.title) || '';
      doc.save(`${sanitizeFilename(title)}.pdf`);
      showFeedbackCard();
    } catch (err) {
      const msg = String(err && err.message || '');
      if (msg !== 'FILE_PROTOCOL_PDF') console.error('[AbcPentagram] PDF export error:', err);
      let userMsg = T('Δεν ήταν δυνατή η δημιουργία του PDF. Δοκίμασε ξανά ή κατέβασε το αρχείο .abc.');
      if (msg === 'FILE_PROTOCOL_PDF') {
        userMsg = T('Η εξαγωγή PDF δεν υποστηρίζεται απευθείας από τοπικό αρχείο (file://) λόγω περιορισμού του browser. Άνοιξε την εφαρμογή μέσω server ή κατέβασε το αρχείο .abc.');
      } else if (msg.startsWith('MISSING_GLYPHS:')) {
        const chars = msg.slice('MISSING_GLYPHS:'.length);
        userMsg = T('Η γραμματοσειρά PDF δεν υποστηρίζει τους χαρακτήρες: {chars}', { chars });
      }
      if (errEl) {
        errEl.textContent = userMsg;
        errEl.style.display = 'block';
      } else {
        showWarnBanner(userMsg);
      }
    } finally {
      host.innerHTML = '';
      if (btn) { btn.disabled = false; btn.textContent = T('Λήψη PDF'); }
    }
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function openAboutModal() {
    const year = new Date().getFullYear();
    const copyHtml = COPYRIGHT_HOLDER
      ? `<p>© ${year} ${escHtml(COPYRIGHT_HOLDER)}. ${T('Κώδικας: άδεια MIT. Κείμενα και παραδείγματα: CC BY 4.0.')}</p>`
      : '';
    const fbHtml = FEEDBACK_FORM_URL
      ? `<p>${T('Αν χρησιμοποιήσεις τη φόρμα σχολίων (Google Forms), η απάντησή σου υποβάλλεται μέσω της Google.')}</p>`
      : '';
    openModal(`
      <div class="modal-head"><strong>${T('Σχετικά με το {app}', { app: escHtml(APP_NAME) })}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body about-body">
        <p style="margin-top:0;"><strong>${escHtml(APP_NAME)}</strong> — ${escHtml(T(APP_TAGLINE))}<span class="badge">${T('Πρώιμη έκδοση {v}', { v: escHtml(APP_VERSION) })}</span></p>
        <p>${T('Η εφαρμογή τρέχει τοπικά στον browser σου. Οι παρτιτούρες σου αποθηκεύονται μόνο στη συσκευή σου (localStorage) και δεν στέλνονται σε κανέναν διακομιστή.')}</p>
        <p>${T('Οι παρτιτούρες αποθηκεύονται σε μορφή <strong>ABC</strong>, ένα ανοιχτό, απλό πρότυπο γραφής μουσικής σε απλό κείμενο. Μπορείς να ανοίξεις και να επεξεργαστείς τα αρχεία .abc σε οποιονδήποτε συμβατό editor ({link}).', { link: '<a href="https://abcnotation.com" target="_blank" rel="noopener noreferrer">abcnotation.com</a>' })}</p>
        <p>${T('Πάτησε <strong>ABC</strong> κάτω αριστερά για να γράψεις με το συμβολισμό της ABC ή απλά να δεις τη μελωδία γραμμένη σε αυτή τη μορφή.')}</p>
        ${fbHtml}
        ${copyHtml}
        <p style="margin-bottom:4px;font-size:12px;color:var(--muted);">${T('Εισαγωγή MusicXML: xml2abc του Willem Vree (LGPL).')}</p>
        <p style="margin-bottom:0;font-size:12px;color:var(--muted);">${T('Άδειες:')} <a href="LICENSE" target="_blank" rel="noopener noreferrer">LICENSE</a> (MIT) · <a href="LICENSE-CONTENT.md" target="_blank" rel="noopener noreferrer">LICENSE-CONTENT.md</a> (CC BY 4.0) · <a href="THIRD_PARTY.md" target="_blank" rel="noopener noreferrer">THIRD_PARTY.md</a> (ABCJS, jsPDF, svg2pdf, DejaVu Sans, Font Awesome Free — CC BY 4.0).</p>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Κλείσιμο')}</button></div>
    `);
  }

  function openSaveModal(ignoreKeyWarn = false) {
    flushPendingTextSync();
    const kVal = (state.analysis && state.analysis.voicesMeta[0] && state.analysis.voicesMeta[0].keyStr) || '';
    if (!ignoreKeyWarn && (!kVal || kVal === 'none')) {
      openModal(`
        <div class="modal-head"><strong>${T('Δεν έχει οριστεί τονικότητα')}</strong><button class="btn" type="button" data-close>✕</button></div>
        <div class="modal-body"><p style="margin:0;line-height:1.5;">${T('Αν δεν οριστεί τονικότητα, μπορεί να γίνει λάθος αν αργότερα κάνεις τρανσπόρτο (μεταφορά τόνου).')}</p></div>
        <div class="modal-foot">
          <button class="btn" type="button" data-close>${T('Επιστροφή')}</button>
          <button class="btn btn-primary" type="button" data-force-save>${T('Αποθήκευση έτσι κι αλλιώς')}</button>
        </div>
      `);
      return;
    }
    openModal(`
      <div class="modal-head"><strong>${T('Αποθήκευση &amp; Εξαγωγή')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body">
        ${AT ? `<div class="save-view-row">
          <span>${T('Ανοίγει ως')}</span>
          <div class="seg-switch" id="save-view-seg">
            <button type="button" data-tab-view="score">${T('Παρτιτούρα')}</button>
            <button type="button" data-tab-view="both">${T('Παρτιτούρα + TAB')}</button>
            <button type="button" data-tab-view="only">${T('Μόνο TAB')}</button>
          </div>
          <span id="save-view-hint" class="save-view-hint"></span>
        </div>` : ''}
        <textarea id="save-abc-preview" class="code-textarea" readonly></textarea>
        <p id="save-pdf-error" class="form-error" style="display:none;margin:8px 0 0;"></p>
      </div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Κλείσιμο')}</button>
        <button class="btn" type="button" data-copy-abc>${T('Αντιγραφή')}</button>
        <button class="btn" type="button" data-download-abc>${T('Λήψη .abc')}</button>
        <button class="btn btn-primary" type="button" data-download-pdf>${T('Λήψη PDF')}</button>
      </div>
    `);
    refreshSaveModal();
  }
  function refreshSaveModal() {
    document.getElementById('save-abc-preview').value = state.abcText;
    const seg = document.getElementById('save-view-seg');
    if (!seg) return;
    const view = AT.getView(state.abcText);
    const known = view !== 'score' || Boolean(lastTab);
    const grand = Boolean(state.analysis && state.analysis.staffMode === 'grand');
    seg.querySelectorAll('button').forEach(b => {
      const v = b.dataset.tabView;
      b.classList.toggle('is-active', v === view);
      b.setAttribute('aria-pressed', String(v === view));
      b.disabled = v !== 'score' && (!known || (v === 'only' && grand));
    });
    document.getElementById('save-view-hint').textContent = known ? '' : T('Για TAB διάλεξε πρώτα όργανο στην «Ταμπλατούρα».');
  }

  function openShortcutsModal() {
    openModal(`
      <div class="modal-head"><strong>${T('Συντομεύσεις πληκτρολογίου')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body" style="font-size:0.9rem;line-height:1.6;">
        ${[
          '<strong>Ctrl+Κλικ στο πεντάγραμμο:</strong> Εισαγωγή νότας στο ύψος της γραμμής/διαστήματος',
          '<strong>Κλικ σε αριθμό της ταμπλατούρας:</strong> Άλλη χορδή για την ίδια νότα',
          '<strong>A – G:</strong> Εισαγωγή νότας (Λα – Σολ)',
          '<strong>1 – 6:</strong> Αξία (1/1, 1/2, 1/4, 1/8, 1/16, 1/32) · <strong>.</strong> Παρεστιγμένο',
          '<strong>0:</strong> Παύση · <strong>Space:</strong> Εναλλαγή Εισαγωγή / Δοκιμή',
          '<strong>← →:</strong> Κίνηση επιλογής (<strong>Shift+←/→</strong>: επιλογή ομάδας)',
          '<strong>↑ ↓:</strong> Ημιτόνιο πάνω/κάτω · <strong>Shift+↑/↓:</strong> Μεγαλύτερη/μικρότερη αξία',
          '<strong>Delete / Backspace:</strong> Διαγραφή επιλεγμένης νότας',
          '<strong>Ctrl+Z / Ctrl+Y:</strong> Αναίρεση / Επανάληψη'
        ].map(x => `<div>${T(x)}</div>`).join('')}
      </div>
      <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>${T('Κλείσιμο')}</button></div>
    `);
  }

  function openTelemetryModal() {
    const secs = state.telemetry.startedAt ? Math.round((Date.now() - state.telemetry.startedAt) / 1000) : 0;
    const totalN = state.analysis ? state.analysis.notes.length : 0;
    const summary = T('Χρόνος από Νέο κενό: {secs} δευτ. | Αναιρέσεις: {undos} | Προειδοποιήσεις: {warnings} | Ανοίγματα ABC: {codeOpens} | Νότες: {totalN}', { ...state.telemetry, secs, totalN });
    openModal(`
      <div class="modal-head"><strong>${T('Καταγραφή Δοκιμής (Ctrl+Shift+L)')}</strong><button class="btn" type="button" data-close>✕</button></div>
      <div class="modal-body"><textarea id="telemetry-text" class="code-textarea" readonly></textarea></div>
      <div class="modal-foot">
        <button class="btn" type="button" data-close>${T('Κλείσιμο')}</button>
        <button class="btn btn-primary" type="button" data-copy-telemetry>${T('Αντιγραφή')}</button>
      </div>
    `);
    document.getElementById('telemetry-text').value = summary;
  }

  // --- Menus, Popovers & Floating Note Context Menu ---
  let ctxPrevSelectedIdx = -1;
  function closeNoteContextMenu() {
    const m = document.getElementById('note-context-menu');
    if (m) m.classList.remove('is-open');
  }
  function openNoteContextMenu(noteIdx, clientX, clientY) {
    if (!state.analysis || !state.analysis.notes[noteIdx]) return;
    ctxPrevSelectedIdx = state.selectedNoteIdx;
    if (!state.selectedIndices.has(noteIdx)) {
      selectNoteByIndex(noteIdx);
    }
    const selList = getSelectedIndicesList();
    const n = state.analysis.notes[noteIdx];
    const menu = document.getElementById('note-context-menu');
    if (!menu) return;
    document.getElementById('ctx-note-title').textContent = selList.length > 1
      ? T('{n} επιλεγμένες νότες', { n: selList.length })
      : `${formatNoteObjName(n)}${n.chord ? ' [' + n.chord + ']' : ''}`;
    const baseDurs = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
    let isDot = false;
    let matchedBase = n.durationWhole;
    for (const bd of baseDurs) {
      if (Math.abs(n.durationWhole - bd * 1.5) < 0.002) { isDot = true; matchedBase = bd; break; }
    }
    const caps = computeSelectionCapabilities();
    menu.querySelectorAll('[data-ctx-dur]').forEach(b => {
      b.classList.toggle('is-active', selList.length === 1 && Math.abs(parseFloat(b.dataset.ctxDur) - matchedBase) < 0.002);
      b.disabled = !caps.canSetDur;
      if (!caps.canSetDur) b.title = caps.setDurTitle;
    });
    const dotBtn = menu.querySelector('[data-ctx-dot]');
    if (dotBtn) {
      dotBtn.classList.toggle('is-active', selList.length === 1 && isDot);
      dotBtn.disabled = !caps.canSetDur;
      dotBtn.title = caps.canSetDur ? T('Παρεστιγμένο (.)') : caps.setDurTitle;
    }
    const setCtxAct = (act, enabled, title) => {
      const b = menu.querySelector(`[data-ctx-act="${act}"]`);
      if (!b) return;
      b.disabled = !enabled;
      if (title) b.title = title;
    };
    setCtxAct('up', caps.canPitchUp, caps.pitchUpTitle);
    setCtxAct('down', caps.canPitchDown, caps.pitchDownTitle);
    setCtxAct('dur-inc', caps.canDurInc, caps.durIncTitle);
    setCtxAct('dur-dec', caps.canDurDec, caps.durDecTitle);
    setCtxAct('sharp', caps.canSharp, caps.sharpTitle);
    setCtxAct('flat', caps.canFlat, caps.flatTitle);
    setCtxAct('nat', caps.canNat, caps.natTitle);
    setCtxAct('chord-join-split', caps.canChordJoinSplit, caps.chordJoinSplitTitle);
    const ctxJoinBtn = menu.querySelector('[data-ctx-act="chord-join-split"]');
    if (ctxJoinBtn) {
      const u = ctxJoinBtn.querySelector('use');
      if (u) u.setAttribute('href', caps.chordMode === 'split' ? '#ic-chord-split' : '#ic-chord-join');
      const sp = ctxJoinBtn.querySelector('span');
      if (sp) sp.textContent = caps.chordJoinSplitLabel;
    }
    setCtxAct('chord', caps.canChord, caps.chordTitle);
    setCtxAct('delete', caps.canDelete, caps.deleteTitle);

    menu.classList.add('is-open');
    const mw = menu.offsetWidth || 266;
    const mh = menu.offsetHeight || 270;
    const x = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX + 8));
    const y = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY + 8));
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
  }

  function closePopovers() {
    document.querySelectorAll('.menu-popover.is-open').forEach(p => p.classList.remove('is-open'));
    document.querySelectorAll('.menu-btn.is-open').forEach(b => b.classList.remove('is-open'));
    closeNoteContextMenu();
  }

  document.querySelectorAll('[data-menu]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const targetId = btn.dataset.menu;
      const pop = document.getElementById(targetId);
      if (!pop) return;
      const was = pop.classList.contains('is-open');
      closePopovers();
      if (!was) {
        pop.classList.add('is-open');
        btn.classList.add('is-open');
      }
    });
  });

  document.getElementById('btn-tempo').addEventListener('click', e => {
    e.stopPropagation();
    const pop = document.getElementById('tempo-popover');
    const was = pop.classList.contains('is-open');
    closePopovers();
    if (!was) pop.classList.add('is-open');
  });
  document.getElementById('btn-repeat').addEventListener('click', e => {
    e.stopPropagation();
    const pop = document.getElementById('repeat-popover');
    const was = pop.classList.contains('is-open');
    closePopovers();
    if (!was) pop.classList.add('is-open');
  });
  document.getElementById('repeat-popover').addEventListener('click', e => {
    const b = e.target.closest('[data-rep]');
    if (!b) return;
    flushPendingTextSync();
    const res = M.insertBarSymbolInAbc(state.abcText, state.analysis, state.selectedNoteIdx, b.dataset.rep);
    if (res.ok) applyTextMutation(res.abcText);
    closePopovers();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.menu-wrap') && !e.target.closest('.popover-anchor') &&
        !e.target.closest('#btn-repeat') && !e.target.closest('#repeat-popover') &&
        !e.target.closest('#note-context-menu')) {
      closePopovers();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closePopovers(); closeTabPicker(); }
  });

  // Note Context Menu actions
  document.getElementById('btn-ctx-close').addEventListener('click', closeNoteContextMenu);
  document.getElementById('note-context-menu').addEventListener('click', e => {
    const n = getSelectedNote();
    if (!n) return;
    const durBtn = e.target.closest('[data-ctx-dur]');
    if (durBtn) {
      flushPendingTextSync();
      dismissKeyBanner();
      const res = M.changeDurationInAbc(state.abcText, state.analysis, n.idx, parseFloat(durBtn.dataset.ctxDur), ABCJS);
      if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
      applyTextMutation(res.abcText, n.idx, state.cursorNoteIdx);
      closeNoteContextMenu();
      return;
    }
    if (e.target.closest('[data-ctx-dot]')) {
      toggleSelectedDot();
      closeNoteContextMenu();
      return;
    }
    const actBtn = e.target.closest('[data-ctx-act]');
    if (actBtn) {
      if (actBtn.disabled) return;
      const act = actBtn.dataset.ctxAct;
      if (act === 'up') stepSelectedPitch(1);
      else if (act === 'down') stepSelectedPitch(-1);
      else if (act === 'dur-inc') stepSelectedDuration(1);
      else if (act === 'dur-dec') stepSelectedDuration(-1);
      else if (act === 'sharp') setSelectedAccidental('#');
      else if (act === 'flat') setSelectedAccidental('b');
      else if (act === 'nat') setSelectedAccidental('n');
      else if (act === 'select-to-here') {
        closeNoteContextMenu();
        if (ctxPrevSelectedIdx >= 0) state.selectedNoteIdx = ctxPrevSelectedIdx;
        selectRangeToIndex(n.idx, { focus: true });
      }
      else if (act === 'copy') { closeNoteContextMenu(); doCopySelection(); }
      else if (act === 'cut') { closeNoteContextMenu(); doCutSelection(); }
      else if (act === 'paste') { closeNoteContextMenu(); doPasteSelection(); }
      else if (act === 'chord') { closeNoteContextMenu(); openChordModal(); }
      else if (act === 'chord-join-split') {
        closeNoteContextMenu();
        const caps = computeSelectionCapabilities();
        if (caps.chordMode === 'split') doSplitChordToNotes();
        else doJoinNotesToChord();
      }
      else if (act === 'delete') { closeNoteContextMenu(); doDeleteSelection(); }
    }
  });

  // --- Staff Pointer, Right-Click, Touch Long-Press & Drag-Drop ---
  const paperEl = document.getElementById('abc-paper');
  const scoreCol = document.querySelector('.score-col');
  scoreCol.addEventListener('dragover', e => { e.preventDefault(); scoreCol.classList.add('is-dragover'); });
  scoreCol.addEventListener('dragleave', () => scoreCol.classList.remove('is-dragover'));
  scoreCol.addEventListener('drop', e => {
    e.preventDefault();
    scoreCol.classList.remove('is-dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) readAbcFileObject(e.dataTransfer.files[0]);
  });

  // Right-click on any note/rest opens the floating Note Context Menu
  paperEl.addEventListener('contextmenu', e => {
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    const hitIdx = findNoteAtSvgPoint(pt, 10);
    if (hitIdx >= 0) {
      e.preventDefault();
      openNoteContextMenu(hitIdx, e.clientX, e.clientY);
    }
  });

  // A3.2: Hit-test padded bounding boxes of all notes (handles hollow half/whole noteheads and touch)
  function findNoteAtSvgPoint(svgPt, padPx) {
    if (!state.analysis) return -1;
    const elMap = findSvgElementsByNote();
    let bestIdx = -1, bestDist = Infinity;
    elMap.forEach((el, idx) => {
      const b = svgBox(el);
      if (svgPt.x >= b.x - padPx && svgPt.x <= b.x + b.width + padPx &&
          svgPt.y >= b.y - padPx && svgPt.y <= b.y + b.height + padPx) {
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        const dist = Math.hypot(svgPt.x - cx, svgPt.y - cy);
        if (dist < bestDist) { bestDist = dist; bestIdx = idx; }
      }
    });
    return bestIdx;
  }

  // --- Επιλογή νοτών ↔ επιλογή κειμένου ABC ---
  // Όρια της νότας στο κείμενο χωρίς τα κενά γύρω της
  function getNoteTextSpan(n) {
    const slice = state.abcText.slice(n.startChar, n.endChar);
    const lead = slice.length - slice.trimStart().length;
    return { start: n.startChar + lead, end: Math.max(n.startChar + lead, n.startChar + slice.trimEnd().length) };
  }

  // Η τελευταία επιλογή κειμένου που έγινε από εδώ. Όσο μένει ίδια, το κείμενο δεν αλλάζει την επιλογή των νοτών
  // (στο Πιάνο το κείμενο ανάμεσα σε δύο νότες του δεξιού χεριού μπορεί να έχει και νότες του αριστερού).
  let editorSelByScore = null;

  // Νότες → κείμενο: από την αρχή της πρώτης ως το τέλος της τελευταίας
  function syncEditorSelectionToScore(opts) {
    const ed = document.getElementById('abc-text-editor');
    if (!ed || state.dockMode !== 'abc' || !state.analysis || ed.value !== state.abcText) return;
    const list = getSelectedIndicesList();
    if (list.length === 0) return;
    const spans = list.map(i => getNoteTextSpan(state.analysis.notes[i]));
    const start = Math.min(...spans.map(x => x.start));
    const end = Math.max(...spans.map(x => x.end));
    if (opts && opts.focus) ed.focus({ preventScroll: true });
    ed.setSelectionRange(start, end);
    editorSelByScore = { start, end };
    // Κύλιση ώστε να φαίνεται η αρχή της επιλογής (μαζί με τις μεγάλες γραμμές που αναδιπλώνονται)
    const cs = window.getComputedStyle(ed);
    const lineH = parseFloat(cs.lineHeight) || 20;
    const perRow = Math.max(10, Math.floor((ed.clientWidth - 20) / ((parseFloat(cs.fontSize) || 13) * 0.6)));
    const before = state.abcText.slice(0, start).split('\n');
    const top = before.reduce((rows, ln, i) => rows + (i < before.length - 1 ? Math.max(1, Math.ceil(ln.length / perRow)) : Math.floor(ln.length / perRow)), 0) * lineH;
    if (top < ed.scrollTop || top + lineH * 2 > ed.scrollTop + ed.clientHeight) ed.scrollTop = Math.max(0, top - lineH);
    renderEditorSelLayer();
  }

  function renderEditorSelLayer() {
    const ed = document.getElementById('abc-text-editor');
    const layer = document.getElementById('abc-sel-layer');
    if (!ed || !layer) return;
    layer.textContent = '';
    if (state.dockMode !== 'abc' || document.activeElement === ed || ed.selectionEnd <= ed.selectionStart) return;
    const mark = document.createElement('mark');
    mark.textContent = ed.value.slice(ed.selectionStart, ed.selectionEnd);
    layer.append(ed.value.slice(0, ed.selectionStart), mark, `${ed.value.slice(ed.selectionEnd)}\n`);
    layer.style.width = `${ed.clientWidth}px`;
    layer.style.boxSizing = 'border-box';
    layer.scrollTop = ed.scrollTop;
  }

  // Κείμενο → νότες: όλες όσες πέφτουν μέσα στην επιλογή. Χωρίς επιλογή, η νότα του κέρσορα
  function syncNotesFromEditor() {
    const ed = document.getElementById('abc-text-editor');
    if (!ed || !state.analysis || ed.value !== state.abcText) return; // το κείμενο δεν έχει διαβαστεί ακόμα
    const start = ed.selectionStart, end = ed.selectionEnd;
    if (editorSelByScore && editorSelByScore.start === start && editorSelByScore.end === end) return;
    editorSelByScore = null;
    const notes = state.analysis.notes;
    let hits;
    if (end > start) {
      hits = notes.filter(n => { const x = getNoteTextSpan(n); return x.start < end && x.end > start; });
    } else {
      const at = notes.find(n => start >= n.startChar && start <= n.endChar);
      hits = at ? [at] : [];
    }
    if (hits.length === 0) return;
    const next = hits.map(n => n.idx).sort((a, b) => a - b);
    const cur = getSelectedIndicesList();
    if (!state.insertBeforeFirst && next.length === cur.length && next.every((v, i) => v === cur[i])) return;
    const voice = notes[next[0]].voiceIdx;
    state.insertBeforeFirst = false;
    state.activeVoice = voice;
    state.selectedIndices = new Set(next);
    state.selectedNoteIdx = next[0];
    state.cursorNoteIdx = next.filter(i => notes[i].voiceIdx === voice).pop();
    document.querySelectorAll('#dock-voice-seg button').forEach(b => {
      b.classList.toggle('is-active', parseInt(b.dataset.voice, 10) === state.activeVoice);
    });
    renderSelectionAndCursor();
    scrollScoreToNote(next[0]);
  }

  // Φέρνει τη νότα στο ορατό μέρος της παρτιτούρας, μόνο αν δεν φαίνεται
  function scrollScoreToNote(idx) {
    const el = findSvgElementsByNote().get(idx);
    const box = document.getElementById('score-scroll');
    if (!el || !box) return;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.top < b.top + 8 || r.bottom > b.bottom - 8) box.scrollTop += r.top - b.top - box.clientHeight / 3;
  }

  function selectNoteByIndex(idx, opts) {
    if (!state.analysis || idx < 0 || idx >= state.analysis.notes.length) return;
    const n = state.analysis.notes[idx];
    state.insertBeforeFirst = false;
    state.selectedNoteIdx = idx;
    state.selectedIndices = new Set([idx]);
    state.cursorNoteIdx = idx;
    state.activeVoice = n.voiceIdx;
    document.querySelectorAll('#dock-voice-seg button').forEach(b => {
      b.classList.toggle('is-active', parseInt(b.dataset.voice, 10) === state.activeVoice);
    });
    if (!n.isRest && n.pitches.length > 0) {
      const shift = getVoiceOctaveShift(n.clef);
      n.pitches.forEach(p => playTone(p.midi + shift, 0.25));
    }
    syncEditorSelectionToScore({ focus: true });
    renderPiano();
    renderSelectionAndCursor();
    if (!(opts && opts.fromPiano) && !n.isRest) {
      scrollPianoToShowMidis(getSoundingMidisForNote(n));
    }
  }

  function selectRangeToIndex(endIdx, opts) {
    if (!state.analysis || endIdx < 0 || endIdx >= state.analysis.notes.length) return;
    const endNote = state.analysis.notes[endIdx];
    const anchorIdx = (state.selectedNoteIdx >= 0 && state.analysis.notes[state.selectedNoteIdx] &&
      state.analysis.notes[state.selectedNoteIdx].voiceIdx === endNote.voiceIdx)
      ? state.selectedNoteIdx : endIdx;
    const lo = Math.min(anchorIdx, endIdx);
    const hi = Math.max(anchorIdx, endIdx);
    const vIdx = endNote.voiceIdx;
    const nextSet = new Set();
    for (let i = lo; i <= hi; i++) {
      if (state.analysis.notes[i] && state.analysis.notes[i].voiceIdx === vIdx) nextSet.add(i);
    }
    state.insertBeforeFirst = false;
    state.activeVoice = vIdx;
    state.selectedNoteIdx = anchorIdx;
    state.cursorNoteIdx = endIdx;
    state.selectedIndices = nextSet;
    renderSelectionAndCursor();
    syncEditorSelectionToScore(opts);
  }

  function doSelectAllInVoice() {
    if (!state.analysis || state.analysis.notes.length === 0) return;
    const vNotes = state.analysis.notes.filter(n => n.voiceIdx === state.activeVoice);
    if (vNotes.length === 0) return;
    state.insertBeforeFirst = false;
    state.selectedIndices = new Set(vNotes.map(n => n.idx));
    state.selectedNoteIdx = vNotes[0].idx;
    state.cursorNoteIdx = vNotes[vNotes.length - 1].idx;
    renderSelectionAndCursor();
    syncEditorSelectionToScore();
  }

  function doCopySelection() {
    flushPendingTextSync();
    const list = getSelectedIndicesList();
    if (list.length === 0) return false;
    const copied = M.copyNotesRangeInAbc(state.abcText, state.analysis, list);
    if (!copied.items.length) return false;
    state.clipboardItems = copied.items;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copied.abcClipboard).catch(() => {});
    }
    return true;
  }

  function doDeleteSelection() {
    flushPendingTextSync();
    dismissKeyBanner();
    const list = getSelectedIndicesList();
    if (list.length === 0) return;
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const deletedRefs = list.map(i => getVoiceNotePos(state.analysis, i)).filter(Boolean);
    const res = applyPerVoice(list, (t, a, idxs) => M.deleteNotesRangeInAbc(t, a, idxs, ABCJS));
    if (res.ok) {
      if (prevRef) {
        const deletedSelf = deletedRefs.some(r => r.voiceIdx === prevRef.voiceIdx && r.voiceNotePos === prevRef.voiceNotePos);
        if (deletedSelf) {
          state.lastInsertedRef = null;
        } else {
          const beforeCount = deletedRefs.filter(r => r.voiceIdx === prevRef.voiceIdx && r.voiceNotePos < prevRef.voiceNotePos).length;
          state.lastInsertedRef = { voiceIdx: prevRef.voiceIdx, voiceNotePos: prevRef.voiceNotePos - beforeCount };
        }
      }
      const nextIdx = Math.max(0, Math.min(list[0], (state.analysis.notes.length - list.length - 1)));
      applyTextMutation(res.abcText, nextIdx, nextIdx);
    }
  }

  function doCutSelection() {
    if (!doCopySelection()) return;
    // Η αντιγραφή κρατά μία φωνή. Σε επιλογή δύο φωνών σβήνεται μόνο αυτή που αντιγράφηκε
    const list = getSelectedIndicesList();
    const voice = state.analysis.notes[list[0]].voiceIdx;
    state.selectedIndices = new Set(list.filter(i => state.analysis.notes[i].voiceIdx === voice));
    doDeleteSelection();
  }

  function doPasteSelection() {
    flushPendingTextSync();
    dismissKeyBanner();
    if (!state.clipboardItems || state.clipboardItems.length === 0) return;
    const list = getSelectedIndicesList().filter((i, _k, all) => state.analysis.notes[i].voiceIdx === state.activeVoice
      || !all.some(j => state.analysis.notes[j].voiceIdx === state.activeVoice));
    const afterIdx = list.length > 0 ? list[list.length - 1] : (state.cursorNoteIdx !== null ? state.cursorNoteIdx : -1);
    const prevVoiceCount = state.analysis ? state.analysis.notes.filter(n => n.voiceIdx === state.activeVoice).length : 0;
    let insertPos = prevVoiceCount;
    if (afterIdx >= 0 && state.analysis) {
      const refAfter = getVoiceNotePos(state.analysis, afterIdx);
      if (refAfter && refAfter.voiceIdx === state.activeVoice) insertPos = refAfter.voiceNotePos + 1;
    }
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const preSel = captureSelection();
    const res = M.pasteNotesInAbc(state.abcText, state.analysis, afterIdx, state.activeVoice, state.clipboardItems);
    if (res.ok) {
      applyTextMutation(res.abcText, undefined, undefined, undefined, { skipHistory: true, preSel });
      const newVoiceCount = state.analysis ? state.analysis.notes.filter(n => n.voiceIdx === state.activeVoice).length : 0;
      const addedCount = Math.max(0, newVoiceCount - prevVoiceCount);
      if (prevRef && prevRef.voiceIdx === state.activeVoice && addedCount > 0 && insertPos <= prevRef.voiceNotePos) {
        state.lastInsertedRef = { voiceIdx: prevRef.voiceIdx, voiceNotePos: prevRef.voiceNotePos + addedCount };
      } else {
        state.lastInsertedRef = prevRef;
      }
      renderSelectionAndCursor();
      pushHistory(preSel);
    }
  }

  // --- Αλλαγή δαχτυλοθεσίας: πάτημα στον αριθμό → οι θέσεις της ίδιας νότας σε κάθε χορδή → διαλέγεις μία ---
  function closeTabPicker() { document.querySelectorAll('#abc-paper .abcp-tab-pick').forEach(el => el.remove()); }

  function findTabNote(svgPt) {
    if (!tabLayout || !tabLayout.ok) return null;
    let best = null;
    tabLayout.notes.forEach(n => {
      if (!n.el) return;
      const w = n.el.closest('g.abcjs-staff-wrapper');
      const t = w && w.transform.baseVal.numberOfItems ? w.transform.baseVal.consolidate() : null;
      const dy = t ? t.matrix.f : 0;
      const d = Math.abs(svgPt.x - n.x);
      if (d > 9 || svgPt.y < n.top + dy - 8 || svgPt.y > n.bottom + dy + 8) return;
      if (!best || d < best.d) best = { d, note: n, dy };
    });
    return best;
  }

  function openTabPicker(note, dy) {
    closeTabPicker();
    const tab = getTab();
    if (!tab || note.midi === null) return; // ακόρντο ή νότα εκτός έκτασης: μόνο αυτόματη θέση
    const ns = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, parent, text) => {
      const e = document.createElementNS(ns, tag);
      e.setAttribute('stroke', 'none');
      Object.keys(attrs).forEach(k => e.setAttribute(k, attrs[k]));
      if (text !== undefined) e.textContent = text;
      parent.appendChild(e);
      return e;
    };
    const svg = document.querySelector('#abc-paper svg');
    const unit = svg.getScreenCTM().a || 1; // px ανά μονάδα
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const N = tab.midis.length;
    const gap = N > 1 ? (note.bottom - note.top) / (N - 1) : 11;
    const row = Math.max(gap, (coarse ? 34 : 17) / unit); // σε οθόνη αφής οι σειρές μεγαλώνουν, με την ίδια σειρά χορδών
    const mid = (note.top + note.bottom) / 2;
    const y = i => mid + (i - (N - 1) / 2) * row;
    const w = Math.max(22, (coarse ? 48 : 0) / unit);
    const font = Math.min(row * 0.95, coarse ? 16 : 11);
    const g = mk('g', { class: 'abcp-tab-pick', role: 'listbox', 'aria-label': T('Θέσεις της ίδιας νότας'), transform: `translate(0 ${dy})` }, svg); // τελευταίο στο svg: πάνω από την επόμενη γραμμή
    mk('rect', { class: 'abcp-tab-pick-box', x: note.x - w / 2 - 2, y: y(0) - row / 2 - 2, width: w + 4, height: row * N + 4, rx: 4 }, g);
    AT.positions(tab, note.midi).forEach((p, i) => {
      const on = p.string === note.string;
      const o = mk('g', { class: `abcp-tab-pick-opt${on ? ' is-active' : ''}${p.fret === null ? ' is-off' : ''}` }, g);
      mk('rect', { x: note.x - w / 2, y: y(i) - row / 2 + 0.6, width: w, height: row - 1.2, rx: 2.5 }, o);
      mk('text', { x: note.x, y: y(i) + font * 0.36, 'text-anchor': 'middle', 'font-size': font }, o, p.fret === null ? '–' : p.fret);
      if (p.fret === null) return;
      o.setAttribute('role', 'option');
      o.setAttribute('aria-selected', String(on));
      o.dataset.string = p.string;
      mk('title', {}, o, T('{n}η χορδή, τάστο {f}', { n: p.string, f: p.fret }));
      o.addEventListener('click', e => {
        e.stopPropagation();
        closeTabPicker();
        if (on) return;
        const next = AT.setString(state.abcText, note.startChar, note.endChar, p.string === note.auto ? null : p.string);
        if (next !== state.abcText) applyTextMutation(next);
      });
    });
  }

  ['mousedown', 'touchstart', 'mouseup'].forEach(type => paperEl.addEventListener(type, e => {
    if (e.target.closest('.abcp-tab-pick')) e.stopPropagation();
  }, true));
  paperEl.addEventListener('click', e => {
    if (e.target.closest('.abcp-tab-pick')) return;
    const wasOpen = Boolean(document.querySelector('#abc-paper .abcp-tab-pick'));
    closeTabPicker();
    if (suppressNextStaffClick || e.button !== 0) return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    const hit = pt && findTabNote(pt);
    if (!hit) { if (wasOpen) e.stopPropagation(); return; }
    e.stopPropagation();
    const idx = state.analysis ? state.analysis.notes.findIndex(n => n.startChar === hit.note.startChar) : -1;
    if (idx >= 0 && e.shiftKey) { selectRangeToIndex(idx, { focus: true }); return; }
    if (idx >= 0 && !getSelectedIndicesList().includes(idx)) selectNoteByIndex(idx);
    openTabPicker(hit.note, hit.dy);
  }, true);

  // Drag-marquee multi-note selection on #abc-paper
  let marqueeStart = null;
  let marqueeEl = null;
  let suppressNextStaffClick = false;
  paperEl.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('.abcjs-note, .abcjs-rest')) return;
    const scrollBox = document.getElementById('score-scroll');
    if (!scrollBox) return;
    const r = scrollBox.getBoundingClientRect();
    marqueeStart = { x: e.clientX, y: e.clientY, rx: e.clientX - r.left + scrollBox.scrollLeft, ry: e.clientY - r.top + scrollBox.scrollTop };
  });
  window.addEventListener('mousemove', e => {
    if (!marqueeStart) return;
    const dx = e.clientX - marqueeStart.x, dy = e.clientY - marqueeStart.y;
    if (!marqueeEl && Math.hypot(dx, dy) < 8) return;
    const scrollBox = document.getElementById('score-scroll');
    if (!scrollBox) return;
    if (!marqueeEl) {
      marqueeEl = document.createElement('div');
      marqueeEl.className = 'abcp-marquee';
      scrollBox.appendChild(marqueeEl);
    }
    const r = scrollBox.getBoundingClientRect();
    const cx = e.clientX - r.left + scrollBox.scrollLeft;
    const cy = e.clientY - r.top + scrollBox.scrollTop;
    const left = Math.min(marqueeStart.rx, cx);
    const top = Math.min(marqueeStart.ry, cy);
    const width = Math.abs(cx - marqueeStart.rx);
    const height = Math.abs(cy - marqueeStart.ry);
    marqueeEl.style.display = 'block';
    marqueeEl.style.left = `${left}px`;
    marqueeEl.style.top = `${top}px`;
    marqueeEl.style.width = `${width}px`;
    marqueeEl.style.height = `${height}px`;
  });
  window.addEventListener('mouseup', e => {
    if (!marqueeStart) return;
    const st = marqueeStart;
    marqueeStart = null;
    if (marqueeEl) {
      const mRect = marqueeEl.getBoundingClientRect();
      marqueeEl.remove();
      marqueeEl = null;
      suppressNextStaffClick = true;
      setTimeout(() => { suppressNextStaffClick = false; }, 40);
      const hits = [];
      [findSvgElementsByNote(), findTabNumbersByNote()].forEach(m => m.forEach((el, idx) => {
        const b = el.getBoundingClientRect();
        if (b.right >= mRect.left && b.left <= mRect.right && b.bottom >= mRect.top && b.top <= mRect.bottom && !hits.includes(idx)) {
          hits.push(idx);
        }
      }));
      if (hits.length > 0 && state.analysis) {
        hits.sort((a, b) => a - b);
        const vIdx = state.analysis.notes[hits[0]].voiceIdx;
        const sameVoice = hits.filter(i => state.analysis.notes[i] && state.analysis.notes[i].voiceIdx === vIdx);
        state.activeVoice = vIdx;
        state.selectedIndices = new Set(sameVoice);
        state.selectedNoteIdx = sameVoice[0];
        state.cursorNoteIdx = sameVoice[sameVoice.length - 1];
        renderSelectionAndCursor();
        syncEditorSelectionToScore({ focus: true });
      }
    }
  });

  paperEl.addEventListener('mousemove', e => {
    if (!e.ctrlKey) { clearGhostNote(); return; }
    if (e.target.closest('.abcjs-note, .abcjs-rest')) { clearGhostNote(); return; }
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (pt && findNoteAtSvgPoint(pt, 5) >= 0) { clearGhostNote(); return; }
    showGhostNote(pt ? mapSvgPointToStaffNote(pt) : null);
  });
  paperEl.addEventListener('mouseleave', clearGhostNote);
  window.addEventListener('keyup', e => { if (e.key === 'Control') clearGhostNote(); });
  paperEl.addEventListener('click', e => {
    if (suppressNextStaffClick) return;
    if (e.target.closest('.abcjs-note, .abcjs-rest')) return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    const hitIdx = findNoteAtSvgPoint(pt, 5);
    if (hitIdx >= 0) {
      clearGhostNote();
      selectNoteByIndex(hitIdx);
      return;
    }
    const mapped = mapSvgPointToStaffNote(pt);
    if (!mapped) return;
    clearGhostNote();
    if (!e.ctrlKey) {
      if (state.analysis && state.analysis.staffMode === 'grand' && mapped.voiceIdx !== state.activeVoice) {
        state.activeVoice = mapped.voiceIdx;
        renderSelectionAndCursor();
      }
      return;
    }
    state.insertBeforeFirst = mapped.before;
    insertNote(mapped.midi, mapped.diatonic, mapped.cursorNoteIdx, mapped.voiceIdx);
  });

  let touchDragMapped = null;
  let longPressTimer = null;
  let longPressStart = null;
  paperEl.addEventListener('touchstart', e => {
    clearTimeout(longPressTimer);
    if (e.touches.length !== 1) { touchDragMapped = null; clearGhostNote(); return; }
    const t = e.touches[0], pt = getSvgPoint(t.clientX, t.clientY);
    const hitIdx = pt ? findNoteAtSvgPoint(pt, 12) : -1;
    if (hitIdx >= 0 || e.target.closest('.abcjs-note, .abcjs-rest')) {
      touchDragMapped = null;
      clearGhostNote();
      if (hitIdx >= 0) {
        selectNoteByIndex(hitIdx);
        longPressStart = { x: t.clientX, y: t.clientY };
        longPressTimer = setTimeout(() => {
          openNoteContextMenu(hitIdx, t.clientX, t.clientY);
        }, 420);
      }
      return;
    }
    const mapped = pt ? mapSvgPointToStaffNote(pt) : null;
    if (mapped) { touchDragMapped = mapped; showGhostNote(mapped); }
  }, { passive: true });
  paperEl.addEventListener('touchmove', e => {
    if (longPressTimer && longPressStart && e.touches.length === 1) {
      const dx = e.touches[0].clientX - longPressStart.x;
      const dy = e.touches[0].clientY - longPressStart.y;
      if (Math.hypot(dx, dy) > 10) { clearTimeout(longPressTimer); longPressTimer = null; }
    }
    if (!touchDragMapped || e.touches.length !== 1) return;
    e.preventDefault();
    const t = e.touches[0], pt = getSvgPoint(t.clientX, t.clientY), mapped = pt ? mapSvgPointToStaffNote(pt) : null;
    if (mapped) { touchDragMapped = mapped; showGhostNote(mapped); }
  }, { passive: false });
  paperEl.addEventListener('touchend', () => {
    clearTimeout(longPressTimer); longPressTimer = null;
    if (!touchDragMapped) return;
    const m = touchDragMapped; touchDragMapped = null; clearGhostNote();
    state.insertBeforeFirst = m.before;
    insertNote(m.midi, m.diatonic, m.cursorNoteIdx, m.voiceIdx);
  });

  // --- Bottom Dock Terminal & Resizer ---
  const abcEditor = document.getElementById('abc-text-editor');
  abcEditor.addEventListener('input', () => {
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    updateLineNumbers();
    clearTimeout(textSyncTimer);
    textSyncTimer = setTimeout(() => {
      textSyncTimer = null;
      state.abcText = abcEditor.value;
      state.dirty = true;
      state.lastInsertedRef = null;
      pushHistory();
      renderAll({ skipEditorValueSync: true });
      editorSelByScore = null;
      syncNotesFromEditor();
    }, 200);
  });
  abcEditor.addEventListener('scroll', () => {
    document.getElementById('abc-line-numbers').scrollTop = abcEditor.scrollTop;
    document.getElementById('abc-sel-layer').scrollTop = abcEditor.scrollTop;
  });
  abcEditor.addEventListener('click', syncNotesFromEditor);
  abcEditor.addEventListener('keyup', syncNotesFromEditor);
  abcEditor.addEventListener('select', syncNotesFromEditor);
  abcEditor.addEventListener('focus', renderEditorSelLayer);
  abcEditor.addEventListener('blur', renderEditorSelLayer);
  if (typeof ResizeObserver === 'function') new ResizeObserver(renderEditorSelLayer).observe(abcEditor);
  // Ζωντανά, όσο σέρνεται η επιλογή (ποντίκι, λαβές αφής, Shift+βελάκια)
  let selSyncFrame = 0;
  document.addEventListener('selectionchange', () => {
    if (document.activeElement !== abcEditor || selSyncFrame) return;
    selSyncFrame = requestAnimationFrame(() => { selSyncFrame = 0; syncNotesFromEditor(); });
  });

  document.getElementById('dock-mode-seg').addEventListener('click', e => {
    const b = e.target.closest('[data-dock-mode]');
    if (!b) return;
    flushPendingTextSync();
    state.dockMode = b.dataset.dockMode;
    if (state.dockMode === 'abc') state.telemetry.codeOpens++;
    renderPiano();
    if (state.dockMode === 'abc') {
      abcEditor.value = state.abcText;
      updateLineNumbers();
      syncEditorSelectionToScore();
    }
  });

  // Dock height resizer
  (function initDockResizer() {
    const resizer = document.getElementById('dock-resizer');
    let dragging = false, startY = 0, startH = 0;
    const getTarget = () => state.dockMode === 'abc' ? document.getElementById('abc-terminal-wrap') : document.getElementById('piano-wrap');
    resizer.addEventListener('pointerdown', e => {
      dragging = true;
      startY = e.clientY;
      startH = getTarget().getBoundingClientRect().height;
      resizer.setPointerCapture(e.pointerId);
    });
    resizer.addEventListener('pointermove', e => {
      if (!dragging) return;
      const nextH = Math.max(84, Math.min(360, startH + (startY - e.clientY)));
      getTarget().style.height = `${nextH}px`;
    });
    resizer.addEventListener('pointerup', () => { dragging = false; });
  })();

  // --- Piano & Toolbar Events ---
  document.getElementById('dock-practice-seg').addEventListener('click', e => {
    const b = e.target.closest('[data-input-mode]');
    if (!b) return;
    state.inputMode = b.dataset.inputMode === 'practice' ? 'practice' : 'write';
    renderPiano();
  });

  document.getElementById('piano-scroll').addEventListener('click', e => {
    const key = e.target.closest('[data-midi]');
    if (!key) return;
    const midi = parseInt(key.dataset.midi, 10);
    if (state.inputMode === 'practice') {
      key.classList.add('is-pressed');
      setTimeout(() => key.classList.remove('is-pressed'), 160);
      playTone(midi, 0.30);
      return;
    }
    insertNote(midi);
  });
  document.getElementById('piano-scroll').addEventListener('scroll', updatePianoThumb);
  // Αλλαγή πλάτους ή εμφάνιση μετά από κρύψιμο (π.χ. μέσα σε iframe)
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => updatePianoThumb()).observe(document.getElementById('piano-scroll'));
  }

  // Draggable Octave Bar (smooth horizontal keyboard scroll without accidental key presses)
  (function initOctaveDragBar() {
    const sc = document.getElementById('piano-scroll');
    const track = document.getElementById('piano-oct-track');
    const thumb = document.getElementById('piano-oct-thumb');
    let dragging = false;
    let grabX = 0; // απόσταση του δείκτη από την αρχή της λαβής
    const scrollToClientX = (clientX) => {
      const r = track.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (clientX - r.left - grabX) / Math.max(1, r.width - thumb.offsetWidth)));
      const maxScroll = Math.max(0, sc.scrollWidth - sc.clientWidth);
      sc.scrollLeft = frac * maxScroll;
      updatePianoThumb();
    };
    track.addEventListener('pointerdown', e => {
      dragging = true;
      track.setPointerCapture(e.pointerId);
      const t = thumb.getBoundingClientRect();
      const onThumb = e.clientX >= t.left && e.clientX <= t.right;
      grabX = onThumb ? e.clientX - t.left : t.width / 2;
      if (!onThumb) scrollToClientX(e.clientX);
    });
    track.addEventListener('pointermove', e => {
      if (dragging) scrollToClientX(e.clientX);
    });
    track.addEventListener('pointerup', () => { dragging = false; });
    track.addEventListener('pointercancel', () => { dragging = false; });
    document.getElementById('btn-oct-left').addEventListener('click', () => {
      sc.scrollLeft = Math.max(0, sc.scrollLeft - 7 * getWhiteKeyWidth());
      updatePianoThumb();
    });
    document.getElementById('btn-oct-right').addEventListener('click', () => {
      sc.scrollLeft = Math.min(sc.scrollWidth - sc.clientWidth, sc.scrollLeft + 7 * getWhiteKeyWidth());
      updatePianoThumb();
    });
  })();

  document.getElementById('btn-triplet').addEventListener('click', () => {
    if (state.tripletRemaining > 0) {
      state.tripletRemaining = 0;
      state.tripletSlotChars = [];
    } else {
      state.tripletRemaining = 3;
      state.tripletSlotChars = [];
    }
    renderAll();
  });
  document.getElementById('dock-voice-seg').addEventListener('click', e => {
    const b = e.target.closest('[data-voice]');
    if (!b) return;
    state.activeVoice = parseInt(b.dataset.voice, 10);
    state.selectedNoteIdx = -1;
    state.cursorNoteIdx = null;
    state.insertBeforeFirst = false;
    scrollPianoToOctave(state.activeVoice === 1 ? 2 : 3);
    renderAll();
  });
  document.getElementById('sel-pickup').addEventListener('change', e => {
    state.pickupWhole = parseFloat(e.target.value) || 0;
    renderAll();
  });
  function applyTab(spec) {
    flushPendingTextSync();
    const dir = readTab();
    if (spec && dir && dir.only) spec.only = true;
    const next = AT.write(state.abcText, spec, TAB_DIRECTIVE || undefined);
    if (next !== state.abcText) applyTextMutation(next);
  }
  // Προβολή 'score' | 'both' | 'only', γραμμένη στο κείμενο. false αν δεν είναι γνωστό το όργανο
  function applyTabView(view, instrument, strings) {
    if (!AT) return false;
    flushPendingTextSync();
    const dir = readTab();
    const inst = instrument ? { instrument, strings } : (dir && dir.tuning ? {} : (lastTab || {}));
    const next = AT.setView(state.abcText, view, { ...inst, name: TAB_DIRECTIVE || undefined });
    if (next === null) return false;
    if (next !== state.abcText) applyTextMutation(next);
    return true;
  }
  document.getElementById('btn-tab-only').addEventListener('click', () => {
    applyTabView(AT.getView(state.abcText) === 'only' ? 'both' : 'only');
  });
  if (!AT) document.getElementById('sel-tab').closest('.meta-chip').hidden = true;
  document.getElementById('sel-tab').addEventListener('change', e => {
    const v = e.target.value;
    if (v === 'custom') {
      syncHeaderInputs(); // το μενού μένει στην ισχύουσα ταμπλατούρα ώσπου να πατηθεί «Εφαρμογή»
      openTabModal();
      return;
    }
    if (v !== 'file') applyTab(v === 'none' ? null : { instrument: v });
  });
  document.getElementById('btn-rest').addEventListener('click', () => insertNote(null));
  document.getElementById('btn-part-modal').addEventListener('click', openPartModal);
  document.getElementById('btn-manual-bar').addEventListener('click', () => {
    flushPendingTextSync();
    const res = M.insertBarSymbolInAbc(state.abcText, state.analysis, state.selectedNoteIdx, 'bar');
    if (res.ok) applyTextMutation(res.abcText);
  });

  // Blank line 1-click fix button
  document.getElementById('btn-fix-blank-lines').addEventListener('click', () => {
    flushPendingTextSync();
    const fixed = state.abcText.replace(/\r\n/g, '\n').split('\n').filter(l => l.trim() !== '').join('\n');
    applyTextMutation(fixed);
  });

  // --- Score Header Strip Controls ---
  document.getElementById('inp-title').addEventListener('input', e => {
    flushPendingTextSync();
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    state.abcText = M.updateHeaderInAbc(state.abcText, 'title', e.target.value);
    state.dirty = true;
    const ed = document.getElementById('abc-text-editor');
    if (ed) ed.value = state.abcText;
    updateLineNumbers();
  });
  document.getElementById('inp-title').addEventListener('change', () => { renderAll(); pushHistory(); });

  document.getElementById('inp-composer').addEventListener('input', e => {
    flushPendingTextSync();
    dismissClefBanner();
    dismissKeyBanner();
    dismissMxlBanner();
    state.abcText = M.updateHeaderInAbc(state.abcText, 'composer', e.target.value);
    state.dirty = true;
    const ed = document.getElementById('abc-text-editor');
    if (ed) ed.value = state.abcText;
    updateLineNumbers();
  });
  document.getElementById('inp-composer').addEventListener('change', () => { renderAll(); pushHistory(); });

  const handleMeterChange = (val) => {
    if (val === 'custom') {
      syncHeaderInputs(); // το μενού μένει στο ισχύον μέτρο ώσπου να πατηθεί «Εφαρμογή»
      openMeterModal();
      return;
    }
    flushPendingTextSync();
    dismissKeyBanner();
    const meterAbc = (M.METERS[val] && M.METERS[val].abc) || val;
    applyTextMutation(M.updateHeaderInAbc(state.abcText, 'meter', meterAbc));
  };
  document.getElementById('sel-meter').addEventListener('change', e => handleMeterChange(e.target.value));

  const handleKeyChange = (val) => {
    flushPendingTextSync();
    const res = M.changeKeyPreservingSoundInAbc(state.abcText, state.analysis, val);
    state.keyChangedChars = res.changedNoteChars || [];
    if (res.changedCount > 0) {
      state.keyInfoText = res.changedCount === 1
        ? T('Η τονικότητα άλλαξε. Σε 1 νότα άλλαξαν τα σημάδια ♯ ♭ ♮, για να μείνει ίδια η μελωδία.')
        : T('Η τονικότητα άλλαξε. Σε {n} νότες άλλαξαν τα σημάδια ♯ ♭ ♮, για να μείνει ίδια η μελωδία.', { n: res.changedCount });
    } else {
      state.keyInfoText = '';
    }
    applyTextMutation(res.abcText, undefined, undefined, undefined, { keepKeyBanner: true });
  };
  document.getElementById('sel-key').addEventListener('change', e => handleKeyChange(e.target.value));

  let pendingDropLhClef = null;
  let clefChangeCtx = null;
  let clefBannerTimer = null;

  function dismissClefBanner() {
    clearTimeout(clefBannerTimer);
    clefBannerTimer = null;
    clefChangeCtx = null;
    const el = document.getElementById('clef-info-banner');
    if (el) el.classList.remove('is-visible');
  }

  function showClefBanner(mode) {
    const el = document.getElementById('clef-info-banner');
    const txt = document.getElementById('clef-info-text');
    const btn = document.getElementById('btn-clef-switch-mode');
    if (!el || !txt || !btn) return;
    if (mode === 'notes') {
      txt.textContent = T('Άλλαξε το κλειδί. Οι νότες έμειναν ίδιες.');
      btn.textContent = T('Κράτησε τις θέσεις');
    } else {
      txt.textContent = T('Άλλαξε το κλειδί. Οι θέσεις έμειναν ίδιες, οι νότες άλλαξαν.');
      btn.textContent = T('Κράτησε τις νότες');
    }
    el.classList.add('is-visible');
    clearTimeout(clefBannerTimer);
    clefBannerTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 8000);
  }

  function buildClefChangedAbc(origAbc, oldClef, targetStaffVal, mode) {
    const normOrig = String(origAbc || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (targetStaffVal === 'grand') {
      const shifted = M.transposeVoiceClefInAbc(normOrig, oldClef, 'treble', mode, 0).replace(/\r\n/g, '\n');
      const hasV2 = /^\s*V\s*:\s*2/m.test(shifted);
      if (hasV2) return shifted.split('\n').filter(l => l.trim() !== '').join('\n');
      const lines = shifted.split('\n');
      const kIdx = lines.findIndex(l => /^\s*K\s*:/.test(l));
      const headLines = (kIdx >= 0 ? lines.slice(0, kIdx + 1) : lines).filter(l => l.trim() !== '');
      const bodyLines = (kIdx >= 0 ? lines.slice(kIdx + 1) : []).filter(l => l.trim() !== '');
      const head = headLines.join('\n').replace(/\s+clef=\S+/gi, '');
      const mWhole = state.analysis ? M.getMeterWhole(state.analysis.hdr.meter) : 1.0;
      const uWhole = state.analysis ? state.analysis.hdr.unitWhole : 0.125;
      const restLen = M.wholeToAbcLen(mWhole === Infinity ? 1.0 : mWhole, uWhole);
      const bodyClean = bodyLines.length > 0 ? bodyLines.join('\n') : `z${restLen}`;
      const cleanSingle = `${head}\n${bodyClean}`;
      const singleAnalysis = M.analyzeAbc(cleanSingle, ABCJS, { pickupWhole: state.pickupWhole });
      const lhBody = bodyLines.length > 0 ? M.buildMatchingRestVoice(cleanSingle, singleAnalysis, 0) : `z${restLen}`;
      return `${head}\n%%score {1 2}\nV:1 clef=treble\n${bodyClean}\nV:2 clef=bass\n${lhBody}`;
    }
    const wasGrand = /^\s*V\s*:\s*2/m.test(normOrig) || /%%\s*score/i.test(normOrig);
    if (wasGrand) {
      const singleBase = M.convertGrandToSingleStaff(normOrig, targetStaffVal);
      return M.transposeVoiceClefInAbc(singleBase, 'treble', targetStaffVal, mode, 0).split('\n').filter(l => l.trim() !== '').join('\n');
    }
    const shifted = M.transposeVoiceClefInAbc(normOrig, oldClef, targetStaffVal, mode, 0);
    return M.updateHeaderInAbc(shifted, 'clef', targetStaffVal).split('\n').filter(l => l.trim() !== '').join('\n');
  }

  const executeClefTransition = (origAbc, oldClef, targetStaffVal, mode, preSel, origLastRef, hadNotes) => {
    const nextAbc = buildClefChangedAbc(origAbc, oldClef, targetStaffVal, mode);
    state.activeVoice = 0;
    if (origLastRef && origLastRef.voiceIdx === 1 && targetStaffVal !== 'grand') {
      state.lastInsertedRef = null;
    } else if (origLastRef) {
      state.lastInsertedRef = { ...origLastRef };
    }
    applyTextMutation(nextAbc, undefined, undefined, undefined, { skipHistory: true, preSel });
    const maxLen = state.analysis && state.analysis.notes ? state.analysis.notes.length : 0;
    if (targetStaffVal !== 'grand' && preSel && preSel.selectedNoteIdx >= maxLen && maxLen > 0) {
      applySelectionSnapshot({ selectedNoteIdx: 0, selectedIndices: [0], cursorNoteIdx: null, insertBeforeFirst: false });
    } else {
      applySelectionSnapshot(preSel);
    }
    renderSelectionAndCursor();
    pushHistory(preSel);
    scrollPianoToOctave((targetStaffVal === 'bass' || targetStaffVal === 'bass-8') ? 2 : 3);
    if (hadNotes && oldClef !== (targetStaffVal === 'grand' ? 'treble' : targetStaffVal)) {
      clefChangeCtx = { origAbc, oldClef, targetStaffVal, mode, preSel, origLastRef, hadNotes };
      showClefBanner(mode);
    } else {
      dismissClefBanner();
    }
  };

  const applySingleStaffFromGrand = (val) => {
    const preSel = captureSelection();
    const origLastRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const hasNotes = Boolean(state.analysis && state.analysis.notes.some(n => !n.isRest));
    executeClefTransition(state.abcText, 'treble', val, state.clefChangeMode, preSel, origLastRef, hasNotes);
  };

  const handleStaffChange = (val) => {
    flushPendingTextSync();
    dismissKeyBanner();
    dismissClefBanner();
    const currentlyGrand = state.analysis && state.analysis.staffMode === 'grand';
    const oldClef = currentlyGrand
      ? 'treble'
      : ((state.analysis && state.analysis.voicesMeta && state.analysis.voicesMeta[0] && state.analysis.voicesMeta[0].clef) || 'treble');
    const hasNotes = Boolean(state.analysis && state.analysis.notes.some(n => !n.isRest));
    const preSel = captureSelection();
    const origLastRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;

    if (currentlyGrand && val !== 'grand') {
      const lhNotes = (state.analysis && state.analysis.notes || []).filter(n => n.voiceIdx === 1 && !n.isRest);
      if (lhNotes.length === 0) {
        applySingleStaffFromGrand(val);
        return;
      }
      pendingDropLhClef = val;
      openModal(`
        <div class="modal-head"><strong>${T('Αλλαγή σε ένα πεντάγραμμο')}</strong><button class="btn" type="button" data-cancel-drop-lh>✕</button></div>
        <div class="modal-body"><p style="margin:0;line-height:1.5;">${T('Το αριστερό χέρι έχει {n} νότες. Θα σβηστούν. Συνέχεια;', { n: lhNotes.length })}</p></div>
        <div class="modal-foot">
          <button class="btn" type="button" data-cancel-drop-lh>${T('Όχι')}</button>
          <button class="btn btn-primary" type="button" data-confirm-drop-lh>${T('Ναι, συνέχεια')}</button>
        </div>
      `);
      return;
    }
    executeClefTransition(state.abcText, oldClef, val, state.clefChangeMode, preSel, origLastRef, hasNotes);
  };
  document.getElementById('sel-staff').addEventListener('change', e => handleStaffChange(e.target.value));
  document.getElementById('btn-clef-switch-mode')?.addEventListener('click', () => {
    if (!clefChangeCtx) return;
    const ctx = clefChangeCtx;
    const otherMode = ctx.mode === 'notes' ? 'positions' : 'notes';
    const nextAbc = buildClefChangedAbc(ctx.origAbc, ctx.oldClef, ctx.targetStaffVal, otherMode);
    state.activeVoice = 0;
    if (ctx.origLastRef && ctx.origLastRef.voiceIdx === 1 && ctx.targetStaffVal !== 'grand') {
      state.lastInsertedRef = null;
    } else if (ctx.origLastRef) {
      state.lastInsertedRef = { ...ctx.origLastRef };
    }
    applyTextMutation(nextAbc, undefined, undefined, undefined, { skipHistory: true, preSel: ctx.preSel });
    applySelectionSnapshot(ctx.preSel);
    renderSelectionAndCursor();
    if (state.historyPos >= 0 && state.history[state.historyPos]) {
      state.history[state.historyPos] = { snap: snapshot(), selBefore: ctx.preSel };
      updateUndoButtons();
    }
    clefChangeCtx = { ...ctx, mode: otherMode };
    showClefBanner(otherMode);
  });
  document.querySelectorAll('#settings-clef-change-seg, #mob-clef-change-seg').forEach(seg => {
    seg.addEventListener('click', e => {
      const b = e.target.closest('[data-clef-mode]');
      if (!b) return;
      state.clefChangeMode = b.dataset.clefMode === 'positions' ? 'positions' : 'notes';
      renderAll();
      saveToStorageImmediate();
    });
  });

  document.getElementById('rng-bpm').addEventListener('input', e => {
    flushPendingTextSync();
    const bpm = parseInt(e.target.value, 10) || 105;
    state.abcText = M.updateHeaderInAbc(state.abcText, 'tempo', bpm);
    state.dirty = true;
    renderAll();
  });
  document.getElementById('rng-bpm').addEventListener('change', () => pushHistory());

  function resetToEmptyScore() {
    state.telemetry.startedAt = Date.now();
    state.pickupWhole = 0;
    state.tripletRemaining = 0;
    state.tripletSlotChars = [];
    // Η νέα κενή κρατά την ταμπλατούρα της προηγούμενης
    const tabLine = readTab();
    loadCleanTune(`X:1\n${tabLine ? `%%${tabLine.name}: ${tabLine.value}\n` : ''}T:${T('Νέα Παρτιτούρα')}\nM:4/4\nL:1/8\nQ:1/4=105\nK:C\n`);
  }

  const triggerNewEmpty = () => {
    closePopovers();
    const hasNotes = state.analysis && state.analysis.notes && state.analysis.notes.length > 0;
    const isModifiedText = state.abcText !== DEFAULT_ABC && state.abcText.trim() !== '';
    if (hasNotes || isModifiedText) {
      openModal(`
        <div class="modal-head"><strong>${T('Νέα κενή παρτιτούρα;')}</strong><button class="btn" type="button" data-close>✕</button></div>
        <div class="modal-body"><p style="margin:0;line-height:1.5;">${T('Η τρέχουσα παρτιτούρα θα αντικατασταθεί. Αν θέλεις να την κρατήσεις, αποθήκευσε πρώτα το αρχείο .abc ή PDF.')}</p></div>
        <div class="modal-foot">
          <button class="btn" type="button" data-close>${T('Ακύρωση')}</button>
          <button class="btn btn-primary" type="button" data-confirm-new-empty>${T('Νέο κενό')}</button>
        </div>
      `);
      return;
    }
    resetToEmptyScore();
  };
  document.getElementById('btn-new-empty').addEventListener('click', triggerNewEmpty);
  document.getElementById('btn-new-empty-mob').addEventListener('click', triggerNewEmpty);

  const handleSolfege = e => {
    const b = e.target.closest('[data-sol]');
    if (!b) return;
    state.solfege = b.dataset.sol;
    document.querySelectorAll('#settings-solfege-seg button, #mob-solfege-seg button').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.sol === state.solfege);
    });
    renderPiano();
    renderSelectionAndCursor();
  };
  document.getElementById('settings-solfege-seg').addEventListener('click', handleSolfege);
  document.getElementById('mob-solfege-seg').addEventListener('click', handleSolfege);

  const handleThemeSelect = e => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    state.theme = b.dataset.theme;
    closePopovers();
    renderAll();
  };
  document.getElementById('settings-theme-seg').addEventListener('click', handleThemeSelect);
  document.getElementById('mob-theme-seg').addEventListener('click', handleThemeSelect);

  const handleSoundChange = e => {
    const val = e.target.value;
    if (!SOUND_PRESETS.includes(val)) return;
    state.sound = val;
    renderAll();
    saveToStorageImmediate();
    playTone(69, 0.35);
  };
  document.getElementById('sel-sound')?.addEventListener('change', handleSoundChange);
  document.getElementById('sel-sound-mob')?.addEventListener('change', handleSoundChange);

  document.getElementById('btn-open').addEventListener('click', () => { closePopovers(); openLoadModal(); });
  document.getElementById('btn-open-mob').addEventListener('click', () => { closePopovers(); openLoadModal(); });

  async function loadExampleFile(num) {
    closePopovers();
    flushPendingTextSync();
    let txt = BUILTIN_EXAMPLES[num] || '';
    if (window.location.protocol !== 'file:') {
      try {
        const resp = await fetch(`examples/ypodeigma-${num}.abc`);
        if (resp.ok) txt = await resp.text();
      } catch (_) { /* fallback to BUILTIN_EXAMPLES */ }
    }
    if (txt) requestLoadAbcText(localizeExample(txt), false);
  }
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => stepZoom(-1));
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => stepZoom(1));
  document.getElementById('btn-zoom-reset')?.addEventListener('click', () => setCurrentZoom(100));
  document.getElementById('btn-zoom-out-mob')?.addEventListener('click', () => stepZoom(-1));
  document.getElementById('btn-zoom-in-mob')?.addEventListener('click', () => stepZoom(1));
  document.getElementById('btn-zoom-reset-mob')?.addEventListener('click', () => setCurrentZoom(100));
  document.getElementById('score-scroll').addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  document.getElementById('btn-ex-1').addEventListener('click', () => loadExampleFile(1));
  document.getElementById('btn-ex-2').addEventListener('click', () => loadExampleFile(2));
  document.getElementById('btn-ex-1-mob').addEventListener('click', () => loadExampleFile(1));
  document.getElementById('btn-ex-2-mob').addEventListener('click', () => loadExampleFile(2));
  document.getElementById('btn-shortcuts').addEventListener('click', () => { closePopovers(); openShortcutsModal(); });
  document.getElementById('btn-about-mob').addEventListener('click', () => { closePopovers(); openAboutModal(); });
  document.getElementById('btn-save-mob').addEventListener('click', () => { closePopovers(); openSaveModal(false); });
  const triggerExportAbc = () => {
    closePopovers();
    flushPendingTextSync();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([state.abcText], { type: 'text/plain;charset=utf-8' }));
    const title = (state.analysis && state.analysis.hdr.title) || '';
    a.download = `${sanitizeFilename(title)}.abc`;
    a.click();
    showFeedbackCard();
  };
  document.getElementById('btn-export-abc').addEventListener('click', triggerExportAbc);
  document.getElementById('btn-export-abc-mob').addEventListener('click', triggerExportAbc);
  document.getElementById('btn-export-pdf').addEventListener('click', () => { closePopovers(); exportPdf(); });
  document.getElementById('btn-export-pdf-mob').addEventListener('click', () => { closePopovers(); exportPdf(); });
  document.getElementById('btn-undo-menu').addEventListener('click', () => { closePopovers(); doUndo(); });
  document.getElementById('btn-redo-menu').addEventListener('click', () => { closePopovers(); doRedo(); });
  document.getElementById('btn-cut-menu').addEventListener('click', () => { closePopovers(); doCutSelection(); });
  document.getElementById('btn-copy-menu').addEventListener('click', () => { closePopovers(); doCopySelection(); });
  document.getElementById('btn-paste-menu').addEventListener('click', () => { closePopovers(); doPasteSelection(); });
  document.getElementById('btn-select-all-menu').addEventListener('click', () => { closePopovers(); doSelectAllInVoice(); });

  const doRebarAll = () => {
    flushPendingTextSync();
    const preSel = captureSelection();
    const prevRef = state.lastInsertedRef ? { ...state.lastInsertedRef } : null;
    const savedBeat = prevRef ? getVoiceBeatPos(state.analysis, prevRef) : null;
    const res = M.rebarFromBar(state.abcText, state.analysis, 0, state.pickupWhole);
    if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
    applyTextMutation(res.abcText, undefined, undefined, undefined, { skipHistory: true, preSel });
    if (prevRef && savedBeat !== null) {
      state.lastInsertedRef = findRefByBeatPos(state.analysis, prevRef.voiceIdx, savedBeat);
      renderSelectionAndCursor();
    }
    pushHistory(preSel);
  };
  document.getElementById('btn-rebar-menu').addEventListener('click', () => { closePopovers(); doRebarAll(); });
  document.getElementById('btn-rebar-bars').addEventListener('click', doRebarAll);
  document.getElementById('btn-toggle-abc-menu').addEventListener('click', () => {
    closePopovers();
    state.dockMode = state.dockMode === 'abc' ? 'piano' : 'abc';
    renderPiano();
    if (state.dockMode === 'abc') { abcEditor.value = state.abcText; updateLineNumbers(); }
  });

  document.getElementById('btn-undo').addEventListener('click', doUndo);
  document.getElementById('btn-redo').addEventListener('click', doRedo);
  document.getElementById('btn-play-all').addEventListener('click', () => startPlayback(false));
  document.getElementById('btn-play-cursor').addEventListener('click', () => startPlayback(true));
  document.getElementById('btn-play-cursor-mob').addEventListener('click', () => { closePopovers(); startPlayback(true); });
  document.getElementById('btn-stop').addEventListener('click', stopPlayback);
  document.getElementById('btn-dismiss-warn').addEventListener('click', () => document.getElementById('warn-banner').classList.remove('is-visible'));
  document.getElementById('btn-mxl-dismiss')?.addEventListener('click', dismissMxlBanner);
  document.getElementById('btn-key-ok').addEventListener('click', dismissKeyBanner);
  document.getElementById('btn-key-undo').addEventListener('click', () => { dismissKeyBanner(); doUndo(); });

  function moveCursorLeft() {
    if (state.selectedNoteIdx > 0) {
      state.insertBeforeFirst = false;
      state.selectedNoteIdx--;
      state.selectedIndices = new Set([state.selectedNoteIdx]);
      state.cursorNoteIdx = state.selectedNoteIdx;
      renderSelectionAndCursor();
      syncEditorSelectionToScore();
      scrollPianoToShowMidis(getSoundingMidisForNote(getSelectedNote()));
    } else if (state.selectedNoteIdx === 0) {
      state.insertBeforeFirst = true;
      state.selectedNoteIdx = -1;
      state.selectedIndices = new Set();
      state.cursorNoteIdx = 0;
      renderSelectionAndCursor();
    }
  }
  function moveCursorRight() {
    if (state.insertBeforeFirst && state.analysis && state.analysis.notes.length > 0) {
      state.insertBeforeFirst = false;
      state.selectedNoteIdx = 0;
      state.selectedIndices = new Set([0]);
      state.cursorNoteIdx = 0;
      renderSelectionAndCursor();
      syncEditorSelectionToScore();
      scrollPianoToShowMidis(getSoundingMidisForNote(getSelectedNote()));
    } else if (state.analysis && state.selectedNoteIdx < state.analysis.notes.length - 1) {
      state.insertBeforeFirst = false;
      state.selectedNoteIdx++;
      state.selectedIndices = new Set([state.selectedNoteIdx]);
      state.cursorNoteIdx = state.selectedNoteIdx;
      renderSelectionAndCursor();
      syncEditorSelectionToScore();
      scrollPianoToShowMidis(getSoundingMidisForNote(getSelectedNote()));
    }
  }
  document.getElementById('btn-pitch-up').addEventListener('click', () => stepSelectedPitch(1));
  document.getElementById('btn-pitch-down').addEventListener('click', () => stepSelectedPitch(-1));
  document.getElementById('btn-dur-dec').addEventListener('click', () => stepSelectedDuration(-1));
  document.getElementById('btn-dur-inc').addEventListener('click', () => stepSelectedDuration(1));
  document.getElementById('btn-dur-dot').addEventListener('click', toggleSelectedDot);
  document.getElementById('btn-acc-sharp').addEventListener('click', () => setSelectedAccidental('#'));
  document.getElementById('btn-acc-flat').addEventListener('click', () => setSelectedAccidental('b'));
  document.getElementById('btn-acc-nat').addEventListener('click', () => setSelectedAccidental('n'));

  document.getElementById('btn-chord-modal').addEventListener('click', openChordModal);
  document.getElementById('btn-chord-join-split').addEventListener('click', () => {
    const caps = computeSelectionCapabilities();
    if (caps.chordMode === 'split') doSplitChordToNotes();
    else doJoinNotesToChord();
  });
  document.getElementById('btn-chord-join-menu').addEventListener('click', () => {
    closePopovers();
    const caps = computeSelectionCapabilities();
    if (caps.chordMode === 'split') doSplitChordToNotes();
    else doJoinNotesToChord();
  });
  document.getElementById('btn-delete-note').addEventListener('click', doDeleteSelection);

  document.getElementById('btn-save').addEventListener('click', () => { closePopovers(); openSaveModal(false); });

  document.getElementById('modal-scrim').addEventListener('click', e => {
    if (e.target.closest('[data-cancel-drop-lh]')) {
      pendingDropLhClef = null;
      document.getElementById('sel-staff').value = 'grand';
      closeModal(); return;
    }
    if (e.target.closest('[data-confirm-drop-lh]')) {
      const targetClef = pendingDropLhClef || 'treble';
      pendingDropLhClef = null;
      closeModal();
      applySingleStaffFromGrand(targetClef);
      return;
    }
    if (e.target.id === 'modal-scrim' || e.target.closest('[data-close]')) {
      if (pendingDropLhClef) {
        pendingDropLhClef = null;
        document.getElementById('sel-staff').value = 'grand';
      }
      closeModal(); return;
    }
    const pick = e.target.closest('[data-pick-chord]');
    if (pick) { document.getElementById('inp-chord-free').value = pick.dataset.pickChord; return; }
    if (e.target.closest('[data-apply-meter]')) { applyMeterModal(); return; }
    if (e.target.closest('[data-apply-tab]')) { applyTabModal(); return; }
    if (e.target.closest('[data-apply-chord]')) {
      const n = getSelectedNote();
      if (n) {
        const res = M.setChordSymbolInAbc(state.abcText, state.analysis, n.idx, document.getElementById('inp-chord-free').value.trim());
        if (res.ok) applyTextMutation(res.abcText, n.idx, state.cursorNoteIdx);
      }
      closeModal(); return;
    }
    if (e.target.closest('[data-clear-chord]')) {
      const n = getSelectedNote();
      if (n) {
        const res = M.setChordSymbolInAbc(state.abcText, state.analysis, n.idx, '');
        if (res.ok) applyTextMutation(res.abcText, n.idx, state.cursorNoteIdx);
      }
      closeModal(); return;
    }
    const pickPart = e.target.closest('[data-pick-part]');
    if (pickPart) { document.getElementById('inp-part-free').value = pickPart.dataset.pickPart; return; }
    if (e.target.closest('[data-apply-part]')) {
      const txt = document.getElementById('inp-part-free').value.trim();
      if (txt) {
        const res = M.insertBarSymbolInAbc(state.abcText, state.analysis, state.selectedNoteIdx, `[P:${txt}]`);
        if (res.ok) applyTextMutation(res.abcText);
      }
      closeModal(); return;
    }
    if (e.target.closest('[data-load-pasted]')) {
      const txt = document.getElementById('inp-paste-abc').value;
      if (txt.trim()) requestLoadAbcText(txt, false);
      return;
    }
    if (e.target.closest('[data-confirm-open-dirty]')) {
      const txt = pendingLoadText; pendingLoadText = null;
      const meta = pendingLoadMxlMeta; pendingLoadMxlMeta = null;
      if (txt !== null) requestLoadAbcText(txt, true, meta);
      return;
    }
    if (e.target.closest('[data-confirm-new-empty]')) { closeModal(); resetToEmptyScore(); return; }
    if (e.target.closest('[data-force-save]')) { openSaveModal(true); return; }
    const viewBtn = e.target.closest('#save-view-seg [data-tab-view]');
    if (viewBtn) { applyTabView(viewBtn.dataset.tabView); refreshSaveModal(); return; }
    if (e.target.closest('[data-copy-abc]')) { navigator.clipboard?.writeText(document.getElementById('save-abc-preview').value); return; }
    if (e.target.closest('[data-download-abc]')) {
      const txt = document.getElementById('save-abc-preview').value;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
      const title = (state.analysis && state.analysis.hdr.title) || '';
      a.download = `${sanitizeFilename(title)}.abc`;
      a.click();
      showFeedbackCard();
      return;
    }
    if (e.target.closest('[data-download-pdf]')) { exportPdf(); return; }
    if (e.target.closest('[data-copy-telemetry]')) { navigator.clipboard?.writeText(document.getElementById('telemetry-text').value); }
  });

  // Γράμμα C–B από το πληκτρολόγιο: η οκτάβα που φέρνει τη νότα πιο κοντά στην προηγούμενη (ως μία τετάρτη).
  // Χωρίς προηγούμενη νότα: Ντο4–Σι4 στο κλειδί Σολ, Ντο3–Σι3 στο Φα. Δεν εξαρτάται από το τι φαίνεται στο πιάνο.
  let lastPracticeDiatonic = null;
  function getTypedDiatonic(letterIdx, vm) {
    const MIN = 7, MAX = 48; // Ντο1–Σι6, όσο και το πιάνο
    let ref = null;
    if (state.inputMode === 'practice' && lastPracticeDiatonic !== null) ref = lastPracticeDiatonic;
    else {
      const all = (state.analysis && state.analysis.notes) || [];
      const pitched = all.filter(n => n.voiceIdx === vm.voiceIdx && !n.isRest && n.pitches && n.pitches.length > 0);
      const cur = state.cursorNoteIdx !== null ? all[state.cursorNoteIdx] : null;
      const limit = cur && cur.voiceIdx === vm.voiceIdx ? cur.idx : Infinity;
      const refNote = (state.insertBeforeFirst ? null : pitched.filter(n => n.idx <= limit).pop())
        || (state.insertBeforeFirst || limit !== Infinity ? pitched[0] : null);
      if (refNote) ref = Math.max(...refNote.pitches.map(p => p.diatonic));
    }
    let d;
    if (ref === null) d = ((vm.clef === 'bass' || vm.clef === 'bass-8') ? 21 : 28) + letterIdx;
    else d = ref + ((((letterIdx - ref + 3) % 7) + 7) % 7) - 3;
    while (d < MIN) d += 7;
    while (d > MAX) d -= 7;
    return d;
  }

  // Με ελληνική (ή άλλη μη λατινική) διάταξη το e.key είναι π.χ. «ψ». Τότε μετράει η θέση του πλήκτρου: KeyC → c.
  // Σε λατινικές διατάξεις (QWERTY, AZERTY, QWERTZ) ισχύει πάντα το γράμμα που γράφει το πλήκτρο.
  function getLatinKey(e) {
    const key = String(e.key || '');
    const code = /^Key([A-Z])$/.exec(e.code || '');
    return (code && key.length === 1 && key > '\u024F' ? code[1] : key).toLowerCase();
  }

  document.addEventListener('keydown', e => {
    const letter = getLatinKey(e);
    if (e.ctrlKey && letter === 'p') { e.preventDefault(); exportPdf(); return; }
    if (e.ctrlKey && e.shiftKey && letter === 'l') { e.preventDefault(); openTelemetryModal(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.ctrlKey && letter === 'z') { e.preventDefault(); doUndo(); return; }
    if (e.ctrlKey && letter === 'y') { e.preventDefault(); doRedo(); return; }
    if (e.ctrlKey && letter === 'a') { e.preventDefault(); doSelectAllInVoice(); return; }
    if (e.ctrlKey && letter === 'g') {
      e.preventDefault();
      if (e.shiftKey) doSplitChordToNotes();
      else doJoinNotesToChord();
      return;
    }
    if (e.ctrlKey && letter === 'c') { e.preventDefault(); doCopySelection(); return; }
    if (e.ctrlKey && letter === 'x') { e.preventDefault(); doCutSelection(); return; }
    if (e.ctrlKey && letter === 'v') { e.preventDefault(); doPasteSelection(); return; }

    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      state.inputMode = state.inputMode === 'practice' ? 'write' : 'practice';
      renderPiano();
      return;
    }

    const durMap = { '1': 1, '2': 0.5, '3': 0.25, '4': 0.125, '5': 0.0625, '6': 0.03125 };
    if (durMap[e.key]) {
      const caps = computeSelectionCapabilities();
      if (!caps.canSetDur) return;
      const selN = getSelectedNote();
      if (selN) {
        flushPendingTextSync();
        dismissKeyBanner();
        const res = M.changeDurationInAbc(state.abcText, state.analysis, selN.idx, durMap[e.key], ABCJS);
        if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
        applyTextMutation(res.abcText, selN.idx, state.cursorNoteIdx);
      }
      return;
    }
    if (e.key === '0') { insertNote(null); return; }
    if (e.key === '.') {
      const caps = computeSelectionCapabilities();
      if (!caps.canSetDur) return;
      const selN = getSelectedNote();
      if (selN) {
        flushPendingTextSync();
        dismissKeyBanner();
        const baseDurs = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
        let targetDur = selN.durationWhole * 1.5;
        for (const bd of baseDurs) {
          if (Math.abs(selN.durationWhole - bd * 1.5) < 0.002) { targetDur = bd; break; }
        }
        const res = M.changeDurationInAbc(state.abcText, state.analysis, selN.idx, targetDur, ABCJS);
        if (!res.ok) { if (res.message) showWarnBanner(res.message); return; }
        applyTextMutation(res.abcText, selN.idx, state.cursorNoteIdx);
      }
      return;
    }

    const keyLetterIdx = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
    if (keyLetterIdx[letter] !== undefined) {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+F, Ctrl+D κ.λπ. ανήκουν στον browser
      flushPendingTextSync();
      const vm = getActiveVoiceMeta();
      const d = getTypedDiatonic(keyLetterIdx[letter], vm);
      const midi = M.diatonicToMidi(d, vm.keyStr, null, vm.keyAccMap);
      if (state.inputMode === 'practice') {
        lastPracticeDiatonic = d;
        playTone(midi, 0.30);
        return;
      }
      lastPracticeDiatonic = null;
      insertNote(midi, d);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey && state.analysis) {
        const cur = state.cursorNoteIdx !== null ? state.cursorNoteIdx : state.selectedNoteIdx;
        if (cur > 0) selectRangeToIndex(cur - 1);
      } else {
        moveCursorLeft();
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey && state.analysis) {
        const cur = state.cursorNoteIdx !== null ? state.cursorNoteIdx : state.selectedNoteIdx;
        if (cur >= 0 && cur < state.analysis.notes.length - 1) selectRangeToIndex(cur + 1);
      } else {
        moveCursorRight();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (e.shiftKey) stepSelectedDuration(1);
      else stepSelectedPitch(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (e.shiftKey) stepSelectedDuration(-1);
      else stepSelectedPitch(-1);
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); doDeleteSelection(); }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => renderAll(), 120); });
  window.addEventListener('beforeunload', saveToStorageImmediate);
  window.addEventListener('pagehide', saveToStorageImmediate);

  // --- Αλλαγή γλώσσας χωρίς επαναφόρτωση ---
  function applyLanguageToPage() {
    const lang = I18N.getLang();
    document.documentElement.lang = lang;
    document.title = `${APP_NAME} — ${T(APP_TAGLINE)}`;
    I18N.applyStatic();
    const ver = document.getElementById('brand-ver');
    if (ver) ver.textContent = T('Πρώιμη έκδοση {v}', { v: APP_VERSION });
    document.querySelectorAll('#settings-lang-seg button, #mob-lang-seg button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.lang === lang);
    });
  }

  function setLanguage(lang) {
    if (!I18N.isLang(lang)) return false;
    if (lang === I18N.getLang()) return true;
    flushPendingTextSync();
    // Το παράδειγμα που δεν έχει πειραχτεί αλλάζει κι αυτό τίτλο
    const example = [1, 2].find(n => state.abcText === localizeExample(BUILTIN_EXAMPLES[n]));
    const wasDirty = state.dirty;
    I18N.setLang(lang);
    closeModal();
    closeNoteContextMenu();
    dismissKeyBanner();
    dismissClefBanner();
    dismissMxlBanner();
    document.getElementById('warn-banner').classList.remove('is-visible');
    if (example && state.history.length <= 1) {
      state.abcText = localizeExample(BUILTIN_EXAMPLES[example]);
      const ed = document.getElementById('abc-text-editor');
      if (ed) ed.value = state.abcText;
      state.history = [];
      state.historyPos = -1;
    }
    applyLanguageToPage();
    renderAll();
    if (state.history.length === 0) pushHistory();
    state.dirty = wasDirty;
    return true;
  }

  const handleLangClick = e => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    savedLang = b.dataset.lang;
    setLanguage(savedLang);
    scheduleStorageSave();
  };
  ['settings-lang-seg', 'mob-lang-seg'].forEach(id => {
    const seg = document.getElementById(id);
    if (seg) seg.addEventListener('click', handleLangClick);
  });

  // Brand & Feedback init (B1, B2, B4, B6)
  const brandNameEl = document.getElementById('brand-name');
  const brandVerEl = document.getElementById('brand-ver');
  if (brandNameEl) brandNameEl.textContent = APP_NAME;
  if (brandVerEl) brandVerEl.textContent = T('Πρώιμη έκδοση {v}', { v: APP_VERSION });
  const brandPillEl = document.getElementById('brand-pill');
  if (brandPillEl) brandPillEl.addEventListener('click', e => { e.preventDefault(); closePopovers(); openAboutModal(); });
  const btnAboutEl = document.getElementById('btn-about');
  if (btnAboutEl) btnAboutEl.addEventListener('click', () => { closePopovers(); openAboutModal(); });

  const fbBtnTop = document.getElementById('btn-feedback-top');
  const fbBtn = document.getElementById('btn-feedback');
  const fbMobBtn = document.getElementById('btn-feedback-mob');
  if (FEEDBACK_FORM_URL) {
    if (fbBtnTop) { fbBtnTop.href = FEEDBACK_FORM_URL; fbBtnTop.style.display = ''; }
    if (fbBtn) { fbBtn.href = FEEDBACK_FORM_URL; fbBtn.style.display = ''; }
    if (fbMobBtn) { fbMobBtn.href = FEEDBACK_FORM_URL; fbMobBtn.style.display = ''; }
  } else {
    if (fbBtnTop) fbBtnTop.style.display = 'none';
    if (fbBtn) fbBtn.style.display = 'none';
    if (fbMobBtn) fbMobBtn.style.display = 'none';
  }
  const fbDismiss = document.getElementById('btn-feedback-dismiss');
  if (fbDismiss) fbDismiss.addEventListener('click', () => {
    const card = document.getElementById('feedback-card');
    if (card) card.classList.remove('is-visible');
  });

  loadSavedState();
  document.querySelectorAll('#settings-solfege-seg button, #mob-solfege-seg button').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.sol === state.solfege);
  });

  applyLanguageToPage();
  renderAll();
  pushHistory();
})();
