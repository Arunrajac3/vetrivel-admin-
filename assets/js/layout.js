/* Vetrivel TNPSC — shared layout (Phase 3, step 1)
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
    { href: '/practice/tnpsc/', label: 'Practice', icon: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5' },
    { href: '/mock/', label: 'Mock', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
    { href: '/dashboard/', label: 'Account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' }
  ];
  var FOOTER_LINKS = {
    'Exams': [['TNPSC', '/exams/tnpsc/']],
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
          '<a class="ve-btn-login" id="ve-account-link" href="/auth/login/" style="display:flex;align-items:center;justify-content:center;height:40px;min-height:40px;box-sizing:border-box;line-height:1;padding-top:0;padding-bottom:0;">Login</a>' +
          '<button class="ve-btn-login" id="ve-logout-btn" type="button" aria-label="Logout" title="Logout" style="display:none"><span class="ve-logout-label">Logout</span><svg class="ve-logout-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg></button>' +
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
    var drawerLogoutItem = document.createElement('li');
    drawerLogoutItem.className = 've-drawer__logout-item';
    drawerLogoutItem.hidden = true;
    drawerLogoutItem.innerHTML = '<button class="ve-drawer__logout" id="ve-drawer-logout-btn" type="button">Logout</button>';
    drawerUl.appendChild(drawerLogoutItem);
    host.replaceWith(header);

    async function performLogout(button) {
      if (!window.confirm('நிச்சயமாக Logout செய்ய விரும்புகிறீர்களா?')) return;
      button.disabled = true;
      try {
        if (window.VE && typeof VE.signOut === 'function') {
          await VE.signOut();
        } else if (window.VE && VE.auth) {
          await VE.auth.signOut();
          window.location.replace('/');
        } else {
          throw new Error('Firebase Auth is not ready');
        }
      } catch (error) {
        button.disabled = false;
        console.error('Logout failed:', error);
        var detail = (error && (error.code || error.message)) || 'unknown';
        alert('Logout செய்ய முடியவில்லை. மீண்டும் முயற்சிக்கவும். பிழை விவரம்: ' + detail);
      }
    }
    var logoutBtn = header.querySelector('#ve-logout-btn');
    var drawerLogoutBtn = header.querySelector('#ve-drawer-logout-btn');
    logoutBtn.addEventListener('click', function () { performLogout(logoutBtn); });
    drawerLogoutBtn.addEventListener('click', function () { performLogout(drawerLogoutBtn); });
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

  // Promote the free daily Telegram quiz across all shared-layout pages.
  function buildTelegramBanner() {
    if (document.querySelector('.ve-telegram-banner')) return;
    var banner = document.createElement('section');
    banner.className = 've-telegram-banner';
    banner.setAttribute('aria-label', 'Vetrivel TNPSC free daily Telegram quiz');
    banner.innerHTML =
      '<div class="ve-telegram-banner__inner">' +
        '<div class="ve-telegram-banner__copy">' +
          '<span class="ve-telegram-banner__eyebrow">FREE DAILY QUIZ · VETRIVEL TNPSC</span>' +
          '<strong>தினமும் இருவேளை TNPSC வினாக்கள்! உங்கள் தயாரிப்பை மேம்படுத்துங்கள்.</strong>' +
          '<span>Group 2/2A &amp; Group 4 · தினமும் இரண்டு முறை இலவசப் பயிற்சி</span>' +
        '</div>' +
        '<div class="ve-social-banner__actions">' +
        '<a class="ve-telegram-banner__cta" href="https://t.me/vetriveltnpscchannel" target="_blank" rel="noopener noreferrer" aria-label="Join Vetrivel TNPSC Telegram channel">Join Telegram <span aria-hidden="true">→</span></a>' +
        '<a class="ve-instagram-banner__cta" href="https://www.instagram.com/vetriveltnpsc/" target="_blank" rel="noopener noreferrer" aria-label="Follow Vetrivel TNPSC on Instagram">Follow Instagram <span aria-hidden="true">↗</span></a>' +
      '</div>';
      '</div>';
    var style = document.createElement('style');
    style.textContent =
      '.ve-telegram-banner{width:100%;box-sizing:border-box;padding:12px 16px;background:linear-gradient(110deg,#eaf3ff 0%,#f4f8ff 58%,#e2efff 100%);border-bottom:1px solid #d5e5f8}' +
      '.ve-telegram-banner__inner{max-width:1160px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px}' +
      '.ve-telegram-banner__copy{display:flex;flex-direction:column;gap:3px;min-width:0;color:#173f70}' +
      '.ve-telegram-banner__eyebrow{font:800 10px/1.4 system-ui,sans-serif;letter-spacing:.09em;color:#1766b1}' +
      '.ve-telegram-banner__copy strong{font:750 15px/1.45 system-ui,sans-serif;color:#123d70}' +
      '.ve-telegram-banner__copy>span:last-child{font:500 12px/1.4 system-ui,sans-serif;color:#426487}' +
      '.ve-social-banner__actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:9px;flex:none}' +
      '.ve-telegram-banner__cta,.ve-instagram-banner__cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 17px;border-radius:999px;color:#fff;text-decoration:none;font:750 13px/1 system-ui,sans-serif;transition:filter .2s ease,transform .2s ease}' +
      '.ve-telegram-banner__cta{background:#1675d1;box-shadow:0 3px 10px rgba(22,117,209,.18)}' +
      '.ve-telegram-banner__cta:hover{background:#105da9;transform:translateY(-1px)}' +
      '.ve-instagram-banner__cta{background:linear-gradient(115deg,#833ab4 0%,#c13584 48%,#f77737 100%);box-shadow:0 3px 10px rgba(193,53,132,.2)}' +
      '.ve-instagram-banner__cta:hover{filter:brightness(.93);transform:translateY(-1px)}' +
      '@media(max-width:560px){.ve-telegram-banner{padding:11px 14px}.ve-telegram-banner__inner{align-items:flex-start;flex-direction:column;gap:10px}.ve-telegram-banner__copy strong{font-size:14px}.ve-social-banner__actions{width:100%;justify-content:flex-start}.ve-telegram-banner__cta,.ve-instagram-banner__cta{min-height:40px;padding:0 15px}}';
    document.head.appendChild(style);
    var header = document.querySelector('.ve-header');
    if (header && header.parentNode) header.insertAdjacentElement('afterend', banner);
    else document.body.insertBefore(banner, document.body.firstChild);
  }

  function buildBottomBar() {
    var bar = document.createElement('nav');
    bar.className = 've-bottombar';
    bar.setAttribute('aria-label', 'Mobile');
    var ul = document.createElement('ul');
    BOTTOM.forEach(function (b) {
      var li = document.createElement('li');
      var a = link(b.href, b.label);
      if (b.label === 'Account') a.id = 've-account-bottom-link';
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
            '<p>A focused preparation platform for TNPSC aspirants.</p></div>' +
          '<div><h2>Exams</h2><ul id="ve-f-exams"></ul></div>' +
          '<div><h2>Learn</h2><ul id="ve-f-learn"></ul></div>' +
          '<div><h2>Contact</h2><ul>' +
            '<li><a href="mailto:admin.vetrilveltnpsc@gmail.com">admin.vetrilveltnpsc@gmail.com</a></li>' +
            '<li><a href="tel:+918344092651">+91 83440 92651</a></li>' +
            '<li><a href="https://www.instagram.com/vetriveltnpsc/" target="_blank" rel="noopener noreferrer" aria-label="Follow Vetrivel TNPSC on Instagram">Instagram · @vetriveltnpsc</a></li>' +
            '<li><a href="https://t.me/vetriveltnpscchannel" target="_blank" rel="noopener noreferrer" aria-label="Join Vetrivel TNPSC Telegram channel">Telegram · Daily Free Quiz</a></li>' +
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


  // Global PWA install control: show a floating action on every shared-layout page.
  function buildPwaInstallButton() {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return;
    if (navigator.standalone === true) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 've-pwa-install-fab';
    button.setAttribute('aria-label', 'Install Vetrivel TNPSC app');
    button.title = 'Install Vetrivel TNPSC App';
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 17v3h14v-3"/></svg><span>Install App</span>';
    document.body.appendChild(button);

    var installPrompt = null;
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      installPrompt = event;
      button.hidden = false;
      button.classList.add('ve-pwa-install-ready');
    });
    button.addEventListener('click', async function () {
      if (!installPrompt) {
        var isApple = /iphone|ipad|ipod/i.test(navigator.userAgent);
        alert(isApple
          ? 'To install Vetrivel TNPSC: tap Share in Safari, then choose “Add to Home Screen”.'
          : 'To install Vetrivel TNPSC: open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.');
        return;
      }
      var promptEvent = installPrompt;
      installPrompt = null;
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch (error) {
        console.warn('PWA install prompt failed:', error);
      }
    });
    window.addEventListener('appinstalled', function () {
      button.hidden = true;
    });

    var style = document.createElement('style');
    style.textContent = '.ve-pwa-install-fab{position:fixed;right:16px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:75;display:flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border:0;border-radius:999px;background:#174A86;color:#fff;font:700 13px/1 system-ui,sans-serif;box-shadow:0 6px 20px rgba(11,31,68,.24);cursor:pointer}.ve-pwa-install-fab svg{width:19px;height:19px;flex:none}.ve-pwa-install-fab[hidden]{display:none}@media(min-width:900px){.ve-pwa-install-fab{bottom:22px}}@media(prefers-reduced-motion:no-preference){.ve-pwa-install-fab{transition:transform .2s ease,box-shadow .2s ease}.ve-pwa-install-fab:hover{transform:translateY(-2px);box-shadow:0 9px 24px rgba(11,31,68,.3)}}';
    document.head.appendChild(style);
  }

  function init() {
    document.body.classList.add('ve-body');
    buildHeader();
    buildTelegramBanner();
    buildFooter();
    buildBottomBar();
    buildPwaInstallButton();
  }

  // Shared account UI: one login entry point, signed-in identity and global logout.
  window.VE = window.VE || {};
  window.VE.setAccount = function (label, href, signedIn) {
    var a = document.getElementById('ve-account-link');
    var logout = document.getElementById('ve-logout-btn');
    var drawerLogout = document.querySelector('.ve-drawer__logout-item');
    if (a) { a.textContent = signedIn ? label : 'Login'; a.href = href; }
    if (logout) logout.style.display = signedIn ? '' : 'none';
    if (drawerLogout) drawerLogout.hidden = !signedIn;
    var bottom = document.getElementById('ve-account-bottom-link');
    if (bottom) bottom.setAttribute('href', signedIn ? '/dashboard/' : '/auth/login/');
  };

  // Pages without their own Firebase includes still receive the same persistent
  // Firebase Auth session and shared account controls.
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) { resolve(); return; }
      var script = document.createElement('script');
      script.src = src; script.onload = resolve; script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  window.addEventListener('load', function () {
    var chain = Promise.resolve();
    if (!window.firebase) {
      chain = chain
        .then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js'); })
        .then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js'); })
        .then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'); });
    } else if (!firebase.auth) {
      chain = chain.then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js'); });
    }
    chain.then(function () {
      if (!window.VE || !VE.auth) return loadScript('/assets/js/firebase.js');
    }).then(function () {
      if (!document.querySelector('script[src="/assets/js/auth.js"]')) return loadScript('/assets/js/auth.js');
    }).catch(function (error) { console.warn('Shared account state unavailable:', error); });
  });

  // Service worker: registered from the shared layout so every page gets offline fallback.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/service-worker.js').catch(function (e) { console.warn('SW register failed:', e); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
