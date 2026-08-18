/* ============================================================
   FIREBASE YAPILANDIRMASI
   ============================================================
   Google / E-posta ile gerçek hesap girişi ve buluta ilerleme
   senkronizasyonu için kendi ücretsiz Firebase projenin bilgilerini
   aşağıya yapıştır. Adımlar için app/FIREBASE_KURULUM.md dosyasına bak.

   Bu değerler "YOUR_" ile başladığı sürece uygulama otomatik olarak
   "misafir modunda" çalışır: hesap/giriş ekranı gösterilmez, ancak
   ilerleme yine de bu cihazda kalıcı olarak saklanır (localStorage).
*/
window.FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
