<div align="center">

<img src="build/icon.png" width="96" alt="Proje Yöneticisi logosu" />

# Proje Yöneticisi

**Yerel projelerin için klavye odaklı bir masaüstü merkezi.**
Herhangi bir projeyi tek tuşla bul, editöründe aç; git durumunu ve görevlerini bir bakışta gör.

<a href="https://apps.microsoft.com/detail/9P4T86KQRBVK"><img src="https://get.microsoft.com/images/tr%20dark.svg" width="200" alt="Microsoft Store'dan edinin" /></a>

[Microsoft Store](https://apps.microsoft.com/detail/9P4T86KQRBVK) · [Windows veya macOS için indir](../../releases/latest) · [English](README.md) · [Kod imzalama ve gizlilik](CODE_SIGNING.md)

<img src="docs/screenshots/home-tr.png" alt="Proje Yöneticisi ana ekranı" />

</div>

Windows ve macOS'ta çalışır.

## Özellikler

- **Komut paleti** (<kbd>Ctrl</kbd>+<kbd>K</kbd>): Projelerini bulanık aramayla bul, <kbd>Enter</kbd>'a basınca editöründe açılsın. Genel kısayol (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>) uygulama tepsideyken bile paleti açar.
- **İstediğin gibi proje ekle**: Klasör seç, pencereye sürükle bırak ya da bir kök klasörü tarayıp bulunan her şeyi tek seferde içe aktar.
- **Otomatik algılama**: ~40 dil, framework'ler (React, Next.js, Django, Laravel, Rails, Spring, Flutter, Unity, Godot…) ve paket yöneticileri (npm, pnpm, yarn, bun, cargo, pip, poetry, go, composer, nuget…).
- **Her kartta git durumu**: Aktif dal, commit'lenmemiş değişiklikler, uzak dala göre ileride/geride olma.
- **Hızlı aksiyonlar**: Editörde (proje bazında seçilebilir: VS Code, VS Code Insiders, Cursor ya da herhangi bir komut), terminalde, Dosya Gezgini'nde / Finder'da ya da GitHub'da aç.
- **Proje sayfası**: Notlar, yapılacaklar listesi, işlenmiş README ve tek tıkla çalışan `package.json` script'leri.
- **Tüm Görevler**: Bütün projelerin görevleri tek listede.
- **Bağlı projeler**: Bir frontend'i backend'ine bağla; klasörlerin diskte nerede olduğu fark etmez. **Başlat** ikisini birlikte, her birini kendi editöründe açar ve dev script'lerini ayrı terminallerde çalıştırır.
- **Düzen**: Favoriler, sabitleme, renk kodlu gruplar (kartları gruba sürükle), etiketler, sıralama ve kartları sürükleyerek belirlediğin özel sıra.
- **Toplu işlemler**: <kbd>Ctrl</kbd>/<kbd>Shift</kbd>+tıklama ile birden çok proje seç; hepsini birden favorile, sabitle, etiketle, gruba taşı, birbirine bağla ya da listeden kaldır.
- **Tepsi menüsü** (macOS'ta menü çubuğu): Favori ve son açılan projeler; pencereyi açmadan projeyi aç.
- **Bakım**: Taşınan ya da silinen proje klasörlerini fark eder, etiketleri yeniden algılar, yedeği dışa/içe aktarır.
- **Türkçe ve İngilizce** arayüz, karanlık ve aydınlık tema, dört stil (Klasik, Sade, Cam, Yumuşak), üçer kart renklendirmesi ve düzeni, sekiz vurgu rengi.

<table>
  <tr>
    <td><img src="docs/screenshots/detail-tr.png" alt="Proje sayfası" /></td>
    <td><img src="docs/screenshots/tasks-tr.png" alt="Tüm Görevler" /></td>
  </tr>
</table>

## Kurulum

### Windows

**Microsoft Store (önerilen):** [Microsoft Store](https://apps.microsoft.com/detail/9P4T86KQRBVK)'dan yükle. Store sürümü Microsoft tarafından imzalanır, SmartScreen uyarısı olmadan kurulur ve kendiliğinden güncellenir. Windows 10 (1809) ve sonrası gerekir.

**Kurulum dosyası:** [Releases](../../releases/latest) sayfasından en güncel `proje-yoneticisi-setup-<sürüm>.exe` dosyasını indirip çalıştır. Windows 10 ve 11 desteklenir.

Kurulum dosyası kod imzalı değil, bu yüzden Windows SmartScreen bilinmeyen yayımcı uyarısı verir. **Daha fazla bilgi → Yine de çalıştır**'ı seç. Her kurulum dosyası bu deponun kaynak kodundan GitHub Actions ile derlenir; ayrıntılar için [kod imzalama ve gizlilik](CODE_SIGNING.md).

### macOS

macOS 13 ve sonrası, Apple Silicon ve Intel.

**Homebrew:** Mac'ine uygun sürümü kendisi seçer.

```bash
brew install --cask vdnp/tap/proje-yoneticisi
```

**Disk görüntüsü:** [Releases](../../releases/latest) sayfasından indir (Apple Silicon için `proje-yoneticisi-<sürüm>-arm64.dmg`, Intel için `-x64.dmg`), aç ve uygulamayı **Uygulamalar** klasörüne sürükle.

Uygulama Apple tarafından onaylı (notarized) olmadığı için macOS ilk açılışta engeller:

1. Uygulamayı aç ve uyarıyı kapat.
2. **Sistem Ayarları → Gizlilik ve Güvenlik**'e gir, aşağı kaydır ve uygulamanın adının yanındaki **Yine de Aç**'a tıkla.

Bunu yüklediğin her sürüm için bir kez yapman gerekir. Disk görüntüleri de Windows kurulum dosyası gibi bu deponun kaynak kodundan GitHub Actions ile derlenir.

### Güncelleme

Homebrew ile kurduysan `brew upgrade --cask vdnp/tap/proje-yoneticisi` komutunu çalıştır. Kurulum dosyası ya da disk görüntüsüyle yüklediysen güncellemek için yeni sürümü eskisinin üzerine kur. Yeni sürüm çıktığını **Ayarlar → Güncellemeler** bölümünden görebilirsin: **Şimdi denetle**'ye bas ya da **Otomatik denetle**'yi aç (varsayılan olarak kapalı; bkz. [gizlilik politikası](CODE_SIGNING.md#privacy-policy)). Projelerin korunur, çünkü uygulama verilerini kurulum klasörünün dışında tutar (bkz. [Verilerin](#verilerin)). Store sürümü verilerini ayrı bir yerde tutar; projelerini ikisi arasında taşımak için **Ayarlar → Yedekleme** ile dışa aktarıp içe aktar.

## Klavye kısayolları

| Windows | macOS | Ne yapar |
| --- | --- | --- |
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | <kbd>⌘</kbd><kbd>K</kbd> | Komut paleti |
| <kbd>Enter</kbd> (palette) | <kbd>Enter</kbd> | Projeyi başlat (bağlı projeler ve dev script'iyle) ya da editörde aç |
| <kbd>Shift</kbd>+<kbd>Enter</kbd> / <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (palette) | <kbd>⇧</kbd><kbd>Enter</kbd> / <kbd>⌘</kbd><kbd>Enter</kbd> | Yalnızca editörde aç / proje sayfasını aç |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>P</kbd> | Uygulamayı paletle birlikte öne getirir (tepsiden de çalışır; değiştirilebilir) |
| <kbd>Ctrl</kbd>+<kbd>N</kbd> | <kbd>⌘</kbd><kbd>N</kbd> | Proje ekle |
| <kbd>Ctrl</kbd>+<kbd>F</kbd> | <kbd>⌘</kbd><kbd>F</kbd> | Ara |
| <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>→</kbd> | <kbd>⌘</kbd><kbd>[</kbd> / <kbd>⌘</kbd><kbd>]</kbd> | Geri / ileri |
|  | <kbd>⌘</kbd><kbd>,</kbd> | Ayarlar |
| Ok tuşları, <kbd>Enter</kbd> | Ok tuşları, <kbd>Enter</kbd> | Kartlar arasında gez, aç |
| <kbd>Ctrl</kbd>/<kbd>Shift</kbd>+tıklama, <kbd>Ctrl</kbd>+<kbd>A</kbd> | <kbd>⌘</kbd>/<kbd>⇧</kbd> tıklama, <kbd>⌘</kbd><kbd>A</kbd> | Proje seç / tümünü seç (<kbd>Esc</kbd> seçimi temizler) |
| <kbd>Esc</kbd> | <kbd>Esc</kbd> | Geri / kapat |

## Verilerin

Her şey bilgisayarında, tek bir JSON dosyasında durur:

| | |
| --- | --- |
| Windows | `%APPDATA%\project-manager\data.json` |
| macOS | `~/Library/Application Support/project-manager/data.json` |

Her kayıttan önce önceki halin `.bak` kopyası yazılır; dosya bir gün bozulursa uygulama kendini ondan kurtarır. Ayrıca yanındaki `backups` klasöründe son 7 günün günlük kopyaları tutulur. **Ayarlar → Yedekleme** bu kopyaları listeler ve istediğini geri yükler; her şeyi dışa ya da içe aktarmak da oradan yapılır.

Uygulama kendi başına hiçbir ağ isteği yapmaz. İnternete giden tek şey tarayıcıda açtığın bağlantılar ve bir projenin README'sine gömülü `https` görselleridir.

## Geliştirme

Gerekenler: Windows ya da macOS üzerinde Node.js 22+ ve npm.

```bash
npm install
npm run dev         # anlık yenilemeli Electron uygulaması
npm run dev:web     # arayüzü tarayıcıda, uydurma örnek verilerle çalıştırır
npm test            # birim testleri (Vitest), tests/ klasöründe
npm run build       # release/ klasörüne Windows kurulum dosyası (Windows'ta)
npm run build:mac   # release/ klasörüne macOS disk görüntüleri (macOS'ta)
npm run build:store # release/ klasörüne Microsoft Store (MSIX) paketi
```

| Yol | İçinde ne var |
| --- | --- |
| `src/main/` | Electron ana süreci: pencere, tepsi, IPC, veri dosyası, git, proje algılama (`detect.js`) |
| `src/preload/` | Arayüzün kullanabildiği köprü (`window.api`) |
| `src/renderer/src/` | React arayüzü; çeviriler `locales/` klasöründe |
| `scripts/` | İkon üretimi, README ekran görüntüleri ve paketlenmiş uygulamayı deneyen `smoke.mjs` |

**Dil eklemek**: `src/renderer/src/locales/en.js` dosyasını kopyala, değerleri çevir ve dosyayı `src/renderer/src/lib/i18n.js` içinde kaydet.

**Ekran görüntüleri**: `npm run dev:web` çalışırken `npm run screenshots` komutunu çalıştır. Görüntüler `src/renderer/src/lib/mockApi.js` içindeki uydurma örnek verilerden üretilir.

`npm run build` sırasında `winCodeSign` açılırken "cannot create symbolic link" hatası alırsan Windows Geliştirici Modu'nu aç (ya da terminali yönetici olarak çalıştır) ve tekrar dene. GitHub Actions'taki sürüm derlemeleri bu soruna takılmaz.

### Sürüm yayımlama

Bir sürüm etiketi göndermek, Windows kurulum dosyasını ve macOS disk görüntülerini GitHub Actions'ta derler, iki uygulamanın da açılıp çalıştığını dener ve bir GitHub sürümüne ekler:

```bash
npm version minor      # ya da patch / major: package.json'ı yükseltir ve etiketi oluşturur
git push --follow-tags
```

[vdnp/homebrew-tap](https://github.com/vdnp/homebrew-tap) deposundaki Homebrew tarifi yeni sürümü bir gün içinde kendiliğinden alır. Hemen güncellemek için: `gh workflow run update.yml -R vdnp/homebrew-tap`.

## Lisans

[MIT](LICENSE)
