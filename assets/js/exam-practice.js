/* Shared static-JSON practice loader for SSC and RRB.
 * Index convention: /data/{CATEGORY}/{category}-{exam}-{subject}-index.json
 * Each index unit.file is resolved beside its index, so exam folders stay self-contained.
 */
(function () {
  'use strict';

  const EXAMS = {
    SSC: [
      { id: 'cgl', label: 'SSC CGL', subjects: [
        ['quantitative-aptitude', 'Quantitative Aptitude'],
        ['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'],
        ['english-language', 'English Language'],
        ['general-awareness', 'General Awareness']
      ] },
      { id: 'chsl', label: 'SSC CHSL', subjects: [['quantitative-aptitude', 'Quantitative Aptitude'], ['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'], ['english-language', 'English Language'], ['general-awareness', 'General Awareness']] },
      { id: 'mts', label: 'SSC MTS', subjects: [['numerical-and-mathematical-ability', 'Numerical and Mathematical Ability'], ['reasoning-ability-and-problem-solving', 'Reasoning Ability and Problem Solving'], ['general-awareness', 'General Awareness'], ['english-language', 'English Language']] },
      { id: 'gd', label: 'SSC GD', subjects: [['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'], ['elementary-mathematics', 'Elementary Mathematics'], ['general-knowledge-and-general-awareness', 'General Knowledge and General Awareness'], ['english-hindi', 'English / Hindi']] }
    ],
    RRB: [
      { id: 'ntpc', label: 'RRB NTPC', subjects: [['mathematics', 'Mathematics'], ['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'], ['general-awareness', 'General Awareness'], ['general-science', 'General Science']] },
      { id: 'group-d', label: 'RRB Group D', subjects: [['mathematics', 'Mathematics'], ['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'], ['general-science', 'General Science'], ['general-awareness', 'General Awareness']] },
      { id: 'alp', label: 'RRB ALP', subjects: [['mathematics', 'Mathematics'], ['general-intelligence-and-reasoning', 'General Intelligence and Reasoning'], ['general-science', 'General Science'], ['general-awareness', 'General Awareness']] }
    ]
  };

  const app = document.querySelector('.practice-app[data-exam-category]');
  if (!app) return;
  const category = app.dataset.examCategory.toUpperCase();
  const examSelect = document.getElementById('practice-exam');
  const subjectSelect = document.getElementById('practice-subject');
  const unitSelect = document.getElementById('practice-unit');
  const status = document.getElementById('practice-status');
  const quiz = document.getElementById('practice-quiz');
  const meta = document.getElementById('practice-meta');
  const questionText = document.getElementById('practice-question');
  const optionsEl = document.getElementById('practice-options');
  const explanation = document.getElementById('practice-explanation');
  const progress = document.getElementById('practice-progress');
  const nextButton = document.getElementById('practice-next');
  const indexes = new Map();
  let questions = [];
  let questionIndex = 0;
  let answered = false;
  let loadToken = 0;

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind || 'info';
    status.hidden = !message;
  }
  function option(select, value, label) {
    const node = document.createElement('option');
    node.value = value;
    node.textContent = label;
    select.appendChild(node);
  }
  function currentExam() {
    return EXAMS[category].find(exam => exam.id === examSelect.value);
  }
  function subjectLabel(exam, id) {
    const item = exam.subjects.find(subject => subject[0] === id);
    return item ? item[1] : id;
  }
  function indexUrl(exam, subject) {
    const path = `/data/${category}/${category.toLowerCase()}-${exam.id}-${subject}-index.json`;
    // Existing SSC CGL index uses exactly this convention and case-sensitive directory.
    return new URL(path, window.location.origin);
  }
  async function getJson(url) {
    const response = await fetch(url.href + (url.search ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not load ${url.pathname} (HTTP ${response.status}).`);
    return response.json();
  }
  function validQuestion(item) {
    return item && typeof item.questionText === 'string' && item.questionText.trim()
      && Array.isArray(item.options) && item.options.length > 0
      && Number.isInteger(item.correctAnswerIndex)
      && item.correctAnswerIndex >= 0 && item.correctAnswerIndex < item.options.length
      && item.active !== false;
  }

  async function loadIndex() {
    const token = ++loadToken;
    const exam = currentExam();
    const subject = subjectSelect.value;
    const url = indexUrl(exam, subject);
    questions = [];
    quiz.hidden = true;
    unitSelect.replaceChildren();
    unitSelect.disabled = true;
    option(unitSelect, '', 'Loading question sets…');
    setStatus('Loading ' + subjectLabel(exam, subject) + ' index…');
    try {
      let index = indexes.get(url.href);
      if (!index) {
        index = await getJson(url);
        if (!index || !Array.isArray(index.units)) throw new Error('The index has no valid units list.');
        indexes.set(url.href, index);
      }
      if (token !== loadToken) return;
      const units = index.units.filter(unit => unit && typeof unit.file === 'string' && unit.file.trim());
      unitSelect.replaceChildren();
      if (!units.length) {
        unitSelect.disabled = true;
        option(unitSelect, '', 'No question sets');
        setStatus('No question sets are listed in this index yet.');
        return;
      }
      units.forEach((unit, i) => option(unitSelect, String(i), `${unit.class || unit.file} (${Number.isFinite(unit.count) ? unit.count : '?'} questions)`));
      unitSelect.disabled = false;
      setStatus(`${index.totalQuestions ?? units.reduce((sum, unit) => sum + (Number(unit.count) || 0), 0)} questions listed across ${units.length} set(s). Loading the first set…`);
      await loadUnit(units, 0, token, url);
    } catch (error) {
      if (token !== loadToken) return;
      unitSelect.replaceChildren();
      unitSelect.disabled = true;
      option(unitSelect, '', 'Question set unavailable');
      setStatus(error.message + ' This exam/subject is ready for its index and unit files when they are added.', 'error');
    }
  }

  async function loadUnit(units, requestedIndex, token, sourceUrl) {
    const unit = units[requestedIndex];
    if (!unit) return;
    const file = unit.file;
    if (file.startsWith('/') || file.split(/[\\/]/).includes('..')) {
      setStatus('The index contains an invalid unit file path.', 'error');
      return;
    }
    const unitUrl = new URL(file, sourceUrl);
    if (unitUrl.origin !== window.location.origin || !unitUrl.pathname.startsWith(sourceUrl.pathname.slice(0, sourceUrl.pathname.lastIndexOf('/') + 1))) {
      setStatus('The index unit must be a file in its own exam data directory.', 'error');
      return;
    }
    try {
      const raw = await getJson(unitUrl);
      if (token !== loadToken) return;
      const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.questions) ? raw.questions : []);
      questions = list.filter(validQuestion);
      if (!questions.length) {
        quiz.hidden = true;
        setStatus('This question set has no active, valid questions.', 'error');
        return;
      }
      questionIndex = 0;
      const exam = currentExam();
      meta.textContent = `${exam.label} · ${subjectLabel(exam, subjectSelect.value)} · ${unit.class || unit.file}`;
      setStatus(`${questions.length} question${questions.length === 1 ? '' : 's'} loaded.`);
      renderQuestion();
    } catch (error) {
      if (token !== loadToken) return;
      quiz.hidden = true;
      setStatus(error.message, 'error');
    }
  }

  function renderQuestion() {
    const item = questions[questionIndex];
    if (!item) return;
    answered = false;
    questionText.textContent = item.questionText;
    optionsEl.replaceChildren();
    explanation.textContent = item.explanation || '';
    explanation.hidden = true;
    item.options.forEach((answer, answerIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'practice-option';
      button.textContent = String(answer);
      button.addEventListener('click', () => chooseAnswer(answerIndex));
      optionsEl.appendChild(button);
    });
    progress.textContent = `Question ${questionIndex + 1} of ${questions.length}`;
    nextButton.textContent = questionIndex + 1 === questions.length ? 'Finish set' : 'Next question';
    nextButton.disabled = true;
    quiz.hidden = false;
  }

  function chooseAnswer(selectedIndex) {
    if (answered) return;
    answered = true;
    const item = questions[questionIndex];
    Array.from(optionsEl.children).forEach((button, index) => {
      button.disabled = true;
      if (index === item.correctAnswerIndex) button.classList.add('is-correct');
      else if (index === selectedIndex) button.classList.add('is-wrong');
    });
    if (item.explanation) explanation.hidden = false;
    nextButton.disabled = false;
  }

  examSelect.addEventListener('change', () => {
    const exam = currentExam();
    subjectSelect.replaceChildren();
    exam.subjects.forEach(subject => option(subjectSelect, subject[0], subject[1]));
    loadIndex();
  });
  subjectSelect.addEventListener('change', loadIndex);
  unitSelect.addEventListener('change', async () => {
    const exam = currentExam();
    const url = indexUrl(exam, subjectSelect.value);
    try {
      let index = indexes.get(url.href);
      if (!index) { index = await getJson(url); indexes.set(url.href, index); }
      await loadUnit(index.units || [], Number(unitSelect.value), ++loadToken, url);
    } catch (error) { setStatus(error.message, 'error'); }
  });
  nextButton.addEventListener('click', () => {
    if (!answered) return;
    if (questionIndex + 1 < questions.length) {
      questionIndex += 1;
      renderQuestion();
    } else {
      quiz.hidden = true;
      setStatus(`Set complete — ${questions.length} question${questions.length === 1 ? '' : 's'} reviewed. Choose another set or switch subjects to continue.`);
    }
  });

  const exams = EXAMS[category] || [];
  exams.forEach(exam => option(examSelect, exam.id, exam.label));
  examSelect.value = app.dataset.defaultExam;
  const initialExam = currentExam();
  initialExam.subjects.forEach(subject => option(subjectSelect, subject[0], subject[1]));
  subjectSelect.value = app.dataset.defaultSubject;
  loadIndex();
})();
