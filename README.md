# Arabic Speed Racer — Classroom Edition 2.0

Naik taraf ini mengekalkan **RaceState, physics, career, 100 soalan, Nitro, upgrade dan progression asal**, dengan lapisan visual 3D serta multiplayer kelas baharu.

## Mula bermain

### Solo — terus buka, tanpa internet

Buka **`Arabic-Speed-Racer.html`** dalam browser moden. Pilih **PLAY → trek → set soalan → START RACE**. Fail tunggal merangkumi kod 3D, fon dan semua soalan. Jika WebGL2 tidak tersedia, renderer Canvas asal digunakan.

### Kelas — satu hos, 2–10 telefon

Dalam folder projek:

```sh
npm install
npm start
```

1. Buka **http://localhost:3000** pada komputer hos / projector.
2. Pilih **PLAY**, trek, suasana dan set soalan, kemudian **HOST A CLASSROOM**.
3. Sambungkan telefon dan hos pada **Wi-Fi yang sama**.
4. Pelajar imbas QR atau buka alamat rangkaian yang dipaparkan, pilih **JOIN A RACE** dan masukkan kod bilik.
5. Setiap pelajar memasukkan nama. Hos menekan **START CLASSROOM RACE** apabila grid bersedia.

Hos ialah penonton: kesemua **10 slot boleh digunakan oleh 10 telefon**. Solo masih menyediakan seorang manusia dengan sehingga sembilan bot. Tiada login, database atau perkhidmatan cloud. Bilik disimpan dalam memori pelayan Node dan hilang apabila pelayan dihentikan. Selepas pemasangan awal, multiplayer LAN tidak memerlukan internet.

Jika QR tidak boleh dibuka, gunakan alamat IPv4 Wi-Fi hos yang dicetak oleh `npm start`. Sesetengah Wi-Fi tetamu/sekolah menyekat komunikasi antara peranti; gunakan rangkaian yang membenarkannya. `localhost` pada telefon merujuk kepada telefon itu sendiri. Port boleh ditukar dengan `PORT=3001 npm start`.

## Kawalan

| Fungsi | Solo desktop | Telefon kelas |
| --- | --- | --- |
| Accelerate | W / ↑, atau Settings → Auto accelerate | Automatik |
| Steering | A / ← dan D / → | LEFT / RIGHT |
| Brake | S / ↓ | BRAKE |
| Nitro | Space | NITRO |
| Drift | Shift + steering | DRIFT + LEFT / RIGHT |
| Jawapan | 1–4 atau klik | Sentuh pilihan |
| Pause | Esc | Race kelas terus berjalan |

Gunakan landscape pada telefon. Steering assist membantu ketika soalan. Input dilepaskan apabila pointer dibatalkan, tab kehilangan fokus atau sambungan terputus.

## Naik taraf

- **Emerald–gold:** menu sinematik, motif geometri Arab, fon gaming / Amiri tempatan, hover / press feedback, meter dan counters beranimasi.
- **3D original:** kereta daripada geometri sendiri, cat reflektif, headlight glow, showroom drag / arrow rotation, bandar, tanda Arab, lampu, trafik latar, palm trees, gerbang, jambatan, rangka terowong, ramp dan finish gate. Desert Highway mempunyai bukit pasir; University Road mempunyai kampus rendah.
- **Kamera:** starting grid, chase camera, speed-based FOV, Nitro FOV / exhaust, drift offset, jump tracking dan finish orbit.
- **DAY / SUNSET / NIGHT:** dipilih sebelum race; malam menggunakan pencahayaan hijau, tingkap bandar dan aksen emas.
- **HUD:** position, lap, speed, Nitro, Arabic Score, minimap dan ranking beranimasi.
- **Cabaran Arab:** RTL besar, checkpoint transition, jawapan sentuh, 10 saat dan feedback. Solusi untuk cubaan salah muncul selepas tempoh menjawab.
- **Carian Arab:** mengabaikan baris dan tatweel; “الوضوء” boleh menemui teks berbaris.
- **Multiplayer:** kod 6 aksara, QR tempatan, 10 pemain telefon, host view, reconnect serta score / question clock yang kekal.
- **Keputusan:** seorang pemain tamat tanpa menghentikan yang lain; selepas semua tamat / DNF, podium dan leaderboard penuh muncul. Telefon menerima coins dan XP tanpa ganjaran berulang ketika reconnect.
- **Audio sintesis original:** menu, countdown, enjin, drift, Nitro, collision, jump, soalan, jawapan, finish dan podium. Tiada muzik / sampel rakaman pihak ketiga.
- **Aksesibiliti:** fokus papan kekunci, label kawalan, RTL, reduced motion dan tetapan audio / particles.

## Bank soalan dan kereta

100 soalan pengguna telah disemak tatabahasa, ejaan, baris dan kejelasan ayat; lihat [rekod semakan](docs/arabic-language-review.md). Teks aktif berada dalam `content/question-bank-reviewed.txt`. Soalan dibahagikan kepada 10 permainan × 10 soalan, mengikut susunan asal, dengan topik الإيمان، الوضوء، الغسل، الصلاة. Set boleh dipilih di setup dan ditapis dalam bank. Khat Arab menggunakan **Amiri** terbenam untuk penggunaan offline. Career lama diarkibkan secara tempatan; coins, XP dan upgrade dikekalkan.

Setiap pelumba mendapat satu daripada 10 warna berbeza. Warna kelas kekal selepas reconnect dan rematch. Lima model mempunyai bentuk 3D berbeza: wedge, track coupe, touring GT, rally hatch dan hypercar. Arah kiri/kanan 3D kini sepadan dengan butang dan papan kekunci.

## Racing dan markah

- 2 laps, 10 checkpoint soalan, 4 ramp, sehingga 10 pelumba.
- Race terus berjalan semasa menjawab; setiap soalan mempunyai 10 saat.
- Betul: **+100 Arabic points, +28 Nitro, +25 XP, +20 coins** dan boost sementara.
- Salah / timeout: 13% speed penalty, tanpa ganjaran jawapan.
- Finish order menentukan kedudukan; Bahasa Arab tidak menggantikan finish time.
- **Race score:** 100 untuk tempat pertama, menurun secara linear hingga 60 untuk tempat terakhir yang tamat. DNF = 0.
- **Arabic accuracy:** betul ÷ jumlah cubaan × 100.
- **Overall:** 70% race score + 30% Arabic accuracy, satu perpuluhan. Jadual kekal mengikut finish order.
- Had race 6 minit. Pelumba belum tamat ditandakan DNF; DNF telefon menerima 0 coins / XP.
- Career: 10 tahap, 5 kereta, upgrade speed / acceleration / handling / Nitro sehingga tahap 3.
- Coins, XP, career dan 30 rekod race terakhir berada dalam localStorage peranti. Bilik multiplayer berada dalam memori pelayan sahaja.

## Reconnect dan pengurusan kelas

Hos / telefon mencuba reconnect secara automatik dengan token sesi dalam sessionStorage. Refresh tab memulihkan pemain yang sama. Race authoritative terus berjalan di pelayan; steering assist mengambil alih ketika input tidak segar. Satu sambungan aktif dibenarkan bagi setiap token.

Hos boleh membuang **slot disconnected** ketika lobby untuk menerima pengganti. Selepas race lengkap, **NEW RACE · SAME GRID** kembali ke lobby. Bilik tanpa sambungan dibersihkan selepas 30 minit. Pelajar tidak boleh memulakan atau menetapkan semula race hos.

## Struktur projek

| Fail | Tanggungjawab |
| --- | --- |
| `Arabic-Speed-Racer.html` | Build solo lengkap, boleh dibuka offline |
| `dist/index.html` | Menu, solo HUD, showroom, hos, telefon, keputusan |
| `dist/styles.css` | Asas layout asal |
| `dist/premium.css` | Design system, RTL, responsive, animasi |
| `dist/finish.css` | Kemasan visual: panel, kad trek, bank soalan, garaj, keputusan dan kawalan telefon |
| `dist/js/data.js` | Kereta, trek, career, seeded RNG |
| `dist/js/questions.js` | 100 soalan / 4 topik / 10 permainan dan QuestionService |
| `dist/js/core.js` | Enjin asal, controllers, progression, scoring |
| `dist/js/renderer.js` | Canvas fallback dan asas audio |
| `src/scene.js` | Source Three.js: geometri, kamera, environment |
| `dist/js/scene.js` | Bundle 3D tempatan yang dijana |
| `dist/js/ui.js` | UI dan racing solo |
| `dist/js/polish.js` | Audio sintesis, counters, showroom, podium, loading |
| `dist/js/multiplayer.js` | WebSocket, host / phone UI, input, interpolation |
| `server.cjs` | HTTP, QR, bilik memori, authoritative simulation |
| `dist/fonts`, `dist/licenses` | Fon offline dan lesen |
| `tests/` | Ujian; screenshot di `tests/artifacts/` |

## Build dan ujian

```sh
npm run build
npm test
npm run test:browser
npm run test:offline
```

Build membundle Three.js tempatan dan menggabungkan HTML, CSS, JS serta fon ke fail standalone. Edit `src/scene.js`, kemudian build; jangan edit bundle `dist/js/scene.js` secara langsung.

Ujian browser menggunakan Chrome terpasang di macOS. Pada sistem lain, tetapkan `CHROME_PATH` atau pasang Chromium dengan `npx playwright install chromium`.

- **Enjin:** 15 kombinasi grid / difficulty, empat trek dengan 10 pelumba, soalan, collision, drift, Nitro, jump, persistence, finish order.
- **WebSocket:** 10 klien, bilik penuh, kawalan hos, soalan per pemain, scoring, delayed reveal, timeout, reconnect telefon / hos, independent finish, rematch, QR.
- **Offline:** fail standalone tanpa internet, fon terbenam, WebGL, suasana / trek berbeza, podium solo, tiada permintaan aset luar.
- **Browser:** WebGL sebenar, navigasi, garage / upgrade / rotation, carian Arab, solo race / pause / answer; hos + dua browser touch + lapan klien WebSocket; reconnect / refresh, podium, reward deduplication, responsive layout.

### Prestasi

Simulation kelas 60 Hz; snapshot 12 Hz; input telefon maksimum 20 Hz dengan heartbeat. Visual client menggunakan interpolation. Geometri kereta digabungkan mengikut material, jalan menggunakan instancing, pixel ratio dihadkan dan particles dibatasi. Pelayan menolak payload terlalu besar, input berlebihan, start tanpa hak hos dan jawapan pendua / tamat masa.

### Skop pengesahan

Chrome desktop dan emulasi touch diuji secara automatik. **Sesi bersama 10 telefon fizikal pada Wi-Fi sekolah masih perlu dibuat** untuk menilai GPU, router dan audio sebenar. Browser memerlukan interaksi pengguna sebelum membenarkan audio. Grafik ialah original stylized 3D arcade; Canvas asal ialah fallback.

Mod kelas direka untuk rangkaian tempatan. Tiada hosting awam, login atau database ditambah. Soalan juga tersedia untuk latihan; sistem ini bukan platform peperiksaan dengan anti-cheat.

## Kredit dependencies

- [Three.js](https://threejs.org/) — MIT, dibundle tempatan.
- [ws](https://github.com/websockets/ws) dan [node-qrcode](https://github.com/soldair/node-qrcode) — WebSocket dan QR pelayan tempatan.
- Barlow Condensed, Chakra Petch dan Amiri — SIL Open Font License, disimpan di `dist/licenses`.
- Geometri kereta, susunan bandar, UI dan audio sintesis dicipta untuk projek ini.
