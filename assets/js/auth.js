/* Vetrivel Exams — account helpers (depends on firebase.js and layout.js).
   - Keeps the header "Login / Register" link and the bottom "Account" tab in sync with sign-in state.
   - requireAuth(): protects a page; sends signed-out users to login with ?next=.
   - Error messages in Tamil and English. */
(function () {
  var MSG = {
    'auth/invalid-email': 'மின்னஞ்சல் சரியில்லை · The email address is not valid.',
    'auth/missing-password': 'கடவுச்சொல் உள்ளிடவும் · Please enter your password.',
    'auth/weak-password': 'கடவுச்சொல் குறைந்தது 6 எழுத்துகள் வேண்டும் · Password must be at least 6 characters.',
    'auth/email-already-in-use': 'இந்த மின்னஞ்சலில் ஏற்கனவே கணக்கு உள்ளது · An account already exists with this email.',
    'auth/user-not-found': 'இந்த மின்னஞ்சலில் கணக்கு இல்லை · No account found with this email.',
    'auth/wrong-password': 'கடவுச்சொல் தவறு · Incorrect password.',
    'auth/invalid-credential': 'மின்னஞ்சல் அல்லது கடவுச்சொல் தவறு · Incorrect email or password.',
    'auth/too-many-requests': 'அதிக முயற்சிகள். சிறிது நேரம் கழித்து முயற்சிக்கவும் · Too many attempts. Please try again later.',
    'auth/network-request-failed': 'இணைப்பு பிரச்சினை · Network error. Check your connection and try again.',
    'auth/unsupported-persistence': 'இந்த browser-ல் login session சேமிக்க முடியவில்லை. Chrome browser-ல் நேரடியாக website-ஐத் திறந்து மீண்டும் முயற்சிக்கவும் · This browser cannot store a login session. Open the website directly in Chrome and try again.'
  };
  function errorText(err) {
    var code = (err && err.code) || '';
    return MSG[code] || ('பிழை ஏற்பட்டது · Something went wrong. (' + (code || 'unknown') + ')');
  }

  function setAccountUI(user) {
    if (!window.VE || !VE.setAccount) return;
    if (user) VE.setAccount((user.displayName || user.email || 'Account'), '/dashboard/', true);
    else VE.setAccount('Login', '/auth/login/', false);
  }

  function requireAuth() {
    return new Promise(function (resolve) {
      var unsub = VE.auth.onAuthStateChanged(function (user) {
        if (typeof unsub === 'function') unsub();
        if (user) {
          if(window.VE && typeof VE.ensureDeviceSession === 'function'){
            VE.ensureDeviceSession(user).then(function(allowed){
              if(allowed) resolve(user);
              else VE.auth.signOut().then(function(){
                window.location.replace('/auth/login/?session=locked');
              });
            }).catch(function(){
              VE.auth.signOut().then(function(){
                window.location.replace('/auth/login/?session=error');
              });
            });
          }else resolve(user);
        }
        else {
          var next = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.replace('/auth/login/?next=' + next);
        }
      });
    });
  }

  async function signOut() {
    var user = VE.auth.currentUser;
    if (user && window.VE && typeof VE.releaseDeviceSession === 'function') {
      await VE.releaseDeviceSession(user);
    }
    await VE.auth.signOut();
    window.location.replace('/');
  }

  // Keep header / bottom bar in sync on every page that loads this file.
  if (window.VE && VE.auth) {
    VE.auth.onAuthStateChanged(setAccountUI);
  }

  window.VE = window.VE || {};
  VE.errorText = errorText;
  VE.requireAuth = requireAuth;
  VE.signOut = signOut;
})();
