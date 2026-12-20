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
    sourcePool: 'practice',
    selectedUnit: null,
    baseline: [],
    incoming: [],
    matched: [],
    toCreate: [],
    remapped: [],
    diffItems: [], diffFilter: 'changed', diffIndex: 0,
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
    state.toCreate = [];
    state.remapped = [];
    state.diffItems = []; state.diffFilter = 'changed'; state.diffIndex = 0;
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
    state.sourcePool = $('replace-source-pool')?.value === 'exam' ? 'exam' : 'practice';
    setStatus('GitHub data/' + state.sourcePool + '/series-index.json-லிருந்து Topic பட்டியல் பெறப்படுகிறது...');

    try {
      const indexPath = state.sourcePool + '/series-index.json';
      const index = await fetchJson(indexPath);
      if (!index || !Array.isArray(index.units)) {
        throw new Error(indexPath + '-ல் units பட்டியல் இல்லை.');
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
      const sourceFile = state.sourcePool + '/' + String(unit.file).replace(/^(?:data\/)?(?:practice|exam)\//, '');
      const raw = await fetchJson(sourceFile);
      const questions = normalizeQuestions(raw);
      if (!questions || !questions.length) {
        throw new Error('Unit JSON-ல் questions array இல்லை அல்லது காலியாக உள்ளது.');
      }

      const ids = questions.map(questionId);
      if (ids.some(id => !id)) throw new Error('Existing JSON-ல் ID இல்லாத question உள்ளது.');
      if (new Set(ids).size !== ids.length) throw new Error('Existing JSON-ல் duplicate IDs உள்ளன.');

      state.selectedUnit = Object.assign({}, unit, { sourcePool: state.sourcePool });
      state.baseline = questions;
      setStatus('✅ Unit load முடிந்தது: ' + unit.class + '\nBaseline source: ' + state.sourcePool.toUpperCase() + '\nExisting questions: ' + questions.length +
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

  function val(v) { return Array.isArray(v) ? v.map(x => String(x == null ? '' : x)).join('\n') : String(v == null ? '' : v); }
  function buildDiffItems() {
    const oldById = new Map(state.baseline.map(q => [questionId(q), q]));
    return state.incoming.map((next, index) => {
      const previous = oldById.get(questionId(next)) || {};
      const keys = [['questionText','Question'],['options','Options'],['correctAnswerIndex','Correct answer'],['explanation','Explanation'],['difficulty','Difficulty'],['topic','Topic']];
      return { id: questionId(next), index, previous, next, changes: keys.filter(([k]) => val(previous[k]) !== val(next[k])) };
    });
  }
  function fieldDiff(label, oldValue, newValue, changed) {
    const fmt = v => escapeHtml(val(v)).replace(/\n/g, '<br>');
    return '<div style="margin:9px 0"><b style="font-size:12px">' + escapeHtml(label) + '</b>' +
      (changed ? '<div style="background:#fff1f2;border-left:3px solid #dc2626;padding:8px;margin-top:4px"><small>OLD −</small><div>' + fmt(oldValue) + '</div></div>' +
       '<div style="background:#ecfdf5;border-left:3px solid #16a34a;padding:8px;margin-top:4px"><small>NEW +</small><div>' + fmt(newValue) + '</div></div>' : '<div style="padding:8px;background:var(--surface,#f8fafc)">' + fmt(newValue) + '</div>') + '</div>';
  }
  function renderDiff() {
    const items = state.diffFilter === 'all' ? state.diffItems : state.diffItems.filter(x => state.diffFilter === 'changed' ? x.changes.length : !x.changes.length);
    const changed = state.diffItems.filter(x => x.changes.length).length;
    if (!items.length) return '<p style="margin-top:12px">இந்த filter-ல் questions இல்லை.</p>';
    state.diffIndex = Math.max(0, Math.min(state.diffIndex, items.length - 1));
    const x = items[state.diffIndex];
    const keys = [['questionText','Question'],['options','Options'],['correctAnswerIndex','Correct answer index'],['explanation','Explanation'],['difficulty','Difficulty'],['topic','Topic']];
    return '<section style="border:1px solid var(--border);border-radius:12px;padding:14px;margin-top:14px">' +
      '<b>Old vs New Question Diff</b> <span style="font-size:12px">' + changed + ' changed · ' + (state.diffItems.length-changed) + ' unchanged</span>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0">' +
      '<select id="replace-diff-filter"><option value="changed" ' + (state.diffFilter==='changed'?'selected':'') + '>Changed only</option><option value="all" ' + (state.diffFilter==='all'?'selected':'') + '>All questions</option><option value="unchanged" ' + (state.diffFilter==='unchanged'?'selected':'') + '>Unchanged only</option></select>' +
      '<button type="button" class="btn secondary" id="replace-diff-prev" ' + (state.diffIndex===0?'disabled':'') + '>← Previous</button>' +
      '<b>' + (state.diffIndex+1) + ' / ' + items.length + '</b>' +
      '<button type="button" class="btn secondary" id="replace-diff-next" ' + (state.diffIndex>=items.length-1?'disabled':'') + '>Next →</button>' +
      '<small>ID: <code>' + escapeHtml(x.id) + '</code></small></div>' +
      keys.map(([k,label]) => fieldDiff(label,x.previous[k],x.next[k],val(x.previous[k])!==val(x.next[k]))).join('') + '</section>';
  }
  function renderManualIds() {
    if (!state.toCreate.length) return '';
    return '<section style="border:1px solid #f59e0b;border-radius:12px;padding:14px;margin-top:14px"><b>Unmatched IDs — Manual Firestore Mapping</b>' +
      '<p style="font-size:12px">Admin question search-ல் actual Firestore document ID கண்டுபிடித்து உள்ளிடவும். Find & Map செய்தால் அந்த ஒரு question மட்டும் அந்த document-ல் update ஆகும்.</p>' +
      state.toCreate.map(x => '<div style="border-top:1px solid var(--border);padding:10px 0"><b>JSON ID: <code>' + escapeHtml(x.id) + '</code></b>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:7px"><input id="manual-target-' + escapeHtml(x.id) + '" placeholder="Actual Firestore document ID" style="flex:1;min-width:200px;padding:8px;border:1px solid var(--border);border-radius:7px">' +
      '<button type="button" class="btn secondary manual-map" data-source="' + escapeHtml(x.id) + '">Find & Map</button></div></div>').join('') + '</section>';
  }
  function renderReplacementPreview() {
    const applyButton = $('replace-apply');
    if (applyButton) applyButton.disabled = !state.validated || state.toCreate.length > 0;
    showPreview('<div style="padding:14px;border:1px solid var(--green);border-radius:12px;background:#f0fdf4;color:#166534;line-height:1.7"><b>✅ Update Preview Ready</b><br>Existing IDs matched: <b>' + (state.matched.length-state.remapped.length) + '</b><br>Alternate IDs mapped: <b>' + state.remapped.length + '</b><br>Unmatched IDs: <b>' + state.toCreate.length + '</b><br>Nothing has been written yet. No question will be deleted.</div>' + renderManualIds() + renderDiff());
  }
  async function mapManualId(sourceId, actualId) {
    sourceId=String(sourceId||'').trim(); actualId=String(actualId||'').trim();
    if (!actualId) throw new Error('Actual Firestore document ID உள்ளிடவும்.');
    if (sourceId===actualId) throw new Error('இந்த JSON ID Firestore-ல் கிடைக்கவில்லை; actual document ID தேவை.');
    const pos=state.toCreate.findIndex(x=>x.id===sourceId); if(pos<0) throw new Error('இந்த question ஏற்கெனவே map செய்யப்பட்டுள்ளது.');
    if (state.matched.some(x=>x.ref.id===actualId)) throw new Error('இந்த Firestore document ஏற்கெனவே பயன்படுத்தப்பட்டுள்ளது.');
    const ref=window.vetrivelFirestore.collection('questions').doc(actualId); const snap=await ref.get();
    if(!snap.exists) throw new Error('Firestore document கிடைக்கவில்லை.');
    const d=snap.data()||{};
    if(d.isPYQ===true || String(d.questionType||'').toUpperCase()==='PYQ') throw new Error('PYQ document-ஐ மாற்ற முடியாது.');
    if((d.subject && d.subject!=='group4series') || (d.class && normalizeClass(d.class)!==normalizeClass(state.selectedUnit.class))) throw new Error('இது வேறு Subject / Unit document.');
    const item=state.toCreate.splice(pos,1)[0]; state.matched.push({id:actualId,ref,question:item.question,type:'update'}); state.remapped.push({id:sourceId,actualId});
    renderReplacementPreview(); setStatus('✅ Manual ID mapping தயார். Confirm செய்த பிறகே இந்த question update ஆகும்.');
  }
  async function preflightFirestore() {
    const firebaseSdk = window.vetrivelFirebase || window.firebase;
    const firestore = window.vetrivelFirestore;
    const adminAuth = window.vetrivelAdminAuth;
    if (!firebaseSdk || !firestore || !adminAuth) throw new Error('Firebase bridge கிடைக்கவில்லை.');
    if (!adminAuth.currentUser || String(adminAuth.currentUser.email || '').toLowerCase() !== ADMIN_EMAIL) {
      throw new Error('Admin login session இல்லை. மீண்டும் login செய்யவும்.');
    }
    if (state.incoming.some(q => q.isPYQ === true || String(q.questionType || '').toUpperCase() === 'PYQ')) {
      throw new Error('PYQ questions உள்ள JSON-ஐ இந்த replacement மூலம் மாற்ற முடியாது.');
    }

    setStatus('Firestore IDs மற்றும் duplicate question text சரிபார்க்கப்படுகிறது. இன்னும் update செய்யப்படவில்லை...');
    const matched = [];
    const missing = [];
    const wrongUnit = [];
    const protectedDocs = [];
    const refs = state.incoming.map(q => firestore.collection('questions').doc(questionId(q)));

    for (let start = 0; start < refs.length; start += 20) {
      const snaps = await Promise.all(refs.slice(start, start + 20).map(ref => ref.get()));
      snaps.forEach((snap, offset) => {
        const question = state.incoming[start + offset];
        const id = questionId(question);
        if (!snap.exists) { missing.push({ id, question }); return; }
        const old = snap.data() || {};
        if (old.isPYQ === true || String(old.questionType || '').toUpperCase() === 'PYQ') {
          protectedDocs.push(id); return;
        }
        if ((old.subject && old.subject !== 'group4series') ||
            (old.class && normalizeClass(old.class) !== normalizeClass(state.selectedUnit.class))) {
          wrongUnit.push(id); return;
        }
        matched.push({ id, ref: refs[start + offset], question, type: 'update' });
      });
    }

    if (wrongUnit.length || protectedDocs.length) {
      throw new Error(
        (wrongUnit.length ? 'வேறு Unit IDs: ' + wrongUnit.slice(0, 5).join(', ') + '. ' : '') +
        (protectedDocs.length ? 'PYQ பாதுகாப்புக்காக நிறுத்தப்பட்டது: ' + protectedDocs.slice(0, 5).join(', ') : '')
      );
    }

    // Missing Firestore IDs are checked by exact question text. If a question
    // exists under an auto-generated ID, update that document instead of creating a duplicate.
    const toCreate = [];
    const remapped = [];
    for (const item of missing) {
      const baselineQuestion = state.baseline.find(q => questionId(q) === item.id);
      const searchTexts = [...new Set([
        String(baselineQuestion && baselineQuestion.questionText || '').trim(),
        String(item.question.questionText || '').trim()
      ].filter(Boolean))];
      const candidateMap = new Map();
      for (const textValue of searchTexts) {
        const snap = await firestore.collection('questions').where('questionText', '==', textValue).limit(10).get();
        snap.docs.forEach(doc => {
          const d = doc.data() || {};
          if (doc.id !== item.id && d.isPYQ !== true &&
              String(d.questionType || '').toUpperCase() !== 'PYQ' &&
              (!d.subject || d.subject === 'group4series') &&
              (!d.class || normalizeClass(d.class) === normalizeClass(state.selectedUnit.class))) {
            candidateMap.set(doc.id, doc);
          }
        });
      }
      const candidates = [...candidateMap.values()];
      if (candidates.length > 1) {
        throw new Error('இந்த question-க்கு பல Firestore documents match ஆகின்றன: ' + item.id + '. Manual check தேவை.');
      }
      if (candidates.length === 1) {
        const doc = candidates[0];
        remapped.push({ id: item.id, actualId: doc.id });
        matched.push({ id: doc.id, ref: doc.ref, question: item.question, type: 'update' });
      } else {
        toCreate.push({ id: item.id, ref: firestore.collection('questions').doc(item.id), question: item.question, type: 'create' });
      }
    }

    state.matched = matched;
    state.toCreate = toCreate;
    state.remapped = remapped;
    state.validated = true;
    $('replace-apply').disabled = toCreate.length > 0;

    state.diffItems = buildDiffItems(); state.diffFilter = 'changed'; state.diffIndex = 0;
    renderReplacementPreview();
    setStatus('✅ Preflight முடிந்தது. Preview-ஐ சரிபார்த்து Confirm செய்தால் புதிய கேள்விகள் update ஆகும்.');
  }

  async function applyReplacement() {
    const total = state.matched.length + state.toCreate.length;
    if (state.busy || !state.validated || state.toCreate.length > 0 || !state.selectedUnit || total !== state.incoming.length) {
      setStatus('சரியான Preview இல்லை. JSON-ஐ மீண்டும் upload செய்யவும்.', true); return;
    }
    const user = window.vetrivelAdminAuth.currentUser;
    if (!user || String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
      setStatus('Admin login session முடிந்தது. மீண்டும் login செய்யவும்.', true); return;
    }
    const updateCount = state.matched.length;
    const createCount = state.toCreate.length;
    if (!window.confirm(
      state.selectedUnit.class + '\n\n' + updateCount + ' questions update செய்யப்படும்.\n' +
      createCount + ' missing questions original IDs-ல் create செய்யப்படும்.\n' +
      'Old questions delete செய்யப்படாது. Backup உருவாக்கப்படாது.\n\nதொடரலாமா?'
    )) return;

    const button = $('replace-apply');
    state.busy = true; button.disabled = true; button.textContent = 'Updating...';
    let committed = 0;
    try {
      const operations = [
        ...state.matched.map(item => ({ ...item, type: 'update' })),
        ...state.toCreate.map(item => ({ ...item, type: 'create' }))
      ];
      for (let start = 0; start < operations.length; start += 400) {
        const batch = window.vetrivelFirestore.batch();
        const chunk = operations.slice(start, start + 400);
        chunk.forEach(item => {
          const q = item.question;
          const update = {
            questionText: q.questionText.trim(),
            options: q.options.map(x => x.trim()),
            correctAnswerIndex: q.correctAnswerIndex,
            explanation: q.explanation.trim(),
            updatedAt: window.vetrivelFirebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: user.email
          };
          if (typeof q.difficulty === 'string' && q.difficulty.trim()) update.difficulty = q.difficulty.trim();
          if (typeof q.topic === 'string') update.topic = q.topic.trim();
          if (item.type === 'update') {
            batch.update(item.ref, update);
          } else {
            const source = Object.assign({}, q);
            delete source.id; delete source.originalId;
            source.examCategory = source.examCategory || 'TNPSC';
            source.examName = source.examName || 'TNPSC_LEGACY';
            source.questionType = 'REGULAR';
            source.subject = 'group4series';
            source.class = state.selectedUnit.class;
            source.isPYQ = false;
            source.pyqYear = null;
            source.active = source.active !== false;
            source.createdAt = window.vetrivelFirebase.firestore.FieldValue.serverTimestamp();
            source.createdBy = user.email;
            Object.assign(source, update);
            batch.set(item.ref, source);
          }
        });
        await batch.commit();
        committed += chunk.length;
        setStatus('⏳ ' + committed + ' / ' + total + ' questions update செய்யப்பட்டன...');
      }

      state.validated = false; state.matched = []; state.toCreate = []; state.incoming = [];
      showPreview('<div style="padding:14px;border:1px solid var(--green);border-radius:12px;background:#f0fdf4;color:#166534;line-height:1.7;"><strong>✅ ' + committed + ' questions updated.</strong><br>Old questions deleted: 0 · Backup created: 0<br>Existing Firestore IDs preserved where available.</div>');
      setStatus('✅ Update முடிந்தது. Dashboard refresh செய்து updated JSON-ஐ GitHub data file-லும் மாற்றவும்.');
      if (typeof toast === 'function') toast(committed + ' questions updated.', 'success');
    } catch (error) {
      setStatus('❌ ' + committed + ' / ' + total + ' operations commit ஆனது. Error: ' + error.message + '. Firestore-ல் partial update உள்ளதா சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', true);
    } finally {
      state.busy = false; button.textContent = '✅ Confirm & Update Questions'; button.disabled = true;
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

    $('replace-preview')?.addEventListener('change', event => {
      if(event.target && event.target.id==='replace-diff-filter'){state.diffFilter=event.target.value;state.diffIndex=0;renderReplacementPreview();}
    });
    $('replace-preview')?.addEventListener('click', async event => {
      if(event.target.closest('#replace-diff-prev')){state.diffIndex=Math.max(0,state.diffIndex-1);renderReplacementPreview();return;}
      if(event.target.closest('#replace-diff-next')){state.diffIndex+=1;renderReplacementPreview();return;}
      const map=event.target.closest('.manual-map');
      if(map){const source=map.dataset.source;const input=$('manual-target-'+source);map.disabled=true;try{await mapManualId(source,input&&input.value);}catch(e){setStatus('❌ Manual mapping: '+e.message,true);}finally{map.disabled=false;}}
    });
    $('replace-source-pool')?.addEventListener('change', () => {
      resetValidation();
      state.units = [];
      state.selectedUnit = null;
      state.baseline = [];
      $('replace-unit')?.replaceChildren(new Option('Load பட்டியலை அழுத்தவும்', ''));
      setStatus('Source மாற்றப்பட்டது. புதிய source-ன் Topic பட்டியலை Load / Refresh செய்யவும்.');
    });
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
      createCount: state.toCreate.length,
      remappedCount: state.remapped.length,
      unmatchedCount: state.toCreate.length,
      changedQuestionCount: state.diffItems.filter(x => x.changes.length).length,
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