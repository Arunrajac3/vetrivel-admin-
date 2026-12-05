/* Vetrivel Exams — shared Firebase setup (one initialisation for every page).
   Config copied unchanged from the live index.html. Client keys are public by design;
   security comes from Firestore rules, not from hiding these values. */
const firebaseConfig = {
  apiKey: "AIzaSyDRLa2a6UMRrPRlYxOexpUoFfILOF_ufUU",
  authDomain: "vetrivel-tnpsc.firebaseapp.com",
  projectId: "vetrivel-tnpsc",
  storageBucket: "vetrivel-tnpsc.firebasestorage.app",
  messagingSenderId: "750054070928",
  appId: "1:750054070928:web:fc8016b63d844bf38a5615",
  measurementId: "G-Z8YL3F7T72"
};

(function () {
  if (!window.firebase) { console.error('Firebase SDK not loaded'); return; }
  if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(firebaseConfig);
  window.VE = window.VE || {};
  window.VE.auth = firebase.auth();
  if (firebase.firestore) {
    window.VE.db = firebase.firestore();
    window.VE.FieldValue = firebase.firestore.FieldValue;
  }
})();
