# LingoUp — İngilizce Öğrenme Kursu (PWA)

Başlangıçtan ileri seviyeye (A1 → C1) kelime, gramer, cümle kurma, dinleme ve konuşma pratiği sunan; ilerlemesi kalıcı olarak saklanan, Google/e-posta ile üyelik desteği olan, Android ve iOS'a yüklenebilir bir **Progressive Web App (PWA)**.

## İçerik

- **600 kelime**, 5 CEFR seviyesi (A1, A2, B1, B2, C1), her seviyede 8 ünite, ünite başına 15 kelime.
- Her ünitede: kelime kartları, çoktan seçmeli quiz, cümle kurma (kelime sıralama), gramer notu, dinleme alıştırması ve (Premium'da) konuşma/telaffuz pratiği.
- Tüm telaffuz/dinleme sesleri Google Translate'in seslendirme motorunu kullanır (bağlantı gerçekten başarısız olursa, birkaç saniye beklendikten sonra tarayıcının yerleşik sesine geçer — artık gereksiz yere erken geçiş yapmıyor).
- XP, günlük seri (streak), rozetler ve haftalık aktivite grafiği ile ilerleme takibi.
- Görsel/simüle Premium abonelik sistemi (aylık/yıllık, gerçek ödeme alınmaz).

## Kalıcı ilerleme ve üyelik sistemi

- **Kalıcı kayıt:** İlerlemen (XP, seri, öğrenilen kelimeler, quiz istatistikleri, tema tercihi vb.) tarayıcının yerel depolamasında (`localStorage`) otomatik olarak saklanır — sayfayı kapatıp tekrar açsan bile kaldığın yerden devam edersin. Elle "kaydet/yükle" yapmana gerek yok.
- **Google / E-posta ile üyelik:** Google veya e-posta/şifre ile gerçek hesap oluşturup birden fazla cihaz arasında ilerlemeni senkronize edebilirsin. İlerleme, giriş yaptığın hesabın e-posta adresine bağlı olarak buluta kaydedilir. Bu özellik, ücretsiz bir Firebase projesi bağlanana kadar devre dışıdır ve uygulama bu süre boyunca sorunsuz "misafir modunda" çalışır (ilerleme yine de cihazda saklanır). Kurulum adımları için **[FIREBASE_KURULUM.md](./FIREBASE_KURULUM.md)** dosyasına bakın — yaklaşık 10 dakika sürer.
- **Koyu/açık tema:** Ayarlardan açılabilir. Tüm buton ve kart bileşenleri renk kontrastı için tek tek denetlendi (otomatik kontrast testiyle doğrulandı) — Learn ünite listesi ve fiyatlandırma ekranındaki önceki okunabilirlik sorunları giderildi.

## Marka logosu

Uygulama simgesi ve üst çubuktaki LingoUp logosu, gönderdiğin görselden üretildi (`icons/logo-mark.png`, `icons/icon-*.png`). Kaynak görsel düşük çözünürlüklü olduğu için büyük simge boyutlarında (512×512) hafif yumuşak görünebilir — mağaza kalitesinde keskin bir simge istersen, orijinal tasarım dosyasını (ör. 1024×1024 PNG/SVG export) paylaşman yeterli, anında yeniden oluştururum.

## Yerel olarak çalıştırma

```bash
cd lingoup-app
python3 -m http.server 8080
# tarayıcıda http://localhost:8080 adresini aç
```

## Android / iOS'a yükleme (uygulama mağazası uyumluluğu)

Bu proje bir **PWA**'dır: `manifest.json` ve bir servis çalışanı (`sw.js`) içerir, bu sayede tarayıcıdan doğrudan "Ana ekrana ekle" ile telefona yüklenebilir ve çevrimdışı çalışabilir.

Mağazalara (Google Play / App Store) yayınlamak için:

- **Android — Bubblewrap veya PWABuilder:** Uygulamayı bir web sunucusuna (HTTPS) yükledikten sonra [PWABuilder.com](https://www.pwabuilder.com/) adresine URL'sini girerek otomatik bir Android App Bundle (.aab) oluşturabilir, Google Play Console'a yükleyebilirsiniz.
- **iOS — PWABuilder veya Capacitor:** PWABuilder yine bir Xcode projesi üretebilir; alternatif olarak [Capacitor](https://capacitorjs.com/) ile bu web kodunu bir Xcode projesine sarmalayıp App Store Connect üzerinden yayınlayabilirsiniz.
- Her iki mağaza için de gerçek bir HTTPS alan adında barındırma (Firebase Hosting, Netlify, Vercel, GitHub Pages vb. ücretsiz seçeneklerdir) gereklidir.
- Google/Apple ile giriş kullanacaksanız, Firebase Authentication ayarlarına yayınlanan alan adını "yetkili alan adı" olarak eklemeniz gerekir (bkz. FIREBASE_KURULUM.md, adım 6).

## Dosya yapısı

```
lingoup-app/
├── index.html            # Ana HTML iskeleti
├── styles.css             # Tüm tasarım sistemi (LingoUp marka renkleri, koyu tema dahil)
├── app.js                  # Durum yönetimi, ekran render fonksiyonları, logo, seslendirme
├── app_events.js           # Olay bağlama, sıfırlama, başlatma
├── auth.js                 # Firebase Authentication + Firestore senkronizasyonu
├── firebase-config.js      # Firebase proje anahtarların buraya girilir
├── course_a1.js…c1.js       # Kurs içeriği (600 kelime, 5 seviye)
├── manifest.json            # PWA manifesti
├── sw.js                     # Servis çalışanı (çevrimdışı önbellek)
├── icons/                     # Uygulama simgeleri (senin logondan üretildi)
└── FIREBASE_KURULUM.md         # Üyelik sistemi kurulum rehberi
```

## Not

Premium abonelik ekranı görsel bir simülasyondur; gerçek ödeme alınmaz. Telaffuz sesi Google Translate'in genel seslendirme uç noktasını kullanır; bu resmi olmayan bir servistir ve bazı ağlarda (kurumsal/mobil operatör güvenlik duvarları gibi) erişilemeyebilir — böyle durumlarda uygulama birkaç saniye denedikten sonra otomatik olarak tarayıcının kendi sesine geçer ve mümkün olan en doğal İngilizce sesi seçmeye çalışır.
