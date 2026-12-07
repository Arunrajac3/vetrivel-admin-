/* SSC/RRB static JSON practice. Shared behavior stays isolated from the legacy TNPSC page. */
(function () {
  'use strict';

  const EXAMS = {
    SSC: [
      { id: 'cgl', name: 'CGL', label: 'SSC CGL', subjects: [['quantitative_aptitude', 'Quantitative Aptitude'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['english_language', 'English Language'], ['general_awareness', 'General Awareness']] },
      { id: 'chsl', name: 'CHSL', label: 'SSC CHSL', subjects: [['quantitative_aptitude', 'Quantitative Aptitude'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['english_language', 'English Language'], ['general_awareness', 'General Awareness']] },
      { id: 'cpo', name: 'CPO', label: 'SSC CPO', subjects: [['general_reasoning', 'General Reasoning'], ['general_knowledge', 'General Knowledge'], ['quantitative_aptitude', 'Quantitative Aptitude'], ['english_comprehension', 'English Comprehension']] },
      { id: 'mts', name: 'MTS', label: 'SSC MTS', subjects: [['numerical_and_mathematical_ability', 'Numerical and Mathematical Ability'], ['reasoning_ability_and_problem_solving', 'Reasoning Ability and Problem Solving'], ['general_awareness', 'General Awareness'], ['english_language', 'English Language']] },
      { id: 'gd', name: 'GD', label: 'SSC GD', subjects: [['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['elementary_mathematics', 'Elementary Mathematics'], ['general_knowledge_and_general_awareness', 'General Knowledge and General Awareness'], ['english_hindi', 'English / Hindi']] }
    ],
    RRB: [
      { id: 'ntpc', name: 'NTPC', label: 'RRB NTPC', subjects: [['mathematics', 'Mathematics'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['general_awareness', 'General Awareness'], ['general_science', 'General Science']] },
      { id: 'group-d', name: 'Group D', label: 'RRB Group D', subjects: [['mathematics', 'Mathematics'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['general_science', 'General Science'], ['general_awareness', 'General Awareness']] },
      { id: 'alp', name: 'ALP', label: 'RRB ALP', subjects: [['mathematics', 'Mathematics'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['general_science', 'General Science'], ['general_awareness', 'General Awareness']] },
      { id: 'technician', name: 'Technician', label: 'RRB Technician', subjects: [['mathematics', 'Mathematics'], ['general_intelligence_and_reasoning', 'General Intelligence and Reasoning'], ['general_science', 'General Science'], ['general_awareness', 'General Awareness']] }
    ]
  };
  const app = document.querySelector('.practice-app[data-exam-category]');
  if (!app) return;

  const category = app.dataset.examCategory.toUpperCase();
  const $ = id => document.getElementById(id);
  const examSelect = $('practice-exam'), subjectSelect = $('practice-subject'), unitSelect = $('practice-unit');
  const modeSelect = $('practice-mode'), status = $('practice-status'), setup = $('practice-setup');
  const subjectWrap = $('practice-subject-wrap'), pyqTypeWrap = $('practice-pyq-type-wrap'), pyqType = $('practice-pyq-type');
  const pyqDateWrap = $('practice-pyq-date-wrap'), pyqDate = $('practice-pyq-date'), pyqShiftWrap = $('practice-pyq-shift-wrap'), pyqShift = $('practice-pyq-shift');
  const secondsControl = $('practice-seconds-control'), fixedDuration = $('practice-fixed-duration');
  const quiz = $('practice-quiz'), result = $('practice-result'), history = $('practice-history');
  const indexCache = new Map();
  let units = [], questions = [], answers = [], current = 0, mode = 'practice', startedAt = 0, timerId = null, remaining = 0, loadToken = 0, submitted = false;

  function setStatus(message, kind) { status.textContent = message; status.dataset.kind = kind || 'info'; status.hidden = !message; }
  function addOption(select, value, label) { const el = document.createElement('option'); el.value = value; el.textContent = label; select.appendChild(el); }
  function exam() { return (EXAMS[category] || []).find(item => item.id === examSelect.value); }
  function isSscPyqMode() { return category === 'SSC' && pyqType && pyqType.value === 'pyq'; }
  function isFixedCglPyqExam() { return isSscPyqMode() && examSelect.value === 'cgl'; }
  function updateDurationControls() { const fixed = isFixedCglPyqExam(); if (secondsControl) secondsControl.hidden = fixed; if (fixedDuration) fixedDuration.hidden = !fixed; }
  function subjectLabel() { if (isSscPyqMode()) return `${pyqDate.value} · ${pyqShift.value}`; const item = exam().subjects.find(value => value[0] === subjectSelect.value); return item ? item[1] : subjectSelect.value; }
  // The actual index uses kebab slugs, while question records use underscore subject IDs.
  function slug(value) { return String(value).trim().toLowerCase().replace(/[_\s]+/g, '-').replace(/[^a-z0-9-]+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''); }
  function indexUrl() {
    if (isSscPyqMode()) return new URL(`/data/SSC/ssc-${slug(exam().name)}-${pyqDate.value}-${slug(pyqShift.value)}-index.json`, location.origin);
    return new URL(`/data/${category}/${category.toLowerCase()}-${slug(exam().name)}-${slug(subjectSelect.value)}-index.json`, location.origin);
  }
  async function getJson(url) {
    const response = await fetch(url.href + (url.search ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not load ${url.pathname} (HTTP ${response.status}).`);
    return response.json();
  }
  function matchesSelection(q) {
    if (!q || String(q.examCategory || '').trim().toUpperCase() !== category || String(q.examName || '').trim().toUpperCase() !== exam().name.toUpperCase()) return false;
    if (isSscPyqMode()) return String(q.questionType || '').toUpperCase() === 'PYQ' && q.isPYQ === true && String(q.examDate || '') === pyqDate.value && String(q.examShift || '') === pyqShift.value;
    return String(q.subject || '').trim() === subjectSelect.value;
  }
  function validQuestion(q) { return matchesSelection(q) && typeof q.questionText === 'string' && q.questionText.trim() && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.correctAnswerIndex) && q.correctAnswerIndex >= 0 && q.correctAnswerIndex < q.options.length && q.active !== false; }
  function escapeText(text) { return String(text == null ? '' : text); }

  async function loadIndex() {
    const token = ++loadToken;
    const url = indexUrl();
    stopTimer(); questions = []; answers = []; quiz.hidden = true; result.hidden = true; history.hidden = true;
    unitSelect.replaceChildren(); unitSelect.disabled = true; addOption(unitSelect, '', 'Loading question sets…');
    setStatus(`Loading ${isSscPyqMode() ? 'SSC PYQ' : subjectLabel()} index…`);
    try {
      let idx = indexCache.get(url.href);
      if (!idx) { idx = await getJson(url); if (!idx || !Array.isArray(idx.units)) throw new Error('The index has no valid units list.'); indexCache.set(url.href, idx); }
      if (token !== loadToken) return;
      units = idx.units.filter(unit => unit && typeof unit.file === 'string' && unit.file.trim());
      unitSelect.replaceChildren();
      if (!units.length) { unitSelect.disabled = true; addOption(unitSelect, '', 'No question sets'); setStatus('This index does not list any question sets yet.', 'error'); return; }
      units.forEach((unit, i) => addOption(unitSelect, String(i), `${unit.class || unit.file} (${Number.isFinite(unit.count) ? unit.count : '?'} questions)`));
      unitSelect.disabled = false; unitSelect.value = '0';
      await loadUnit(0, token, url);
    } catch (error) {
      if (token !== loadToken) return;
      unitSelect.replaceChildren(); unitSelect.disabled = true; addOption(unitSelect, '', 'Question set unavailable');
      setStatus(`${error.message} No index exists for this exam/subject yet.`, 'error');
    }
  }
  async function loadUnit(which, token, baseUrl) {
    const unit = units[which]; if (!unit) return;
    if (unit.file.startsWith('/') || unit.file.split(/[\\/]/).includes('..')) { setStatus('Invalid unit file path in index.', 'error'); return; }
    const url = new URL(unit.file, baseUrl);
    const folder = baseUrl.pathname.slice(0, baseUrl.pathname.lastIndexOf('/') + 1);
    if (url.origin !== location.origin || !url.pathname.startsWith(folder)) { setStatus('Unit path must remain in this exam data folder.', 'error'); return; }
    setStatus(`Loading ${unit.file}…`);
    try {
      const raw = await getJson(url);
      if (token !== loadToken) return;
      const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.questions) ? raw.questions : []);
      const selectionMatches = list.filter(matchesSelection).length;
      questions = list.filter(validQuestion);
      if (!questions.length) { quiz.hidden = true; setStatus(selectionMatches ? 'The unit loaded but contains no active, valid questions.' : 'The unit contains no questions matching the selected exam and subject.', 'error'); return; }
      $('practice-unit-label').textContent = `${exam().label} · ${isSscPyqMode() ? 'PYQ' : subjectLabel()} · ${unit.class || unit.file}`;
      setup.hidden = false; setStatus(`${questions.length} valid question${questions.length === 1 ? '' : 's'} loaded.`);
    } catch (error) {
      if (token !== loadToken) return;
      quiz.hidden = true; setStatus(`${error.message} The index loaded, but its unit JSON could not be fetched.`, 'error');
    }
  }
  function selectedUnit() { return units[Number(unitSelect.value)] || units[0]; }
  function shuffled(list) { const copy = list.slice(); for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }

  function start() {
    if (!questions.length) return;
    mode = modeSelect.value === 'exam' ? 'exam' : 'practice';
    // Validate the configured per-question value before changing quiz state or hiding setup.
    let examDuration = 0;
    if (mode === 'exam' && isFixedCglPyqExam()) {
      examDuration = 60 * 60;
    } else if (mode === 'exam') {
      const input = $('practice-seconds-per-question');
      const rawValue = input.value.trim();
      const secondsEach = Number(rawValue);
      const min = Number(input.min) || 1;
      const max = Number(input.max) || Number.MAX_SAFE_INTEGER;
      if (!/^\d+$/.test(rawValue) || !Number.isSafeInteger(secondsEach) || secondsEach < min || secondsEach > max) {
        setStatus(`Enter a whole number from ${min} to ${max} seconds per question.`, 'error');
        input.focus();
        return;
      }
      examDuration = Math.round(questions.length * secondsEach);
    }

    stopTimer();
    questions = mode === 'practice' ? shuffled(questions) : questions.slice();
    answers = questions.map(() => null); current = 0; startedAt = Date.now(); submitted = false;
    result.hidden = true; quiz.hidden = false; setup.hidden = true;
    $('practice-submit').hidden = mode !== 'exam'; $('practice-next').textContent = mode === 'exam' ? 'Next' : 'Check answer';
    $('practice-previous').hidden = mode !== 'exam'; $('practice-bookmark').hidden = mode === 'exam';
    $('practice-timer-wrap').hidden = mode !== 'exam';
    if (mode === 'exam') startTimer(examDuration);
    renderQuestion();
  }
  function startTimer(seconds) {
    stopTimer();
    const deadline = Date.now() + seconds * 1000;
    const tick = () => {
      if (submitted) { stopTimer(); return; }
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      updateTimer();
      if (remaining <= 0) { stopTimer(); submit(true); }
    };
    tick();
    timerId = setInterval(tick, 250);
  }
  function stopTimer() { if (timerId !== null) { clearInterval(timerId); timerId = null; } }
  function updateTimer() { const m = Math.floor(Math.max(remaining, 0) / 60), s = Math.max(remaining, 0) % 60; $('practice-timer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
  function renderQuestion() {
    const q = questions[current]; if (!q) return;
    $('practice-question').textContent = q.questionText;
    $('practice-progress').textContent = `Question ${current + 1} of ${questions.length}`;
    $('practice-options').replaceChildren(); $('practice-explanation').hidden = true; $('practice-explanation').textContent = q.explanation || '';
    q.options.forEach((answer, i) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'practice-option'; button.textContent = escapeText(answer);
      if (answers[current] !== null) {
        if (mode === 'exam') { if (i === answers[current]) button.classList.add('is-selected'); }
        else { button.disabled = true; if (i === q.correctAnswerIndex) button.classList.add('is-correct'); else if (i === answers[current]) button.classList.add('is-wrong'); }
      }
      button.addEventListener('click', () => answerQuestion(i)); $('practice-options').appendChild(button);
    });
    $('practice-previous').disabled = current === 0;
    $('practice-next').disabled = mode === 'practice' && answers[current] === null;
    $('practice-next').textContent = mode === 'practice' ? (answers[current] === null ? 'Check answer' : (current === questions.length - 1 ? 'Finish practice' : 'Next question')) : (current === questions.length - 1 ? 'Finish exam' : 'Next');
    if (mode === 'practice' && answers[current] !== null) showAnswer();
    updateBookmarkState(q);
  }
  function answerQuestion(index) {
    if (submitted || (mode === 'practice' && answers[current] !== null)) return;
    answers[current] = index;
    if (mode === 'practice') { showAnswer(); $('practice-next').disabled = false; }
    else $('practice-options').querySelectorAll('button').forEach((button, i) => button.classList.toggle('is-selected', i === index));
  }
  function showAnswer() {
    const q = questions[current], selected = answers[current];
    $('practice-options').querySelectorAll('button').forEach((button, i) => { button.disabled = true; if (i === q.correctAnswerIndex) button.classList.add('is-correct'); else if (i === selected) button.classList.add('is-wrong'); });
    $('practice-explanation').hidden = !q.explanation;
  }
  function counts() { let correct = 0, wrong = 0, unanswered = 0; answers.forEach((answer, i) => { if (answer === null) unanswered++; else if (answer === questions[i].correctAnswerIndex) correct++; else wrong++; }); return { correct, wrong, unanswered }; }
  async function submit(timeout) {
    if (submitted) return;
    submitted = true;
    stopTimer();
    const totals = counts(); const total = questions.length; const pct = total ? Math.round(totals.correct / total * 100) : 0;
    quiz.hidden = true; setup.hidden = true; result.hidden = false;
    $('practice-score').textContent = `${totals.correct} / ${total} · ${pct}%`;
    $('practice-score-detail').textContent = `${totals.wrong} incorrect · ${totals.unanswered} unanswered${timeout ? ' · Time expired' : ''}`;
    $('practice-review').replaceChildren();
    questions.forEach((q, i) => {
      const box = document.createElement('section'); box.className = 'practice-review-item';
      const heading = document.createElement('h3'); heading.textContent = `${i + 1}. ${q.questionText}`; box.appendChild(heading);
      const answer = document.createElement('p'); answer.textContent = `Your answer: ${answers[i] === null ? 'Not answered' : q.options[answers[i]]} · Correct: ${q.options[q.correctAnswerIndex]}`; box.appendChild(answer);
      if (q.explanation) { const exp = document.createElement('p'); exp.textContent = `Explanation: ${q.explanation}`; box.appendChild(exp); }
      $('practice-review').appendChild(box);
    });
    setStatus('Test complete. Review answers and explanations below.');
    await saveResult(total, totals, pct);
  }
  async function saveResult(total, c, pct) {
    const db = window.VE && VE.db, auth = window.VE && VE.auth, user = auth && auth.currentUser;
    if (!db || !user) { $('practice-save-note').textContent = 'Sign in to save results to your performance history.'; return; }
    try {
      await db.collection('results').add({ userId: user.uid, userEmail: user.email || '', subject: subjectSelect.value, class: `${exam().name} · ${selectedUnit().class || selectedUnit().file}`, examCategory: category, examName: exam().name, totalQuestions: total, correctCount: c.correct, wrongCount: c.wrong, unansweredCount: c.unanswered, scorePercent: pct, wasQuit: false, startedAt: window.firebase && firebase.firestore ? firebase.firestore.Timestamp.fromMillis(startedAt) : null, submittedAt: window.firebase && firebase.firestore ? firebase.firestore.FieldValue.serverTimestamp() : new Date(), durationMs: Date.now() - startedAt });
      $('practice-save-note').textContent = 'Result saved to your performance history.';
    } catch (error) { $('practice-save-note').textContent = `Result could not be saved: ${error.message}`; }
  }

  const guestBookmarkKey = 've_exam_guest_bookmarks';
  function questionId(q) { if (q.id) return String(q.id); let hash = 2166136261; for (const char of `${category}|${exam().name}|${subjectSelect.value}|${q.questionText}`) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); } return `${category}_${exam().name}_${subjectSelect.value}_${(hash >>> 0).toString(16)}`; }
  function guestBookmarks() { try { return JSON.parse(localStorage.getItem(guestBookmarkKey) || '[]'); } catch (_) { return []; } }
  async function isBookmarked(q) { const db = window.VE && VE.db, auth = window.VE && VE.auth, user = auth && auth.currentUser; if (!user || !db) return guestBookmarks().some(b => b.questionId === questionId(q)); try { return (await db.collection('bookmarks').doc(`${user.uid}_${questionId(q)}`).get()).exists; } catch (_) { return false; } }
  async function updateBookmarkState(q) { const button = $('practice-bookmark'); const saved = await isBookmarked(q); if (questions[current] !== q) return; button.textContent = saved ? '★ Bookmarked' : '☆ Bookmark'; button.setAttribute('aria-pressed', String(saved)); }
  $('practice-bookmark').addEventListener('click', async () => {
    const q = questions[current]; if (!q) return; const id = questionId(q); const db = window.VE && VE.db, auth = window.VE && VE.auth, user = auth && auth.currentUser;
    const record = { questionId: id, subject: subjectSelect.value, class: `${exam().name} · ${selectedUnit().class || selectedUnit().file}`, examCategory: category, examName: exam().name, questionText: q.questionText, options: q.options, correctAnswerIndex: q.correctAnswerIndex, explanation: q.explanation || '' };
    try {
      if (!user || !db) { const list = guestBookmarks(); const at = list.findIndex(item => item.questionId === id); if (at >= 0) list.splice(at, 1); else list.push(record); localStorage.setItem(guestBookmarkKey, JSON.stringify(list)); }
      else { const ref = db.collection('bookmarks').doc(`${user.uid}_${id}`); const existing = await ref.get(); if (existing.exists) await ref.delete(); else await ref.set({ ...record, userId: user.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp() }); }
      updateBookmarkState(q);
    } catch (error) { setStatus(`Bookmark could not be saved: ${error.message}`, 'error'); }
  });
  async function showHistory() {
    const db = window.VE && VE.db, auth = window.VE && VE.auth, user = auth && auth.currentUser;
    if (!db || !user) { setStatus('Sign in to view saved performance history.', 'error'); return; }
    history.hidden = false; $('practice-history-list').textContent = 'Loading history…';
    try { const snap = await db.collection('results').where('userId', '==', user.uid).limit(25).get(); const rows = []; snap.forEach(doc => rows.push(doc.data())); rows.sort((a,b) => (b.submittedAt && b.submittedAt.toMillis ? b.submittedAt.toMillis() : 0) - (a.submittedAt && a.submittedAt.toMillis ? a.submittedAt.toMillis() : 0)); $('practice-history-list').replaceChildren(); if (!rows.length) $('practice-history-list').textContent = 'No saved results yet.'; rows.forEach(row => { const p = document.createElement('p'); p.textContent = `${row.examCategory || category} ${row.examName || ''} · ${row.subject || ''} · ${row.scorePercent || 0}% (${row.correctCount || 0}/${row.totalQuestions || 0})`; $('practice-history-list').appendChild(p); }); }
    catch (error) { $('practice-history-list').textContent = `History could not be loaded: ${error.message}`; }
  }

  function refreshPracticeMode() {
    updateDurationControls();
    const showPyqControls = category === 'SSC';
    if (pyqTypeWrap) pyqTypeWrap.hidden = !showPyqControls;
    const pyq = isSscPyqMode();
    subjectWrap.hidden = pyq;
    pyqDateWrap.hidden = !pyq;
    pyqShiftWrap.hidden = !pyq;
    loadIndex();
  }
  examSelect.addEventListener('change', () => { subjectSelect.replaceChildren(); exam().subjects.forEach(item => addOption(subjectSelect, item[0], item[1])); updateDurationControls(); loadIndex(); });
  subjectSelect.addEventListener('change', loadIndex);
  if (pyqType) pyqType.addEventListener('change', refreshPracticeMode);
  if (pyqDate) pyqDate.addEventListener('change', () => { if (isSscPyqMode()) loadIndex(); });
  if (pyqShift) pyqShift.addEventListener('change', () => { if (isSscPyqMode()) loadIndex(); });
  unitSelect.addEventListener('change', () => loadUnit(Number(unitSelect.value), ++loadToken, indexUrl()));
  $('practice-start').addEventListener('click', start);
  $('practice-next').addEventListener('click', () => { if (submitted) return; if (mode === 'practice') { if (answers[current] === null) return; if (current < questions.length - 1) { current++; renderQuestion(); } else submit(false); } else if (current < questions.length - 1) { current++; renderQuestion(); } else submit(false); });
  $('practice-previous').addEventListener('click', () => { if (!submitted && current > 0) { current--; renderQuestion(); } });
  $('practice-submit').addEventListener('click', () => submit(false));
  $('practice-restart').addEventListener('click', () => { setup.hidden = false; result.hidden = true; submitted = false; setStatus(`${questions.length} question${questions.length === 1 ? '' : 's'} loaded.`); });
  $('practice-history-button').addEventListener('click', showHistory);
  $('practice-history-close').addEventListener('click', () => { history.hidden = true; });

  (EXAMS[category] || []).forEach(item => addOption(examSelect, item.id, item.label));
  examSelect.value = app.dataset.defaultExam;
  exam().subjects.forEach(item => addOption(subjectSelect, item[0], item[1]));
  subjectSelect.value = app.dataset.defaultSubject;
  refreshPracticeMode();
})();
