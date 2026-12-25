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
    if (!/^\d{2}$/.test(testId) || scoreInput.value === '' || !Number.isInteger(score) || score < 0 || score > 200) {
      setStatus('Test மற்றும் 0–200 வரையிலான முழு மதிப்பெண்ணைச் சரிபார்க்கவும்.', true); return;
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
})();
