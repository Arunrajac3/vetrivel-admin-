/* Public, read-only display of admin-reviewed mock-test scores. */
(function () {
  'use strict';
  var list = document.getElementById('ve-leaderboard-list');
  var status = document.getElementById('ve-leaderboard-status');
  if (!list || !status) return;

  function safeText(tag, className, value) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = value;
    return el;
  }

  function timestampValue(value) {
    if (value && typeof value.toMillis === 'function') return value.toMillis();
    if (value instanceof Date) return value.getTime();
    return 0;
  }

  function render(snapshot) {
    var rows = [];
    snapshot.forEach(function (doc) {
      var data = doc.data() || {};
      if (typeof data.displayName !== 'string' || !Number.isInteger(data.score)) return;
      rows.push(data);
    });
    rows.sort(function (a, b) {
      return (b.score - a.score) || (timestampValue(a.createdAt) - timestampValue(b.createdAt));
    });
    list.textContent = '';
    if (!rows.length) {
      status.textContent = 'இன்னும் verified scores வெளியிடப்படவில்லை. உங்கள் mock test-ஐ எழுதுங்கள்!';
      return;
    }
    status.textContent = 'Top ' + Math.min(rows.length, 10) + ' verified performers';
    rows.slice(0, 10).forEach(function (item, index) {
      var row = document.createElement('div');
      row.className = 've-leaderboard-row';
      row.appendChild(safeText('div', 've-leaderboard-rank', '#' + (index + 1)));
      var details = document.createElement('div');
      details.appendChild(safeText('div', 've-leaderboard-name', item.displayName));
      details.appendChild(safeText('div', 've-leaderboard-test', 'Mock Test ' + item.testId));
      row.appendChild(details);
      row.appendChild(safeText('div', 've-leaderboard-score', item.score + ' / 200'));
      list.appendChild(row);
    });
  }

  function load() {
    if (!window.VE || !window.VE.db) {
      status.textContent = 'Leaderboard இப்போது கிடைக்கவில்லை. சிறிது நேரம் கழித்து முயற்சிக்கவும்.';
      return;
    }
    window.VE.db.collection('publicLeaderboard').where('score', '>=', 140).orderBy('score', 'desc').limit(50).get()
      .then(render)
      .catch(function (error) {
        console.warn('Public leaderboard unavailable:', error);
        status.textContent = 'Leaderboard ஏற்ற முடியவில்லை. பின்னர் மீண்டும் முயற்சிக்கவும்.';
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
