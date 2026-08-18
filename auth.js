/* ============================================================
   Hesap sistemi: Firebase Authentication + Firestore senkronizasyonu
   (Firebase yapılandırılmamışsa uygulama sorunsuz "misafir modunda" çalışır)
   ============================================================ */

const FIREBASE_READY = !!(
  window.FIREBASE_CONFIG &&
  window.FIREBASE_CONFIG.apiKey &&
  window.FIREBASE_CONFIG.apiKey.indexOf('YOUR_') !== 0 &&
  typeof firebase !== 'undefined'
);

let fbAuth = null, fbDB = null;
let cloudSaveTimer = null;
let cloudLoadedOnce = false;

function initFirebase(){
  if(!FIREBASE_READY) return false;
  try{
    firebase.initializeApp(window.FIREBASE_CONFIG);
    fbAuth = firebase.auth();
    fbDB = firebase.firestore();
    fbAuth.onAuthStateChanged(user=>{
      if(user){
        state.user = { uid:user.uid, email:user.email, name:user.displayName||user.email||'Kullanıcı', photo:user.photoURL||null };
        loadCloudProgress(user.uid);
      } else {
        state.user = null;
      }
      render();
    });
    return true;
  }catch(e){ console.warn('Firebase başlatılamadı', e); return false; }
}

function mapAuthError(e){
  const map = {
    'auth/email-already-in-use':'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.',
    'auth/invalid-email':'Geçersiz e-posta adresi.',
    'auth/weak-password':'Şifre en az 6 karakter olmalı.',
    'auth/user-not-found':'Bu e-posta ile bir hesap bulunamadı.',
    'auth/wrong-password':'Şifre hatalı.',
    'auth/invalid-credential':'E-posta veya şifre hatalı.',
    'auth/popup-closed-by-user':'Giriş penceresi kapatıldı.',
    'auth/network-request-failed':'Ağ bağlantısı hatası.'
  };
  return map[e.code] || ('Bir hata oluştu: ' + e.message);
}

function signInGoogle(){
  if(!fbAuth) return;
  const provider = new firebase.auth.GoogleAuthProvider();
  fbAuth.signInWithPopup(provider)
    .then(()=>{ showToast('Google ile giriş yapıldı 🎉'); go('home'); })
    .catch(e=>showToast(mapAuthError(e)));
}
function signUpEmail(email, pass){
  if(!fbAuth) return;
  fbAuth.createUserWithEmailAndPassword(email, pass)
    .then(()=>{ showToast('Hesabın oluşturuldu 🎉'); go('home'); })
    .catch(e=>showToast(mapAuthError(e)));
}
function signInEmail(email, pass){
  if(!fbAuth) return;
  fbAuth.signInWithEmailAndPassword(email, pass)
    .then(()=>{ showToast('Giriş yapıldı 👋'); go('home'); })
    .catch(e=>showToast(mapAuthError(e)));
}
function resetPasswordEmail(email){
  if(!fbAuth || !email){ showToast('Önce e-posta adresini yaz.'); return; }
  fbAuth.sendPasswordResetEmail(email)
    .then(()=>showToast('Şifre sıfırlama e-postası gönderildi 📩'))
    .catch(e=>showToast(mapAuthError(e)));
}
function signOutUser(){
  if(fbAuth) fbAuth.signOut();
  state.user = null;
  showToast('Çıkış yapıldı.');
  go('profile');
}

/* ---------------- BULUT SENKRONİZASYONU ---------------- */
function cloudDocRef(uid){ return fbDB.collection('lingoup_users').doc(uid); }

function saveCloudProgress(){
  if(!state.user || !fbDB) return;
  const payload = buildSavePayload();
  payload.accountEmail = state.user.email || null; // ilerleme, giriş yapılan e-posta adresine bağlı olarak saklanır
  cloudDocRef(state.user.uid).set(payload, {merge:true}).catch(e=>console.warn('Bulut kaydetme hatası', e));
}

function loadCloudProgress(uid){
  if(!fbDB) return;
  cloudDocRef(uid).get().then(doc=>{
    if(doc.exists){
      applySavedData(doc.data());
      cloudLoadedOnce = true;
      render();
      showToast('Bulut ilerlemen yüklendi ☁️');
    } else {
      cloudLoadedOnce = true;
      saveCloudProgress(); // ilk kez: yerel ilerlemeyi buluta gönder
    }
  }).catch(e=>console.warn('Bulut yükleme hatası', e));
}

function scheduleCloudSave(){
  if(!state.user || !fbDB || !cloudLoadedOnce) return;
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(saveCloudProgress, 1800);
}
