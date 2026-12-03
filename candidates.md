# Best Racing Game — Kandidat Konsep

Kompetisi: best-racing-game-20261202-2000 ($100, gratis, top-down 2D canvas racer).
Juri menilai dari screenshot + outline source. Kriteria terpenting: game balap
lengkap yang terbaca dari satu screenshot (track dikenali, mobil di atasnya,
lap counter, speed readout, garis finish bermakna).

## Kandidat

### 1. Ember Loop — Sunset Desert Circuit (DIPILIH)
Top-down 2D, sirkuit tertutup bentuk "paperclip berlekuk" dengan hairpin dalam
dan S-curve, di gurun senja (aspal gelap vs pasir oranye kontras tinggi).
5 mobil (1 pemain + 4 AI), 3 lap, countdown start, nitro boost pad di straight,
drift dengan asap + bekas ban, minimap bentuk sirkuit, HUD lap/posisi/kecepatan.
Alasan pilih: kontras warna paling terbaca di screenshot kecil; bentuk track
unik dan mudah diingat; semua kriteria juri terpenuhi langsung (finish line
jelas, lap + speed besar di HUD, drift terbaca visual).

### 2. Neon Harbor GP — Night Neon Circuit
Sirkuit malam bentuk jangkar pelabuhan, garis neon cyan/magenta, mobil glow.
Menarik tapi risiko: kontras neon di screenshot kecil bisa berbenturan dengan
HUD, dan track gelap membuat mobil sulit dibedakan siluetnya.

### 3. Pine Ridge Rally — Dirt / Gravel Rally
Track tanah berliku di hutan pinus, permukaan gravel memperlambat, lompatan.
Suasana bagus tapi palet hijau-coklat rendah kontras; garis finish dan
batas track kurang tegas di screenshot kecil.

### 4. Cloudbank Skyway — Floating Sky Track
Sirkuit melayang di atas awan, bentuk angka "8", jatuh = respawn.
Original, tapi langit biru + track putih berisiko terlihat kosong, dan
mekanik jatuh menambah kompleksitas tanpa menambah skor kriteria 1.

### 5. Old Town Sprint — Street Circuit
Sirkuit jalanan kota bentuk persegi berbelok tajam, gedung di sekeliling.
Banyak detail kota bisa mengacaukan pembacaan track di screenshot kecil;
bangunan menutupi jalan dari sudut top-down.

## Keputusan
Bangun kandidat 1, "Ember Loop". Nama game: **Ember Loop — Sunset Grand Prix**.
Mobil dibedakan warna + siluet (wedge / GT panjang / hatch boxy / muscle lebar /
kart kompak). Track: loop tertutup via Catmull-Rom, lebar 110px, 3 lap,
checkpoint tiap kuarter, 2 boost pad, rumput/pasir luar track memperlambat.
Kamera north-up mengikuti mobil pemain; minimap menampilkan bentuk sirkuit penuh.
Suara synth WebAudio sendiri (mesin, skid, beep countdown, jingle finish).
Staging deterministik: ?shot=start|play|end&seed=N.
