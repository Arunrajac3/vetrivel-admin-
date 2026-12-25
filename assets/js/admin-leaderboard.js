/* Admin-only manual review and publishing for public mock-test leaderboard. */
(function () {
  'use strict';
  var db = window.vetrivelFirebase && window.vetrivelFirebase.firestore();
  var nameInput = document.getElementById('lb-display-name');
  var testInput = document.getElementById('lb-test-id');
  var scoreInput = document.getElementById('lb-score');
  var addButton = document.getElementById('lb-add-btn');
  var refreshButton = document.getElementById('lb-refresh-btn');
  var status = document.getElementById('lb-admin-status');
  var tbody = document.getElementById('lb-admin-list');
  var collectionName = 'publicLeaderboard';
  if (!db || !nameInput || !addButton || !tbody) return;

  function setStatus(message, isError) {
    status.textContent = message;
    status.style.color = isError ? 'var(--red)' : 'var(--green)';
  }
  function cell(row, value) {
    var td = document.createElement('td');
    td.textContent = value;
    row.appendChild(td);
    return td;
  }
  function getRows() {
    return db.collection(collectionName).get().then(function (snapshot) {
      var rows = [];
      snapshot.forEach(function (doc) {
        var data = doc.data() || {};
        rows.push({ id: doc.id, data: data });
      });
      rows.sort(function (a, b) {
        var scoreDiff = (Number(b.data.score) || 0) - (Number(a.data.score) || 0);
        if (scoreDiff) return scoreDiff;
        var aTime = a.data.createdAt && a.data.createdAt.toMillis ? a.data.createdAt.toMillis() : 0;
        var bTime = b.data.createdAt && b.data.createdAt.toMillis ? b.data.createdAt.toMillis() : 0;
        return aTime - bTime;
      });
      return rows;
    });
  }
  function renderRows(rows) {
    tbody.textContent = '';
    if (!rows.length) {
      var empty = document.createElement('tr');
      var td = cell(empty, 'No published entries yet.');
      td.colSpan = 5;
      tbody.appendChild(empty);
      return;
    }
    rows.forEach(function (entry, index) {
      var row = document.createElement('tr');
      cell(row, '#' + (index + 1));
      cell(row, entry.data.displayName || '');
      cell(row, 'Mock Test ' + (entry.data.testId || ''));
      cell(row, String(entry.data.score) + ' / 200');
      var actionCell = document.createElement('td');
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn danger';
      remove.textContent = 'Remove';
      remove.addEventListener('click', function () {
        if (!window.confirm('இந்த leaderboard entry-ஐ நீக்கவா?')) return;
        db.collection(collectionName).doc(entry.id).delete()
          .then(function () { setStatus('Entry removed.', false); return loadRows(); })
          .catch(function (error) { setStatus('Remove failed: ' + error.message, true); });
      });
      actionCell.appendChild(remove);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });
  }
  function loadRows() {
    tbody.textContent = '';
    var loading = document.createElement('tr');
    var loadingCell = cell(loading, 'Loading...');
    loadingCell.colSpan = 5;
    tbody.appendChild(loading);
    return getRows().then(renderRows).catch(function (error) {
      tbody.textContent = '';
      var failed = document.createElement('tr');
      var failedCell = cell(failed, 'Could not load entries: ' + error.message);
      failedCell.colSpan = 5;
      tbody.appendChild(failed);
    });
  }

  addButton.addEventListener('click', function () {
    var displayName = nameInput.value.trim().replace(/\s+/g, ' ');
    var testId = testInput.value;
    var score = Number(scoreInput.value);
    if (displayName.length < 2 || displayName.length > 40) {
      setStatus('பெயர் 2 முதல் 40 characters வரை இருக்க வேண்டும்.', true); return;
    }
    if (!/^\d{2}$/.test(testId) || scoreInput.value === '' || !Number.isInteger(score) || score < 140 || score > 200) {
      setStatus('Test மற்றும் 140–200 வரையிலான முழு மதிப்பெண்ணைச் சரிபார்க்கவும்.', true); return;
    }
    if (!window.confirm('இந்த மாணவரின் score-ஐ ஆதாரத்துடன் சரிபார்த்துவிட்டீர்களா?\n\n' + displayName + ' · Test ' + testId + ' · ' + score + '/200\n\nAdmin-reviewed score ஆக publish செய்யவா?')) return;

    addButton.disabled = true;
    setStatus('Saving verified score...', false);
    getRows().then(function (rows) {
      var normalized = displayName.toLocaleLowerCase().normalize('NFKC');
      var duplicate = rows.find(function (entry) {
        return String(entry.data.displayName || '').toLocaleLowerCase().normalize('NFKC') === normalized
          && String(entry.data.testId || '') === testId;
      });
      if (duplicate) throw new Error('இந்தப் பெயருக்கு இந்த test-ல் ஏற்கனவே entry உள்ளது. முதலில் பழைய entry-ஐ Remove செய்து மீண்டும் சேர்க்கவும்.');
      return db.collection(collectionName).add({
        displayName: displayName,
        testId: testId,
        score: score,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }).then(function () {
      setStatus('Verified score published successfully. Public leaderboard refresh ஆகும்.', false);
      nameInput.value = '';
      scoreInput.value = '';
      return loadRows();
    }).catch(function (error) {
      setStatus(error.message || 'Unable to publish score.', true);
    }).finally(function () {
      addButton.disabled = false;
    });
  });
  if (refreshButton) refreshButton.addEventListener('click', loadRows);
  var tab = document.querySelector('[data-tab="leaderboard"]');
  if (tab) tab.addEventListener('click', loadRows);

  
  // Admin-only submitted mock-test attempts review
  var attemptsBody = document.getElementById('mock-attempts-list');
  var attemptsStatus = document.getElementById('mock-attempts-status');
  var attemptsRefresh = document.getElementById('mock-attempts-refresh-btn');
  var attemptsFilter = document.getElementById('mock-attempts-test-filter');

  function setAttemptsStatus(message, isError) {
    if (!attemptsStatus) return;
    attemptsStatus.textContent = message;
    attemptsStatus.style.color = isError ? 'var(--red)' : 'var(--muted)';
  }
  function formatAttemptDate(timestamp) {
    try {
      return timestamp && timestamp.toDate
        ? timestamp.toDate().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
        : '—';
    } catch (e) { return '—'; }
  }
  function attemptCell(row, value) {
    var td = document.createElement('td');
    td.textContent = value == null ? '—' : String(value);
    row.appendChild(td);
    return td;
  }
  function loadMockAttempts() {
    if (!attemptsBody) return Promise.resolve();
    attemptsBody.textContent = '';
    var loading = document.createElement('tr');
    var loadingCell = attemptCell(loading, 'Loading submissions...');
    loadingCell.colSpan = 6;
    attemptsBody.appendChild(loading);
    if (attemptsRefresh) attemptsRefresh.disabled = true;

    return db.collection('mockTestAttempts')
      .orderBy('submittedAt', 'desc')
      .limit(200)
      .get()
      .then(function (snapshot) {
        var attempts = [];
        var userIds = [];
        var seen = {};
        snapshot.forEach(function (doc) {
          var data = doc.data() || {};
          attempts.push({ id: doc.id, data: data });
          if (data.userId && !seen[data.userId]) {
            seen[data.userId] = true;
            userIds.push(data.userId);
          }
        });
        return Promise.all(userIds.map(function (uid) {
          return db.collection('users').doc(uid).get().then(function (profileDoc) {
            return { uid: uid, data: profileDoc.exists ? (profileDoc.data() || {}) : {} };
          }).catch(function () {
            return { uid: uid, data: {} };
          });
        })).then(function (profiles) {
          var profileMap = {};
          profiles.forEach(function (profile) { profileMap[profile.uid] = profile.data; });
          var selectedTest = attemptsFilter ? attemptsFilter.value : '';
          var visible = attempts.filter(function (entry) {
            return !selectedTest || String(entry.data.testId || '') === selectedTest;
          });
          attemptsBody.textContent = '';
          if (!visible.length) {
            var empty = document.createElement('tr');
            var emptyCell = attemptCell(empty, selectedTest
              ? 'இந்த Mock Test-க்கு submissions இல்லை.'
              : 'இதுவரை Mock Test submissions இல்லை.');
            emptyCell.colSpan = 6;
            attemptsBody.appendChild(empty);
          } else {
            visible.forEach(function (entry) {
              var data = entry.data;
              var profile = profileMap[data.userId] || {};
              var displayName = profile.name || profile.displayName ||
                (profile.email ? profile.email.split('@')[0] : 'Student ' + String(data.userId || '').slice(-6));
              var row = document.createElement('tr');
              attemptCell(row, displayName);
              attemptCell(row, profile.email || '—');
              attemptCell(row, 'Mock Test ' + String(data.testId || '—'));
              attemptCell(row, String(data.score == null ? '—' : data.score) + ' / ' + (data.totalQuestions || 200));
              attemptCell(row, formatAttemptDate(data.submittedAt));
              var actionCell = document.createElement('td');
              var selectButton = document.createElement('button');
              selectButton.type = 'button';
              selectButton.className = 'btn secondary';
              selectButton.textContent = 'Review / Publish';
              selectButton.addEventListener('click', function () {
                if (nameInput) nameInput.value = displayName;
                if (testInput) testInput.value = String(data.testId || '01').padStart(2, '0');
                if (scoreInput) scoreInput.value = data.score == null ? '' : data.score;
                setStatus('Submission selected. ஆதாரத்துடன் score சரிபார்த்து publish செய்யவும்.', false);
                var publishCard = nameInput && nameInput.closest('.card');
                if (publishCard) publishCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (nameInput) nameInput.focus({ preventScroll: true });
              });
              actionCell.appendChild(selectButton);
              row.appendChild(actionCell);
              attemptsBody.appendChild(row);
            });
          }
          setAttemptsStatus('மொத்தம் ' + attempts.length + ' submissions-ல் ' + visible.length +
            ' காட்டப்படுகிறது. சமீபத்திய 200 submissions வரை.', false);
        });
      })
      .catch(function (error) {
        attemptsBody.textContent = '';
        var failed = document.createElement('tr');
        var failedCell = attemptCell(failed, 'Could not load submissions: ' + error.message);
        failedCell.colSpan = 6;
        attemptsBody.appendChild(failed);
        setAttemptsStatus('Firestore permission / query error. Rules மற்றும் index-ஐச் சரிபார்க்கவும்.', true);
      })
      .finally(function () {
        if (attemptsRefresh) attemptsRefresh.disabled = false;
      });
  }

  if (attemptsRefresh) attemptsRefresh.addEventListener('click', loadMockAttempts);
  if (attemptsFilter) attemptsFilter.addEventListener('change', loadMockAttempts);
  if (tab) tab.addEventListener('click', loadMockAttempts);

})();
