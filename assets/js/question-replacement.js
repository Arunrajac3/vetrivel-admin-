/* ============================================================
   VETRIVEL TNPSC — Safe Topic-wise Question Replacement
   Exact existing-ID match only. No new documents are created.
   ============================================================ */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const DATA_BASE = new URL('./data/', document.baseURI).toString();
  const ADMIN_EMAIL = 'arunrajac3sac@gmail.com';
  const state = {
    units: [],
    selectedUnit: null,
    baseline: [],
    incoming: [],
    matched: [],
    validated: false,
    busy: false
  };

  function setStatus(message, isError = false) {
    const el = $('replace-status');
    if (!el) return;
    el.style.display = 'block';
    el.style.color = isError ? 'var(--red)' : 'var(--muted)';
    el.textContent = message;
  }

  function showPreview(html) {
    const el = $('replace-preview');
    if (el) el.innerHTML = html;
  }

  function resetValidation() {
    state.incoming = [];
    state.matched = [];
    state.validated = false;
    const apply = $('replace-apply');
    if (apply) apply.disabled = true;
    showPreview('');
  }

  function normalizeQuestions(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.questions)) return data.questions;
    return null;
  }

  function questionId(q) {
    return String(q && (q.id || q.originalId) || '').trim();
  }

  function normalizeClass(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function validQuestion(q) {
    return !!q &&
      !!questionId(q) &&
      typeof q.questionText === 'string' && !!q.questionText.trim() &&
      Array.isArray(q.options) && q.options.length === 4 &&
      q.options.every(option => typeof option === 'string' && !!option.trim()) &&
      Number.isInteger(q.correctAnswerIndex) &&
      q.correctAnswerIndex >= 0 && q.correctAnswerIndex <= 3 &&
      typeof q.explanation === 'string' && !!q.explanation.trim();
  }

  async function fetchJson(file) {
    const safeFile = String(file || '');
    if (!safeFile || safeFile.includes('..') || safeFile.startsWith('/')) {
      throw new Error('பாதுகாப்பற்ற data file path.');
    }
    const url = DATA_BASE + safeFile.split('/').map(encodeURIComponent).join('/') +
      '?v=' + encodeURIComponent(String(Date.now()));
    const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error(safeFile + ' கிடைக்கவில்லை (HTTP ' + response.status + '). Hosting-ல் data file உள்ளதா பார்க்கவும்.');
    }
    try {
      return await response.json();
    } catch (_) {
      throw new Error(safeFile + ' சரியான JSON format-ல் இல்லை.');
    }
  }

  async function loadUnits() {
    const select = $('replace-unit');
    const button = $('replace-load-unit');
    if (!select || !button || state.busy) return;

    state.busy = true;
    button.disabled = true;
    button.textContent = 'Loading topics...';
    resetValidation();
    state.selectedUnit = null;
    state.baseline = [];
    setStatus('GitHub data/series-index.json-லிருந்து Topic பட்டியல் பெறப்படுகிறது...');

    try {
      const index = await fetchJson('series-index.json');
      if (!index || !Array.isArray(index.units)) {
        throw new Error('series-index.json-ல் units பட்டியல் இல்லை.');
      }

      state.units = index.units.filter(unit =>
        unit && typeof unit.file === 'string' && unit.file.trim() &&
        typeof unit.class === 'string' && unit.class.trim()
      );

      if (!state.units.length) throw new Error('சரியான Tamil units எதுவும் கிடைக்கவில்லை.');

      select.replaceChildren(new Option('— Topic / Unit தேர்வு செய்யவும் —', ''));
      state.units.forEach((unit, i) => {
        const count = Number(unit.count);
        const label = unit.class + (Number.isFinite(count) ? ' (' + count + ' Q)' : '');
        select.add(new Option(label, String(i)));
      });

      setStatus('✅ ' + state.units.length + ' topics load செய்யப்பட்டன. Topic தேர்வு செய்து “Load Selected Unit Questions” அழுத்தவும்.');
    } catch (error) {
      state.units = [];
      select.replaceChildren(new Option('Topic பட்டியல் load ஆகவில்லை', ''));
      setStatus('❌ Topic பட்டியல் load செய்ய முடியவில்லை: ' + error.message, true);
    } finally {
      state.busy = false;
      button.disabled = false;
      button.textContent = '↻ Load / Refresh Topics List';
    }
  }

  async function loadSelectedUnit() {
    const select = $('replace-unit');
    const button = $('replace-load-selected-unit');
    if (!select || !button || state.busy) return;

    const value = select.value;
    if (value === '' || !state.units[Number(value)]) {
      setStatus('முதலில் Topic / Unit தேர்வு செய்யவும்.', true);
      return;
    }

    const unit = state.units[Number(value)];
    state.busy = true;
    button.disabled = true;
    button.textContent = 'Loading unit...';
    resetValidation();
    state.selectedUnit = null;
    state.baseline = [];
    const fileInput = $('replace-file');
    if (fileInput) fileInput.value = '';
    setStatus('“' + unit.class + '” unit JSON load செய்யப்படுகிறது...');

    try {
      const raw = await fetchJson(unit.file);
      const questions = normalizeQuestions(raw);
      if (!questions || !questions.length) {
        throw new Error('Unit JSON-ல் questions array இல்லை அல்லது காலியாக உள்ளது.');
      }

      const ids = questions.map(questionId);
      if (ids.some(id => !id)) throw new Error('Existing JSON-ல் ID இல்லாத question உள்ளது.');
      if (new Set(ids).size !== ids.length) throw new Error('Existing JSON-ல் duplicate IDs உள்ளன.');

      state.selectedUnit = unit;
      state.baseline = questions;
      setStatus('✅ Unit load முடிந்தது: ' + unit.class + '\nExisting questions: ' + questions.length +
        '\nஇப்போது அதே IDs கொண்ட upgraded JSON file upload செய்யவும்.');
    } catch (error) {
      state.selectedUnit = null;
      state.baseline = [];
      setStatus('❌ Unit load error: ' + error.message, true);
    } finally {
      state.busy = false;
      button.disabled = false;
      button.textContent = '📂 Load Selected Unit Questions';
    }
  }

  async function readIncomingFile(file) {
    resetValidation();
    if (!file) return;
    if (state.busy) {
      setStatus('முந்தைய செயல் முடிந்த பிறகு மீண்டும் முயற்சிக்கவும்.', true);
      return;
    }
    if (!state.selectedUnit || !state.baseline.length) {
      setStatus('முதலில் Topic பட்டியல் load செய்து, ஒரு Unit-ஐ Load Selected Unit Questions மூலம் திறக்கவும்.', true);
      const input = $('replace-file');
      if (input) input.value = '';
      return;
    }

    state.busy = true;
    setStatus('JSON format, question fields, duplicate IDs மற்றும் முழு ID set சரிபார்க்கப்படுகிறது...');
    try {
      if (!/\.json$/i.test(file.name)) throw new Error('JSON file மட்டும் upload செய்யவும்.');
      const parsed = JSON.parse(await file.text());
      const questions = normalizeQuestions(parsed);
      if (!questions || !questions.length) throw new Error('JSON root ஒரு questions array அல்லது { questions: [] } ஆக இருக்க வேண்டும்.');

      const invalidIndex = questions.findIndex(q => !validQuestion(q));
      if (invalidIndex !== -1) {
        throw new Error('Question #' + (invalidIndex + 1) + '-ல் ID / question / 4 options / answer index / explanation சரியாக இல்லை.');
      }

      const newIds = questions.map(questionId);
      if (new Set(newIds).size !== newIds.length) throw new Error('புதிய JSON-ல் duplicate IDs உள்ளன.');

      const oldIds = state.baseline.map(questionId);
      const oldSet = new Set(oldIds);
      const newSet = new Set(newIds);
      const missing = oldIds.filter(id => !newSet.has(id));
      const extra = newIds.filter(id => !oldSet.has(id));

      if (missing.length || extra.length || questions.length !== state.baseline.length) {
        throw new Error('ID mismatch — Existing: ' + oldIds.length + ', New: ' + questions.length +
          ', Missing: ' + missing.length + ', Extra: ' + extra.length +
          '. முழு Unit ID set match ஆகவில்லை; Firestore update செய்யப்படாது.');
      }

      state.incoming = questions;
      await preflightFirestore();
    } catch (error) {
      resetValidation();
      setStatus('❌ JSON validation / Firestore check failed: ' + error.message, true);
    } finally {
      state.busy = false;
    }
  }

  async function preflightFirestore() {
    const firebaseSdk = window.vetrivelFirebase || window.firebase;
    const firestore = window.vetrivelFirestore;
    const adminAuth = window.vetrivelAdminAuth;
    if (!firebaseSdk || !firestore || !adminAuth) {
      throw new Error('Firebase bridge கிடைக்கவில்லை. Admin page-ல் Firebase initialization சரிபார்க்கவும்.');
    }
    if (!adminAuth.currentUser || String(adminAuth.currentUser.email || '').toLowerCase() !== ADMIN_EMAIL) {
      throw new Error('Admin login session இல்லை அல்லது அனுமதிக்கப்பட்ட admin account அல்ல. மீண்டும் login செய்யவும்.');
    }

    setStatus('Firestore-ல் ' + state.incoming.length + ' existing document IDs சரிபார்க்கப்படுகிறது. எந்த data-வும் update ஆகவில்லை...');
    const refs = state.incoming.map(q => firestore.collection('questions').doc(questionId(q)));
    const missing = [];
    const wrongUnit = [];
    const matched = [];

    // Limit concurrent reads to avoid a burst of Firestore requests.
    for (let start = 0; start < refs.length; start += 20) {
      const chunkRefs = refs.slice(start, start + 20);
      const chunkSnaps = await Promise.all(chunkRefs.map(ref => ref.get()));
      chunkSnaps.forEach((snap, offset) => {
        const q = state.incoming[start + offset];
        const id = questionId(q);
        if (!snap.exists) {
          missing.push(id);
          return;
        }
        const old = snap.data() || {};
        if ((old.subject && old.subject !== 'group4series') ||
            (old.class && normalizeClass(old.class) !== normalizeClass(state.selectedUnit.class))) {
          wrongUnit.push(id);
          return;
        }
        matched.push({ id, ref: chunkRefs[offset], question: q });
      });
    }

    if (missing.length || wrongUnit.length || matched.length !== state.incoming.length) {
      const details = [];
      if (missing.length) details.push('Firestore-ல் இல்லாத IDs: ' + missing.length + ' (' + missing.slice(0, 5).join(', ') + ')');
      if (wrongUnit.length) details.push('வேறு subject / unit-க்கு சேர்ந்த IDs: ' + wrongUnit.length + ' (' + wrongUnit.slice(0, 5).join(', ') + ')');
      throw new Error(details.join('. ') + '. பாதுகாப்புக்காக எந்த question-மும் மாற்றப்படவில்லை.');
    }

    state.matched = matched;
    state.validated = true;
    const apply = $('replace-apply');
    if (apply) apply.disabled = false;

    showPreview(
      '<div style="padding:14px;border:1px solid var(--green);border-radius:12px;background:#f0fdf4;color:#166534;line-height:1.7;">' +
      '<strong>✅ Replacement Preview Ready</strong><br>' +
      'Selected Unit: ' + escapeHtml(state.selectedUnit.class) + '<br>' +
      'Existing IDs matched: <strong>' + matched.length + ' / ' + state.incoming.length + '</strong><br>' +
      'New documents: 0 · Missing IDs: 0 · Duplicate IDs: 0<br>' +
      '<strong>இன்னும் Firestore update செய்யப்படவில்லை.</strong></div>'
    );
    setStatus('✅ எல்லா IDs-யும் Firestore-ல் அதே Unit-க்கு match ஆகின்றன. Preview சரிபார்த்த பிறகு மட்டுமே Confirm செய்யவும்.');
  }

  async function applyReplacement() {
    if (state.busy || !state.validated || !state.selectedUnit ||
        state.matched.length !== state.incoming.length || !state.matched.length) {
      setStatus('Valid Preview இல்லை. JSON file-ஐ மீண்டும் upload செய்து validation செய்யவும்.', true);
      return;
    }
    if (!window.vetrivelAdminAuth.currentUser || String(window.vetrivelAdminAuth.currentUser.email || '').toLowerCase() !== ADMIN_EMAIL) {
      setStatus('Admin login session முடிந்துவிட்டது. மீண்டும் login செய்து validation செய்யவும்.', true);
      return;
    }

    const count = state.matched.length;
    const confirmed = window.confirm(
      'கவனம்!\n\n' + state.selectedUnit.class + '\n' + count +
      ' existing questions மட்டும் update செய்யப்படும்.\nDocument IDs மாறாது; புதிய documents உருவாகாது.\n\nதொடரலாமா?'
    );
    if (!confirmed) return;

    const button = $('replace-apply');
    state.busy = true;
    button.disabled = true;
    button.textContent = 'Updating...';
    let committed = 0;

    try {
      const BATCH_SIZE = 400;
      for (let start = 0; start < state.matched.length; start += BATCH_SIZE) {
        const chunk = state.matched.slice(start, start + BATCH_SIZE);
        const batch = window.vetrivelFirestore.batch();
        chunk.forEach(({ ref, question }) => {
          const update = {
            questionText: question.questionText.trim(),
            options: question.options.map(option => option.trim()),
            correctAnswerIndex: question.correctAnswerIndex,
            explanation: question.explanation.trim(),
            updatedAt: window.vetrivelFirebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: window.vetrivelAdminAuth.currentUser.email
          };
          if (typeof question.difficulty === 'string' && question.difficulty.trim()) {
            update.difficulty = question.difficulty.trim();
          }
          if (typeof question.topic === 'string') update.topic = question.topic.trim();
          // Preserve subject, class, isPYQ, pyqYear, active and all unrelated metadata.
          batch.update(ref, update);
        });
        await batch.commit();
        committed += chunk.length;
      }

      state.validated = false;
      state.matched = [];
      state.incoming = [];
      showPreview(
        '<div style="padding:14px;border:1px solid var(--green);border-radius:12px;background:#f0fdf4;color:#166534;line-height:1.7;">' +
        '<strong>✅ ' + committed + ' questions successfully replaced.</strong><br>' +
        'Existing document IDs preserved. New documents created: 0.<br>' +
        'Subject / Class / PYQ / Active metadata preserved.</div>'
      );
      setStatus('✅ Replacement completed. Firestore update மட்டும் முடிந்தது. Public JSON / GitHub data file தனியாக update செய்ய வேண்டும்.');
      if (typeof toast === 'function') toast(committed + ' questions updated. No new documents created.', 'success');
    } catch (error) {
      setStatus('❌ Update error after ' + committed + ' questions committed: ' + error.message +
        '. Firestore-ல் ஏற்கனவே commit ஆன documents-ஐ சரிபார்க்கவும்.', true);
    } finally {
      state.busy = false;
      button.textContent = '✅ Confirm & Replace Existing Questions';
      button.disabled = true;
    }
  }

  function init() {
    const loadTopics = $('replace-load-unit');
    const loadSelected = $('replace-load-selected-unit');
    const fileInput = $('replace-file');
    const apply = $('replace-apply');

    if (!loadTopics || !loadSelected || !fileInput || !apply) {
      console.error('Vetrivel replacement tab: required HTML controls are missing.');
      return;
    }

    loadTopics.addEventListener('click', event => {
      event.preventDefault();
      loadUnits();
    });
    loadSelected.addEventListener('click', event => {
      event.preventDefault();
      loadSelectedUnit();
    });
    fileInput.addEventListener('change', event => {
      readIncomingFile(event.target.files && event.target.files[0]);
    });
    apply.addEventListener('click', event => {
      event.preventDefault();
      applyReplacement();
    });

    document.querySelector('.tab[data-tab="replace"]')?.addEventListener('click', () => {
      if (!state.units.length && !state.busy) loadUnits();
    });

    window.vetrivelReplacementDiagnostics = () => ({
      moduleLoaded: true,
      topicCount: state.units.length,
      selectedUnit: state.selectedUnit ? state.selectedUnit.class : null,
      baselineCount: state.baseline.length,
      incomingCount: state.incoming.length,
      matchedCount: state.matched.length,
      validated: state.validated,
      dataBase: DATA_BASE
    });

    setStatus('Replacement module ready. “Load / Refresh Topics List” அழுத்தவும்.');
    console.info('Vetrivel topic replacement module ready. Data base:', DATA_BASE);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();