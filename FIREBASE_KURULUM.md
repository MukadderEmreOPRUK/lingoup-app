# LingoUp — Firebase Hesap Sistemi Kurulumu

LingoUp, Google ve e-posta ile **gerçek üyelik** ve ilerlemenin buluta kaydedilmesi için [Firebase](https://firebase.google.com/) kullanır (ücretsizdir). Aşağıdaki adımları tamamlayana kadar uygulama otomatik olarak **"misafir modunda"** çalışır: hesap/giriş ekranı kullanılamaz ama ilerleme yine de cihazda kalıcı olarak saklanır. Adımları tamamladığında Google ve e-posta ile gerçek kayıt/giriş aktif olur.

Toplam süre: yaklaşık 10 dakika.

## 1. Firebase projesi oluştur

1. [console.firebase.google.com](https://console.firebase.google.com/) adresine git ve Google hesabınla giriş yap.
2. **"Proje ekle" / "Add project"** butonuna tıkla.
3. Projeye bir isim ver (örn. `lingoup-app`) ve devam et.
4. Google Analytics adımında istersen kapatabilirsin ("Bu proje için Google Analytics'i etkinleştir" seçeneğini kapat), sonra **"Proje oluştur"**a tıkla.

## 2. Web uygulaması ekle ve yapılandırma bilgilerini al

1. Proje panelinde, ortadaki **`</>`** (Web) simgesine tıkla.
2. Uygulamaya bir takma ad ver (örn. `LingoUp Web`) — Firebase Hosting'i şimdilik işaretlemene gerek yok.
3. **"Uygulamayı kaydet"**e tıkla.
4. Karşına çıkan `firebaseConfig` kod bloğunu göreceksin, şuna benzer:
   ```js
   const firebaseConfig = {
     apiKey: "AIzaSyD...",
     authDomain: "lingoup-app.firebaseapp.com",
     projectId: "lingoup-app",
     storageBucket: "lingoup-app.appspot.com",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abcdef123456"
   };
   ```
5. Bu değerleri bir kenara not al (bir sonraki adımda kullanacaksın).

## 3. Authentication (Kimlik Doğrulama) yöntemlerini aç

1. Sol menüden **Build → Authentication**'a git.
2. **"Get started"**e tıkla.
3. **Sign-in method** sekmesinde:
   - **E-posta/Şifre**'yi seç → Etkinleştir → Kaydet.
   - **Google**'ı seç → Etkinleştir → "Proje destek e-postası" alanına kendi e-postanı yaz → Kaydet.
4. (İsteğe bağlı, ileride) Apple ile giriş, ücretli bir Apple Developer hesabı gerektirdiği için şimdilik eklenmedi; ilerde istersen aynı ekrandan "Apple" sağlayıcısını da açabilirsin.

## 4. Firestore veritabanını oluştur (bulut senkronizasyonu için)

1. Sol menüden **Build → Firestore Database**'e git.
2. **"Create database"**e tıkla.
3. Konum olarak sana yakın bir bölge seç (örn. `eur3 (europe-west)`), devam et.
4. Güvenlik kuralları için **"Test modunda başlat" / "Start in test mode"**i seç (30 gün boyunca herkese açık okuma/yazma). Uygulamayı gerçek kullanıcılara açmadan önce aşağıdaki **5. adımdaki** güvenlik kurallarını mutlaka uygula.

### Önerilen güvenlik kuralları (adım 4'ten sonra "Rules" sekmesine yapıştır)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /lingoup_users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

Bu kural, her kullanıcının **sadece kendi** ilerleme verisini okuyup yazabilmesini sağlar.

## 5. Yapılandırmayı uygulamaya ekle

`app/firebase-config.js` dosyasını aç ve adım 2'de aldığın değerleri yapıştır:

```js
window.FIREBASE_CONFIG = {
  apiKey: "BURAYA_KENDI_apiKey_DEĞERİN",
  authDomain: "BURAYA_KENDI_authDomain_DEĞERİN",
  projectId: "BURAYA_KENDI_projectId_DEĞERİN",
  storageBucket: "BURAYA_KENDI_storageBucket_DEĞERİN",
  messagingSenderId: "BURAYA_KENDI_messagingSenderId_DEĞERİN",
  appId: "BURAYA_KENDI_appId_DEĞERİN"
};
```

Dosyayı kaydet ve uygulamayı yeniden yükle (tarayıcıda tam yenile / hard refresh). Artık:

- Profil sekmesinde **"Giriş Yap / Kayıt Ol"** butonu aktif olur.
- Google ile tek tıkla giriş çalışır.
- E-posta/şifre ile kayıt ve giriş çalışır.
- İlerleme, kullanıcı giriş yaptığında otomatik olarak Firestore'a (`lingoup_users/{uid}`) senkronize edilir; başka bir cihazdan aynı hesapla giriş yapıldığında ilerleme oradan geri yüklenir.

## 6. (Android/iOS mağaza sürümü) Yetkili alan adlarını ekle

Uygulamayı bir PWA olarak (Bubblewrap/PWABuilder ile Android, Capacitor ile iOS) paketleyip yayınladığında:

1. Firebase Console → Authentication → Settings → **Authorized domains** kısmına, uygulamanın barındırıldığı gerçek alan adını (örn. `app.senindomainin.com`) ekle.
2. Google girişi kullanıyorsan, [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) kısmından OAuth istemci ayarlarına da aynı alan adını/paket imzasını eklemen gerekebilir (Google, adım adım rehber sunar).

## Sorun giderme

- **"Giriş Yap" ekranı hâlâ görünmüyor / "misafir modu" notu çıkıyor:** `firebase-config.js` içindeki değerlerin hâlâ `YOUR_...` ile başlamadığından emin ol, sonra tarayıcı önbelleğini temizleyip sayfayı yenile.
- **Google girişi popup'ı hemen kapanıyor:** Tarayıcının popup engelleyicisini kontrol et, ayrıca `authDomain` değerinin doğru girildiğinden emin ol.
- **"permission-denied" hatası (konsolda):** Firestore güvenlik kurallarını (adım 4) doğru yapıştırdığından emin ol.
