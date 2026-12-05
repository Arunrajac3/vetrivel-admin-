/* Vetrivel Exams — shared layout (Phase 3, step 1)
   Injects header, mobile bottom bar and footer into any page that has:
     <div id="ve-header"></div>  <div id="ve-footer"></div>  (bottom bar is added automatically)
   No Firebase here. Auth state is wired in step 2 via window.VE.setAccount(). */
(function () {
  var NAV = [
    { href: '/', label: 'Home' },
    { href: '/exams/', label: 'Exams' },
    { href: '/practice/', label: 'Practice' },
    { href: '/mock/', label: 'Mock Tests' },
    { href: '/current-affairs/', label: 'Current Affairs' },
    { href: '/about/', label: 'About Us' }
  ];
  var BOTTOM = [
    { href: '/', label: 'Home', icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
    { href: '/exams/', label: 'Exams', icon: 'M4 5h16v4H4zM4 11h16v4H4zM4 17h10v3H4z' },
    { href: '/practice/', label: 'Practice', icon: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5' },
    { href: '/mock/', label: 'Mock', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
    { href: '/auth/login/', label: 'Account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' }
  ];
  var FOOTER_LINKS = {
    'Exams': [['TNPSC', '/exams/tnpsc/'], ['SSC', '/exams/ssc/'], ['RRB', '/exams/rrb/']],
    'Learn': [['Practice', '/practice/'], ['Mock Tests', '/mock/'], ['Current Affairs', '/current-affairs/'], ['About Us', '/about/']]
  };

  function here() {
    var p = window.location.pathname;
    if (p.length > 1 && p.slice(-1) !== '/' && p.indexOf('.') === -1) p += '/';
    return p;
  }
  function isActive(href) {
    var p = here();
    if (href === '/') return p === '/';
    return p.indexOf(href) === 0;
  }
  function attr(el, name, val) { if (val) el.setAttribute(name, val); }
  function link(href, label, cls) {
    var a = document.createElement('a');
    a.href = href; a.textContent = label;
    if (cls) a.className = cls;
    if (isActive(href)) a.setAttribute('aria-current', 'page');
    return a;
  }

  function buildHeader() {
    var host = document.getElementById('ve-header');
    if (!host) return;
    var header = document.createElement('header');
    header.className = 've-header';
    header.innerHTML =
      '<div class="ve-container ve-header__bar">' +
        '<a class="ve-brand" href="/" aria-label="Vetrivel Exams — Home">' +
          '<img src="/assets/img/logo/logo.png" alt="" width="40" height="40">' +
          '<span>Vetrivel Exams<span class="ve-brand__tag"> · வேலுடன் வெற்றியை நோக்கி</span></span>' +
        '</a>' +
        '<nav class="ve-nav" aria-label="Main"><ul></ul></nav>' +
        '<div class="ve-header__actions">' +
          '<a class="ve-btn-login" id="ve-account-link" href="/auth/login/">Login<span class="ve-md"> / Register</span></a>' +
          '<button class="ve-menu-btn" type="button" aria-controls="ve-drawer" aria-expanded="false" aria-label="Menu">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="ve-container"><div class="ve-drawer" id="ve-drawer" data-open="false"><ul></ul></div></div>';
    var navUl = header.querySelector('.ve-nav ul');
    var drawerUl = header.querySelector('#ve-drawer ul');
    NAV.forEach(function (n) {
      navUl.appendChild(document.createElement('li')).appendChild(link(n.href, n.label));
      drawerUl.appendChild(document.createElement('li')).appendChild(link(n.href, n.label));
    });
    host.replaceWith(header);

    var btn = header.querySelector('.ve-menu-btn');
    var drawer = header.querySelector('#ve-drawer');
    function setOpen(open) {
      drawer.setAttribute('data-open', open ? 'true' : 'false');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { var first = drawer.querySelector('a'); if (first) first.focus(); }
    }
    btn.addEventListener('click', function () { setOpen(drawer.getAttribute('data-open') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.getAttribute('data-open') === 'true') { setOpen(false); btn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (drawer.getAttribute('data-open') === 'true' && !header.contains(e.target)) setOpen(false);
    });
  }

  function buildBottomBar() {
    var bar = document.createElement('nav');
    bar.className = 've-bottombar';
    bar.setAttribute('aria-label', 'Mobile');
    var ul = document.createElement('ul');
    BOTTOM.forEach(function (b) {
      var li = document.createElement('li');
      var a = link(b.href, b.label);
      a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + b.icon + '"/></svg><span>' + b.label + '</span>';
      li.appendChild(a); ul.appendChild(li);
    });
    bar.appendChild(ul);
    document.body.appendChild(bar);
  }

  function buildFooter() {
    var host = document.getElementById('ve-footer');
    if (!host) return;
    var footer = document.createElement('footer');
    footer.className = 've-footer';
    footer.innerHTML =
      '<div class="ve-container">' +
        '<div class="ve-footer__grid">' +
          '<div><h2>Vetrivel Exams</h2><p class="ve-footer__tagline">வேலுடன் வெற்றியை நோக்கி</p>' +
            '<p>Your preparation platform for TNPSC, SSC and RRB competitive examinations.</p></div>' +
          '<div><h2>Exams</h2><ul id="ve-f-exams"></ul></div>' +
          '<div><h2>Learn</h2><ul id="ve-f-learn"></ul></div>' +
          '<div><h2>Contact</h2><ul>' +
            '<li><a href="mailto:admin.vetrilveltnpsc@gmail.com">admin.vetrilveltnpsc@gmail.com</a></li>' +
            '<li><a href="tel:+918344092651">+91 83440 92651</a></li>' +
          '</ul></div>' +
        '</div>' +
        '<div class="ve-footer__legal"><span>© 2026 Vetrivel Exams. All rights reserved.</span>' +
          '<span><a href="/privacy/">Privacy Policy</a> · <a href="/terms/">Terms &amp; Conditions</a></span></div>' +
      '</div>';
    function fill(id, items) {
      var ul = footer.querySelector(id);
      items.forEach(function (it) { ul.appendChild(document.createElement('li')).appendChild(link(it[1], it[0])); });
    }
    fill('#ve-f-exams', FOOTER_LINKS.Exams);
    fill('#ve-f-learn', FOOTER_LINKS.Learn);
    host.replaceWith(footer);
  }

  function init() {
    document.body.classList.add('ve-body');
    buildHeader();
    buildFooter();
    buildBottomBar();
  }

  // Public hook for step 2 (auth). Updates the Login link and bottom "Account" target.
  window.VE = window.VE || {};
  window.VE.setAccount = function (label, href) {
    var a = document.getElementById('ve-account-link');
    if (a) { a.textContent = label; a.href = href; }
    var bottom = document.querySelector('.ve-bottombar a[href="/auth/login/"]');
    if (bottom) bottom.setAttribute('href', href);
  };

  // Service worker: registered from the shared layout so every page gets offline fallback.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/service-worker.js').catch(function (e) { console.warn('SW register failed:', e); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
