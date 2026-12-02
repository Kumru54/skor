# Android 11 (`armeabi-v7a`) APK Kurulum ve Güncelleme Rehberi

Bu proje, **Android 11 / `armeabi-v7a`** TV Box ve tabletlerdeki eski sistem WebView'larının (`Chrome 61+`) beyaz ekran ve `SyntaxError: Unexpected token ?` hatası vermemesi için **ES2015 + Legacy Polyfill + CSS Uyumluluk** modu ile derlenecek şekilde güncellendi.

## 1. Web Derlemesini Yenileyin
Proje klasöründe terminalden şu komutları çalıştırın:
```bash
npm install
npm run build
```

## 2. Capacitor ile APK Alıyorsanız (Önerilen)
1. Kök dizindeki `capacitor.config.json` dosyası hazır (`"androidScheme": "http"`, `"cleartext": true`).
2. `npx cap sync android` çalıştırın.
3. Cihaz kendi Wi-Fi IP'sinden (`192.168.1.7:3000`) bilgisayardan isim değişikliği alabilsin diye:
   - `android-apk-kit/LocalScoreboardServer.java` dosyasını `android/app/src/main/java/com/bilardo/skorboard/` klasörüne kopyalayın.
   - `android-apk-kit/CapacitorMainActivity.java` dosyasının adını **`MainActivity.java`** yapıp `android/app/src/main/java/com/bilardo/skorboard/MainActivity.java` üzerine kopyalayın.
4. `android/app/build.gradle` içinde `defaultConfig` bloğuna `armeabi-v7a` desteğini ekleyin:
   ```gradle
   ndk {
       abiFilters "armeabi-v7a", "arm64-v8a"
   }
   ```
5. `android/app/src/main/AndroidManifest.xml` içine şu izinleri ve `usesCleartextTraffic="true"` ayarını ekleyin:
   ```xml
   <uses-permission android:name="android.permission.INTERNET" />
   <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
   <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />

   <application
       android:usesCleartextTraffic="true"
       ... >
   ```
6. Android Studio'da **Build > Build Bundle(s) / APK(s) > Build APK(s)** ile yeni APK'yı derleyip cihaza yükleyin:
   ```bash
   adb -s 192.168.1.7:5555 install -r app-debug.apk
   ```

## 3. TV Stick Kumanda Desteği (V+ / V- / Ok Tuşları)
`android-apk-kit/CapacitorMainActivity.java` (ve bağımsız `MainActivity.java`) dosyası artık Android TV Stick kumandasındaki `V+`, `V-`, `OK (Orta)`, `Sağ/Sol/Yukarı/Aşağı Ok`, `Kanal +/-` ve `Menü` tuşlarını Android ses/odak sisteminden önce yakalayıp doğrudan skorboarda iletir:
- **V+ / Sağ Ok (→) / Kanal +**: Aktif oyuncuya **+1 Sayı**
- **V- / Sol Ok (←) / Kanal -**: Aktif oyuncudan **-1 Sayı**
- **OK / Orta Tuş**: Sırayı diğer oyuncuya geçir (İstekayı bitir)
- **Aşağı Ok (↓) / Yukarı Ok (↑)**: Geri Al / İleri Al
- **Menü / Ayarlar Tuşu**: Ayarlar ve IP penceresini aç/kapat (pencere açıkken **Geri / Back** tuşu pencereyi kapatır)

> **Önemli:** Eski APK üzerine bu özelliği almak için `npm run build && npx cap sync android` çalıştırdıktan sonra mutlaka güncellenmiş `android-apk-kit/CapacitorMainActivity.java` dosyasını `android/app/src/main/java/com/bilardo/skorboard/MainActivity.java` üzerine kopyalayıp APK'yı yeniden derleyin.

## 4. Bilgisayardan Bağlantı
- Cihazda uygulama açıldığında **Ayarlar** veya **Uzaktan Bağlantı / IP** penceresinde cihazın gerçek yerel IP adresi (ör. `http://192.168.1.7:3000/?mode=remote`) görünür.
- Bilgisayarınızdan bu adrese bağlanarak oyuncu isimlerini ve skoru anlık yönetebilirsiniz.
