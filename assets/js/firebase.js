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
    var DEVICE_KEY = 'vetrivel_device_session_v1';
    var deviceId = null;
    var claimPromises = {};
    var deviceSessionReleased = {};
    function getDeviceId(){
      if(deviceId) return deviceId;
      try{
        deviceId = localStorage.getItem(DEVICE_KEY);
        if(!deviceId){
          deviceId = (window.crypto && crypto.randomUUID)
            ? crypto.randomUUID()
            : 've-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
          localStorage.setItem(DEVICE_KEY, deviceId);
        }
      }catch(e){
        throw new Error('இந்த browser-ல் device session சேமிக்க முடியவில்லை. Chrome-ல் திறந்து மீண்டும் முயற்சிக்கவும்.');
      }
      return deviceId;
    }
    function isAdminAccount(user){
      return !!(user && user.email && user.email.toLowerCase() === 'arunrajac3sac@gmail.com');
    }
    window.VE.isAdminAccount = isAdminAccount;
    window.VE.ensureDeviceSession = function(user){
      if(!user || isAdminAccount(user)) return Promise.resolve(true);
      if(!window.VE.db) return Promise.reject(new Error('Device session service unavailable.'));
      if(claimPromises[user.uid]) return claimPromises[user.uid];
      var task = (async function(){
        var token = getDeviceId();
        var ref = window.VE.db.collection('activeSessions').doc(user.uid);
        var ok = await window.VE.db.runTransaction(async function(tx){
          var snap = await tx.get(ref);
          var now = firebase.firestore.FieldValue.serverTimestamp();
          if(!snap.exists){
            tx.set(ref,{userId:user.uid,deviceId:token,active:true,createdAt:now,lastSeenAt:now});
            return true;
          }
          var data = snap.data() || {};
          if(data.active === true && data.deviceId !== token) return false;
          tx.set(ref,{userId:user.uid,deviceId:token,active:true,lastSeenAt:now},{merge:true});
          return true;
        });
        if(ok) deviceSessionReleased[user.uid] = false;
        return ok;
      })();
      claimPromises[user.uid] = task;
      task.finally(function(){ delete claimPromises[user.uid]; }).catch(function(){});
      return task;
    };
    window.VE.releaseDeviceSession = async function(user){
      if(!user || isAdminAccount(user)) return true;
      var token = getDeviceId();
      var ref = window.VE.db.collection('activeSessions').doc(user.uid);
      return window.VE.db.runTransaction(async function(tx){
        var snap = await tx.get(ref);
        if(!snap.exists) return true;
        var data = snap.data() || {};
        if(data.deviceId !== token || data.active !== true) return true;
        tx.update(ref,{active:false,lastSeenAt:firebase.firestore.FieldValue.serverTimestamp(),releasedAt:firebase.firestore.FieldValue.serverTimestamp()});
        deviceSessionReleased[user.uid] = true;
        return true;
      });
    };

    // Heartbeat keeps the lock associated with this browser. A lock held by
    // another device is never silently taken over; admin can release stale locks.
    var heartbeatTimer = null;
    var checkedUid = null;
    window.VE.auth.onAuthStateChanged(async function(user){
      if(heartbeatTimer){ clearInterval(heartbeatTimer); heartbeatTimer = null; }
      checkedUid = user ? user.uid : null;
      if(!user || isAdminAccount(user)) return;
      try{
        var ok = await window.VE.ensureDeviceSession(user);
        if(!ok){
          await window.VE.auth.signOut();
          if(window.location.pathname !== '/auth/login/'){
            window.location.replace('/auth/login/?session=locked');
          }
          return;
        }
        heartbeatTimer = setInterval(async function(){
          if(!window.VE.auth.currentUser || window.VE.auth.currentUser.uid !== checkedUid) return;
          try{
            var token = getDeviceId();
            var ref = window.VE.db.collection('activeSessions').doc(user.uid);
            var snap = await ref.get();
            var data = snap.exists ? snap.data() : {};
            if(!snap.exists){
              clearInterval(heartbeatTimer); heartbeatTimer = null;
              await window.VE.auth.signOut();
              if(window.location.pathname !== '/auth/login/') window.location.replace('/auth/login/?session=locked');
              return;
            }
            // A paused test deliberately releases the device lock so the user
            // can resume on another device. Stay signed in while the lock is
            // inactive; sign out only if another device has claimed it.
            if(data.active !== true) return;
            if(data.deviceId !== token){
              clearInterval(heartbeatTimer); heartbeatTimer = null;
              await window.VE.auth.signOut();
              if(window.location.pathname !== '/auth/login/') window.location.replace('/auth/login/?session=locked');
              return;
            }
            await ref.update({lastSeenAt:firebase.firestore.FieldValue.serverTimestamp()});
          }catch(e){ console.warn('Device session heartbeat failed:',e); }
        },60000);
      }catch(e){
        console.error('Device session check failed:',e);
        await window.VE.auth.signOut();
        if(window.location.pathname !== '/auth/login/') window.location.replace('/auth/login/?session=error');
      }
    });
  }
})();
