/* ============================================================
   VETRIVEL TNPSC — Topic-wise Question Replacement
   Updates existing Firestore documents by their stable document IDs.
   Never creates documents. Requires an exact ID-set match and admin confirmation.
   ============================================================ */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const DATA_BASE = new URL('data/', window.location.href).toString();
  let units = [];
  let baselineQuestions = [];
  let incomingQuestions = [];
  let matchedDocs = [];
  let selectedUnit = null;
  let validated = false;

  function setStatus(message, isError = false) {
    const el = $('replace-status');
    if (!el) return;
    el.style.display = 'block';
    el.style.color = isError ? 'var(--red)' : 'var(--muted)';
    el.textContent = message;
  }

  function normalizeArray(data) {
    return Array.isArray(data) ? data : (Array.isArray(data?.questions) ? data.questions : null);
  }

  function questionId(q) {
    return String(q?.id || q?.originalId || '').trim();
  }

  function validQuestion(q) {
    return q && questionId(q)
      && typeof q.questionText === 'string' && q.questionText.trim()
      && Array.isArray(q.options) && q.options.length === 4
      && q.options.every(x => typeof x === 'string' && x.trim())
      && Number.isInteger(q.correctAnswerIndex)
      && q.correctAnswerIndex >= 0 && q.correctAnswerIndex <= 3
      && typeof q.explanation === 'string' && q.explanation.trim();
  }

  async function fetchJson(file) {
    const response = await fetch(DATA_BASE + encodeURIComponent(file).replace(/%2F/gi, '/') + '?v=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error(file + ' load ஆகவில்லை (HTTP ' + response.status + ')');
    return response.json();
  }

  async function loadUnits() {
    const select = $('replace-unit');
    const loadBtn = $('replace-load-unit');
    if (!select || !loadBtn) return;
    loadBtn.disabled = true;
    setStatus('Topic பட்டியல் load ஆகிறது...');
    try {
      const index = await fetchJson('series-index.json');
      units = Array.isArray(index.units) ? index.units.filter(u => u && u.file && u.class) : [];
      select.innerHTML = '<option value="">— Topic / Unit தேர்வு செய்யவும் —</option>' +
        units.map((u, i) => '<option value="' + i + '">' +
          String(u.class).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) +
          ' (' + Number(u.count || 0) + ' Q)</option>').join('');
      setStatus(units.length + ' Tamil units கிடைத்தன. ஒரு unit தேர்வு செய்யவும்.');
    } catch (error) {
      setStatus('Topic பட்டியல் load செய்ய முடியவில்லை: ' + error.message, true);
    } finally {
      loadBtn.disabled = false;
    }
  }

  async function loadSelectedUnit() {
    const index = $('replace-unit').value;
    selectedUnit = index === '' ? null : units[Number(index)];
    baselineQuestions = [];
    incomingQuestions = [];
    matchedDocs = [];
    validated = false;

    $('replace-preview').innerHTML = '';
    $('replace-apply').disabled = true;
    $('replace-file').value = '';
    if (!selectedUnit) {
      setStatus('முதலில் ஒரு Topic / Unit தேர்வு செய்யவும்.');
      return;
    }
    $('replace-load-unit').disabled = true;
    try {
      const raw = await fetchJson(selectedUnit.file);
      const arr = normalizeArray(raw);
      if (!arr || !arr.length) throw new Error('Unit JSON-ல் questions இல்லை.');
      const ids = arr.map(q => questionId(q));
      if (ids.some(id => !id) || new Set(ids).size !== ids.length) {
        throw new Error('Existing unit JSON-ல் missing / duplicate IDs உள்ளன. பாதுகாப்புக்காக நிறுத்தப்பட்டது.');
      }
      baselineQuestions = arr;
      setStatus('✅ ' + selectedUnit.class + ' தேர்வு செய்யப்பட்டது. Existing questions: ' + arr.length +
        '. இப்போது அதே IDs கொண்ட புதிய upgraded JSON file upload செய்யவும்.');
    } catch (error) {
      selectedUnit = null;
      setStatus('Unit load error: ' + error.message, true);
    } finally {
      $('replace-load-unit').disabled = false;
    }
  }

  async function readIncomingFile(file) {
    validated = false;
    incomingQuestions = [];
    matchedDocs = [];
    $('replace-apply').disabled = true;
    $('replace-preview').innerHTML = '';
    if (!selectedUnit || !baselineQuestions.length) {
      setStatus('முதலில் Topic / Unit load செய்யவும்.', true);
      return;
    }
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const arr = normalizeArray(parsed);
      if (!arr || !arr.length) throw new Error('JSON root ஒரு questions array ஆக இருக்க வேண்டும்.');
      const invalid = arr.findIndex(q => !validQuestion(q));
      if (invalid !== -1) throw new Error('Question #' + (invalid + 1) + '-ல் ID / question / 4 options / answer index / explanation சரியாக இல்லை.');
      const newIds = arr.map(q => questionId(q));
      if (new Set(newIds).size !== newIds.length) throw new Error('New JSON-ல் duplicate IDs உள்ளன.');
      const oldIds = baselineQuestions.map(q => q.id.trim());
      const oldSet = new Set(oldIds);
      const newSet = new Set(newIds);
      const missing = oldIds.filter(id => !newSet.has(id));
      const extra = newIds.filter(id => !oldSet.has(id));
      if (missing.length || extra.length || arr.length !== baselineQuestions.length) {
        throw new Error('ID mismatch. Existing: ' + oldIds.length + ', New: ' + arr.length +
          ', Missing: ' + missing.length + ', Extra: ' + extra.length +
          '. முழு unit ID set match ஆக வேண்டும்; எந்த update-மும் செய்யப்படவில்லை.');
      }
      incomingQuestions = arr;
      await preflightFirestore();
    } catch (error) {
      setStatus('❌ Validation failed: ' + error.message, true);
    }
  }

  async function preflightFirestore() {
    setStatus('Firestore-ல் ' + incomingQuestions.length + ' existing IDs மட்டும் சரிபார்க்கப்படுகிறது...');
    const refs = incomingQuestions.map(q => db.collection('questions').doc(questionId(q)));
    const snaps = await Promise.all(refs.map(ref => ref.get()));
    const missing = [];
    const wrongUnit = [];
    matchedDocs = [];
    snaps.forEach((snap, i) => {
      const q = incomingQuestions[i];
      if (!snap.exists) {
        missing.push(questionId(q));
        return;
      }
      const old = snap.data() || {};
      if ((old.subject && old.subject !== 'group4series') ||
          (old.class && old.class !== selectedUnit.class)) {
        wrongUnit.push(questionId(q) + ' ( + (old.subject || '?') + ' / ' + (old.class || '?') + ')');
        return;
      }
      matchedDocs.push({ id: questionId(q), ref: refs[i], question: q });
    });
    if (missing.length || wrongUnit.length || matchedDocs.length !== incomingQuestions.length) {
      matchedDocs = [];
      throw new Error('Firestore preflight failed. Missing docs: ' + missing.length +
        '; வேறு unit-க்கு சேர்ந்த docs: ' + wrongUnit.length +
        '. பாதுகாப்புக்காக ஒரு question கூட மாற்றப்படவில்லை.');
    }
    validated = true;
    $('replace-apply').disabled = false;
    const preview = $('replace-preview');
    preview.innerHTML = '<div style="padding:12px;border:1px solid var(--green);border-radius:10px;background:#f0fdf4;color:#166534;">' +
      '<strong>✅ Replacement Preview Ready</strong><br>' +
      'Selected unit: ' + selectedUnit.class + '<br>' +
      'Existing IDs matched: ' + matchedDocs.length + ' / ' + incomingQuestions.length + '<br>' +
      'New documents: 0 · Missing IDs: 0 · Duplicate IDs: 0<br>' +
      '<strong>இன்னும் Firestore update செய்யப்படவில்லை.</strong></div>';
    setStatus('✅ All IDs match. Preview சரிபார்த்து “Confirm & Replace” அழுத்தினால் மட்டுமே update நடக்கும்.');
  }

  async function applyReplacement() {
    if (!validated || !selectedUnit || matchedDocs.length !== incomingQuestions.length) {
      setStatus('Valid preview இல்லை. மீண்டும் JSON validate செய்யவும்.', true);
      return;
    }
    const confirmed = window.confirm(
      'கவனம்: ' + selectedUnit.class + ' topic-ல் உள்ள ' + matchedDocs.length +
      ' existing questions-ன் content update செய்யப்படும். Document IDs மாறாது; புதிய documents உருவாகாது. தொடரலாமா?'
    );
    if (!confirmed) return;

    const button = $('replace-apply');
    button.disabled = true;
    button.textContent = 'Updating...';
    try {
      const BATCH_SIZE = 400;
      for (let start = 0; start < matchedDocs.length; start += BATCH_SIZE) {
        const chunk = matchedDocs.slice(start, start + BATCH_SIZE);
        const batch = db.batch();
        chunk.forEach(({ ref, question: q }) => {
          batch.update(ref, {
            questionText: q.questionText.trim(),
            options: q.options.map(x => x.trim()),
            correctAnswerIndex: q.correctAnswerIndex,
            explanation: q.explanation.trim(),
            difficulty: q.difficulty || 'Moderate',
            topic: q.topic || null,
            active: q.active !== false,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: auth.currentUser?.email || 'admin'
          });
        });
        await batch.commit();
      }
      validated = false;
      $('replace-preview').innerHTML = '<div style="padding:12px;border:1px solid var(--green);border-radius:10px;background:#f0fdf4;color:#166534;"><strong>✅ ' +
        matchedDocs.length + ' questions successfully replaced.</strong><br>Existing document IDs preserved. New documents created: 0.</div>';
      setStatus('Replacement completed. Website JSON / public cache update தனியாக செய்ய வேண்டும்; Firestore update மட்டும் முடிந்தது.');
      if (typeof toast === 'function') toast(matchedDocs.length + ' questions updated. No duplicates created.', 'success');
    } catch (error) {
      setStatus('❌ Update error: ' + error.message + '. Batch commit நடுவில் error ஏற்பட்டால் committed batch-கள் update ஆகியிருக்கலாம்; Firestore-ல் சரிபார்க்கவும்.', true);
    } finally {
      button.textContent = '✅ Confirm & Replace Existing Questions';
      button.disabled = true;
    }
  }

  // Expose handlers for diagnostics and bind with delegation so controls remain wired.
  window.vetrivelLoadReplacementUnits = loadUnits;
  window.vetrivelLoadSelectedReplacementUnit = loadSelectedUnit;
  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('#replace-load-unit')) { event.preventDefault(); loadUnits(); }
    else if (target.closest('#replace-load-selected-unit')) { event.preventDefault(); loadSelectedUnit(); }
    else if (target.closest('#replace-apply')) { event.preventDefault(); applyReplacement(); }
    else if (target.closest('.tab[data-tab="replace"]') && !units.length) loadUnits();
  });
  document.addEventListener('change', event => {
    const target = event.target;
    if (target instanceof Element && target.matches('#replace-file')) readIncomingFile(target.files?.[0]);
  });
  setStatus('Replacement module ready. Load / Refresh Topics List அழுத்தவும்.');
})();
