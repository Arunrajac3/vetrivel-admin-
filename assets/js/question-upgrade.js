/* Vetrivel TNPSC — Admin-only AI Question Upgrade staging workflow.
   Reads static JSON, builds a reusable AI prompt, validates pasted output,
   and stores immutable original snapshots + AI drafts separately from questions.
   No external AI API key is used in this first pilot. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const BASE = new URL('data/', window.location.href).toString();
  const SOURCES = {
    tamil: { index: 'series-index.json', label: 'Tamil Series' },
    gs: { index: 'gs-series-index.json', label: 'GS Series' }
  };
  let units = [];
  let loadedQuestions = [];
  let selectedIds = new Set();
  let activeUnit = null;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[ch]));
  }
  function isPyq(q) {
    return !!q && (q.isPYQ === true ||
      String(q.questionType || '').toUpperCase() === 'PYQ' ||
      String(q.subject || '').toLowerCase() === 'pyq');
  }
  function qText(q) { return q.questionText || q.question || ''; }
  function qId(q, i) { return String(q.id || (q.class + '-' + (q.topic || '') + '-' + i)); }
  async function fetchJson(file) {
    const url = BASE + encodeURIComponent(file).replace(/%2F/gi, '/') + '?v=' + Date.now();
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(file + ' load failed (HTTP ' + response.status + ')');
    return response.json();
  }
  function selectedQuestions() {
    return loadedQuestions.filter((q, i) => selectedIds.has(qId(q, i)));
  }
  function renderQuestions() {
    const list = $('aiq-question-list');
    const eligible = loadedQuestions.filter(q => !isPyq(q));
    $('aiq-selected-count').textContent = selectedIds.size + ' / 10';
    $('aiq-build-prompt').disabled = selectedIds.size === 0;
    $('aiq-select-first').disabled = eligible.length === 0;
    if (!loadedQuestions.length) {
      list.innerHTML = '<div class="empty">கேள்விகள் load செய்யப்படவில்லை.</div>';
      return;
    }
    list.innerHTML = loadedQuestions.map((q, i) => {
      const id = qId(q, i);
      const pyq = isPyq(q);
      const checked = selectedIds.has(id);
      return '<label class="insta-q-item" style="' + (pyq ? 'opacity:.45;' : '') + '">' +
        '<input type="checkbox" class="aiq-check" data-id="' + esc(id) + '" ' +
        (checked ? 'checked ' : '') + (pyq ? 'disabled ' : '') + '>' +
        '<span class="insta-q-text"><strong>' + esc(qText(q)) + '</strong>' +
        '<span class="insta-q-meta">' + esc(q.topic || q.class || '') + ' · ' +
        (pyq ? 'PYQ — பாதுகாக்கப்பட்டது' : esc(q.difficulty || 'Moderate')) + '</span></span></label>';
    }).join('');
    list.querySelectorAll('.aiq-check').forEach(input => input.addEventListener('change', () => {
      const id = input.dataset.id;
      if (input.checked) {
        if (selectedIds.size >= 10) { input.checked = false; toast('ஒரு pilot batch-க்கு 10 கேள்விகள் மட்டும்.', 'error'); return; }
        selectedIds.add(id);
      } else selectedIds.delete(id);
      renderQuestions();
    }));
  }
  async function loadUnits() {
    const status = $('aiq-load-status');
    status.textContent = 'Index load ஆகிறது...';
    $('aiq-load-units').disabled = true;
    try {
      const source = SOURCES[$('aiq-source').value];
      const index = await fetchJson(source.index);
      units = Array.isArray(index.units) ? index.units : [];
      if (!units.length) throw new Error('Index-ல் units இல்லை.');
      $('aiq-unit').innerHTML = units.map((unit, i) =>
        '<option value="' + i + '">' + esc(unit.class || unit.name || unit.file) +
        ' (' + Number(unit.count || 0) + ' Q)</option>'
      ).join('');
      $('aiq-load-questions').disabled = false;
      status.textContent = '✅ ' + units.length + ' units கிடைத்தன. Unit தேர்வு செய்து Load Questions அழுத்தவும்.';
    } catch (error) {
      status.textContent = '❌ ' + error.message;
      toast('Unit load failed', 'error');
    } finally { $('aiq-load-units').disabled = false; }
  }
  async function loadQuestions() {
    const status = $('aiq-load-status');
    const unit = units[Number($('aiq-unit').value)];
    if (!unit || !unit.file) return;
    $('aiq-load-questions').disabled = true;
    status.textContent = unit.file + ' load ஆகிறது...';
    try {
      const raw = await fetchJson(unit.file);
      loadedQuestions = Array.isArray(raw) ? raw : (raw.questions || []);
      activeUnit = { file: unit.file, class: unit.class || '', source: $('aiq-source').value };
      selectedIds.clear();
      const eligible = loadedQuestions.filter(q => !isPyq(q));
      eligible.slice(0, 10).forEach(q => {
        const i = loadedQuestions.indexOf(q);
        selectedIds.add(qId(q, i));
      });
      renderQuestions();
      status.textContent = '✅ ' + loadedQuestions.length + ' questions loaded · ' +
        eligible.length + ' non-PYQ eligible · PYQ excluded · Firestore question reads: 0.';
    } catch (error) {
      status.textContent = '❌ ' + error.message;
      toast('Question JSON load failed', 'error');
    } finally { $('aiq-load-questions').disabled = false; }
  }
  function buildPrompt() {
    const chosen = selectedQuestions();
    if (!chosen.length || chosen.length > 10) return;
    const source = $('aiq-source').value === 'tamil' ? 'TNPSC தமிழ்' : 'TNPSC GS';
    const payload = chosen.map((q, i) => ({
      originalId: qId(q, loadedQuestions.indexOf(q)),
      class: q.class || (activeUnit && activeUnit.class) || '',
      topic: q.topic || '',
      originalQuestion: qText(q),
      originalOptions: q.options || [],
      originalCorrectAnswerIndex: q.correctAnswerIndex,
      originalExplanation: q.explanation || '',
      originalDifficulty: q.difficulty || 'Moderate'
    }));
    const prompt = [
      'நீங்கள் TNPSC Group 2/2A மற்றும் Group 4 வினாத்தாள் தரநிலையை அறிந்த தமிழ் பாட நிபுணர்.',
      'கீழே உள்ள ஒவ்வொரு ORIGINAL வினாவையும் அதே syllabus/topic-க்குள் வைத்துக் கொண்டு உண்மையான உயர்ந்த தரமான வினாவாக மேம்படுத்தவும்.',
      'விதிகள்:',
      '1. வெறும் சொல் மாற்றம் அல்லது options மாற்றம் மட்டும் செய்ய வேண்டாம். கருத்துப் புரிதல், பயன்பாடு, ஒப்பீடு, கூற்று அடிப்படையிலான reasoning ஆகியவற்றை பயன்படுத்தவும்.',
      '2. ஒவ்வொரு வினாவுக்கும் 4 பொருத்தமான, நம்பத்தகுந்த distractor options வேண்டும்; ஒரே ஒரு சரியான விடை மட்டுமே இருக்க வேண்டும்.',
      '3. கேள்வி தெளிவாகவும் ஒரே பொருள் தருவதாகவும் இருக்க வேண்டும். Ambiguous/பல சரியான விடைகள் வேண்டாம்.',
      '4. கொடுக்கப்பட்ட source-ல் உறுதி செய்யப்படாத வரலாறு/இலக்கணம்/புள்ளிவிவரம்/பக்கம் ஆகியவற்றை கற்பனை செய்ய வேண்டாம். Source தெரியாவிட்டால் sourceReference=null என்று கொடுக்கவும்; சரிபார்க்க வேண்டியதை upgradeReason-ல் குறிப்பிடவும்.',
      '5. பதில் விளக்கம் தமிழில் இருக்க வேண்டும்; சரியான விடை ஏன் சரி, distractors ஏன் தவறு என்பதையும் சுருக்கமாக விளக்கவும்.',
      '6. difficulty "Hard" அல்லது உண்மையில் தேவைப்பட்டால் "Moderate" மட்டும். செயற்கையாக கடினமாக்க வேண்டாம்.',
      '7. PYQ-களை உருவாக்கவோ மாற்றவோ கூடாது.',
      '8. ஒவ்வொரு output-லும் originalId அப்படியே இருக்க வேண்டும்.',
      'OUTPUT: Markdown வேண்டாம். கீழே உள்ள schema-வில் valid JSON array மட்டும் திருப்பவும்:',
      '[{"originalId":"same id","questionText":"மேம்படுத்திய வினா","options":["A","B","C","D"],"correctAnswerIndex":0,"explanation":"தமிழ் விளக்கம்","difficulty":"Hard","sourceReference":null,"upgradeReason":"எந்த reasoning திறனைச் சோதிக்கிறது"}]',
      'இந்த batch-இல் உள்ள கேள்விகள்:',
      JSON.stringify(payload, null, 2),
      'மொழி: ' + source + '. TNPSC syllabus-ஐ மீற வேண்டாம்.'
    ].join('\n\n');
    $('aiq-prompt').value = prompt;
    $('aiq-copy-prompt').disabled = false;
    $('aiq-save-drafts').disabled = false;
    toast('AI prompt தயார். Copy செய்து AI-யில் பயன்படுத்தவும்.', 'success');
  }
  function parseAiResponse() {
    let parsed;
    try { parsed = JSON.parse($('aiq-response').value.trim()); }
    catch (error) { throw new Error('JSON format சரியில்லை. AI output-ல் Markdown code fence நீக்கி paste செய்யவும்.'); }
    if (!Array.isArray(parsed) && parsed && Array.isArray(parsed.questions)) parsed = parsed.questions;
    if (!Array.isArray(parsed)) throw new Error('JSON array அல்லது { questions: [] } format தேவை.');
    const originals = new Map(selectedQuestions().map((q, i) => [qId(q, loadedQuestions.indexOf(q)), q]));
    if (parsed.length !== originals.size) throw new Error('Selected ' + originals.size + ' கேள்விகளுக்கு பதிலாக ' + parsed.length + ' வந்துள்ளது.');
    const seen = new Set();
    return parsed.map((item, i) => {
      if (!item || !originals.has(String(item.originalId))) throw new Error('Response item ' + (i + 1) + ': selected originalId இல்லை.');
      const id = String(item.originalId);
      if (seen.has(id)) throw new Error('Duplicate originalId: ' + id);
      seen.add(id);
      const options = Array.isArray(item.options) ? item.options.map(x => String(x).trim()) : [];
      const answer = Number(item.correctAnswerIndex);
      if (!String(item.questionText || '').trim()) throw new Error(id + ': questionText காலியாக உள்ளது.');
      if (options.length !== 4 || options.some(x => !x) || new Set(options).size !== 4) throw new Error(id + ': நான்கு தனித்த options தேவை.');
      if (!Number.isInteger(answer) || answer < 0 || answer > 3) throw new Error(id + ': correctAnswerIndex 0–3 ஆக இருக்க வேண்டும்.');
      if (!String(item.explanation || '').trim()) throw new Error(id + ': explanation கட்டாயம்.');
      const original = originals.get(id);
      if (isPyq(original)) throw new Error('PYQ safeguard: ' + id);
      return { originalId: id, original, upgraded: {
        questionText: String(item.questionText).trim(),
        options,
        correctAnswerIndex: answer,
        explanation: String(item.explanation).trim(),
        difficulty: ['Hard','Moderate'].includes(item.difficulty) ? item.difficulty : 'Moderate',
        sourceReference: item.sourceReference == null ? null : String(item.sourceReference).trim(),
        upgradeReason: String(item.upgradeReason || '').trim()
      }};
    });
  }
  async function saveDrafts() {
    const button = $('aiq-save-drafts');
    const status = $('aiq-save-status');
    button.disabled = true;
    status.textContent = 'AI response validate ஆகிறது...';
    try {
      const entries = parseAiResponse();
      const user = auth.currentUser;
      if (!user || !user.email) throw new Error('Admin login session இல்லை. மீண்டும் login செய்யவும்.');
      const batch = db.batch();
      entries.forEach(entry => {
        const ref = db.collection('questionUpgradeDrafts').doc();
        const original = entry.original;
        batch.set(ref, {
          schemaVersion: 1,
          status: 'draft',
          sourceFile: activeUnit ? activeUnit.file : '',
          sourceType: activeUnit ? activeUnit.source : 'tamil',
          originalId: entry.originalId,
          originalSnapshot: {
            id: entry.originalId,
            subject: original.subject || '',
            class: original.class || '',
            topic: original.topic || '',
            questionText: qText(original),
            options: Array.isArray(original.options) ? original.options : [],
            correctAnswerIndex: original.correctAnswerIndex,
            explanation: original.explanation || '',
            difficulty: original.difficulty || 'Moderate',
            isPYQ: isPyq(original)
          },
          upgradedQuestion: entry.upgraded,
          createdBy: user.email,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      });
      await batch.commit();
      status.textContent = '✅ ' + entries.length + ' AI drafts தனி staging collection-ல் save செய்யப்பட்டன. Main Question Bank மாற்றப்படவில்லை.';
      $('aiq-response').value = '';
      await loadDrafts();
      toast(entries.length + ' drafts saved safely', 'success');
    } catch (error) {
      status.textContent = '❌ ' + error.message;
      toast('Draft save failed', 'error');
    } finally { button.disabled = false; }
  }
  async function loadDrafts() {
    const list = $('aiq-draft-list');
    list.innerHTML = '<div class="helptext">Drafts load ஆகிறது...</div>';
    try {
      const snap = await db.collection('questionUpgradeDrafts').orderBy('createdAt', 'desc').limit(30).get();
      if (snap.empty) { list.innerHTML = '<div class="empty">இன்னும் drafts இல்லை.</div>'; return; }
      list.innerHTML = snap.docs.map(doc => {
        const d = doc.data();
        const o = d.originalSnapshot || {};
        const n = d.upgradedQuestion || {};
        return '<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin:10px 0;background:#f8fbff;">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><strong>' + esc(o.topic || o.class || 'Tamil / GS') +
          '</strong><span class="badge moderate">DRAFT · NOT PUBLISHED</span></div>' +
          '<div class="helptext" style="margin-top:8px;"><strong>Original:</strong> ' + esc(o.questionText) + '</div>' +
          '<div style="margin-top:8px;"><strong>AI Upgrade:</strong> ' + esc(n.questionText) + '</div>' +
          '<div class="helptext" style="margin-top:6px;">Answer: ' + esc(n.options && n.options[n.correctAnswerIndex]) +
          ' · Difficulty: ' + esc(n.difficulty) + ' · Original ID: ' + esc(d.originalId) + '</div>' +
          '<div class="helptext">Source: ' + esc(n.sourceReference || 'குறிப்பிடப்படவில்லை — verify செய்ய வேண்டும்') + '</div>' +
          '<div class="helptext">Explanation: ' + esc(n.explanation) + '</div></div>';
      }).join('');
    } catch (error) {
      list.innerHTML = '<div class="helptext" style="color:var(--red);">Draft load error: ' + esc(error.message) + '</div>';
    }
  }
  async function copyPrompt() {
    const value = $('aiq-prompt').value;
    try {
      await navigator.clipboard.writeText(value);
      toast('Prompt copied', 'success');
    } catch (error) {
      $('aiq-prompt').focus();
      $('aiq-prompt').select();
      toast('Text select ஆனது. Copy செய்யவும்.', 'error');
    }
  }
  function init() {
    const tab = document.querySelector('.tab[data-tab="ai-upgrade"]');
    tab && tab.addEventListener('click', () => { loadDrafts(); });
    $('aiq-load-units').addEventListener('click', loadUnits);
    $('aiq-source').addEventListener('change', () => {
      units = []; loadedQuestions = []; selectedIds.clear();
      $('aiq-unit').innerHTML = '<option value="">முதலில் Load Units</option>';
      $('aiq-load-questions').disabled = true;
      $('aiq-load-status').textContent = 'Source மாற்றப்பட்டது. Load Units அழுத்தவும்.';
      renderQuestions();
    });
    $('aiq-load-questions').addEventListener('click', loadQuestions);
    $('aiq-select-first').addEventListener('click', () => {
      selectedIds.clear();
      loadedQuestions.filter(q => !isPyq(q)).slice(0,10).forEach(q => selectedIds.add(qId(q, loadedQuestions.indexOf(q))));
      renderQuestions();
    });
    $('aiq-build-prompt').addEventListener('click', buildPrompt);
    $('aiq-copy-prompt').addEventListener('click', copyPrompt);
    $('aiq-save-drafts').addEventListener('click', saveDrafts);
    $('aiq-refresh-drafts').addEventListener('click', loadDrafts);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
