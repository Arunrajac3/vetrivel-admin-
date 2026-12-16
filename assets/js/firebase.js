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
  }
})();
