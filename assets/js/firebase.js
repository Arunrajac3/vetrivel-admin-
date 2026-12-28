/* Vetrivel Exams — shared Firebase setup.
   Keep configuration scoped to avoid collisions with legacy pages that declare
   their own top-level firebaseConfig in inline scripts. */
(function () {
  var firebaseConfig = {
  apiKey: "AIzaSyDRLa2a6UMRrPRlYxOexpUoFfILOF_ufUU",
  authDomain: "vetrivel-tnpsc.firebaseapp.com",
  projectId: "vetrivel-tnpsc",
  storageBucket: "vetrivel-tnpsc.firebasestorage.app",
  messagingSenderId: "750054070928",
  appId: "1:750054070928:web:fc8016b63d844bf38a5615",
  measurementId: "G-Z8YL3F7T72"
};
  if (!window.firebase) { console.error('Firebase SDK not loaded'); return; }
  if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(firebaseConfig);
  window.VE = window.VE || {};
  window.VE.auth = firebase.auth();
  if (firebase.firestore) {
    window.VE.db = firebase.firestore();
    window.VE.FieldValue = firebase.firestore.FieldValue;

    // One active browser/device session per non-admin account.
    // The random token stays in this browser's localStorage; Firestore Rules
    // prevent a different token from taking over an active lock.
    // Device Lock is temporarily disabled. Users may sign in from any device.
    function isAdminAccount(user){
      return !!(user && user.email && user.email.toLowerCase() === 'arunrajac3sac@gmail.com');
    }
    window.VE.isAdminAccount = isAdminAccount;
    window.VE.ensureDeviceSession = function(){ return Promise.resolve(true); };
    window.VE.releaseDeviceSession = function(){ return Promise.resolve(true); };
  }
})();
