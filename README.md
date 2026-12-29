# Pantau Hilal

Halaman ringan untuk memantau posisi hilal, tanggal Hijriah, dan ISS.

| Berkas | Isi |
|---|---|
| `index.html` | Tampilan, hisab hilal, tanggal, dan data ISS |
| `lib/hijriah.js` | Tabel awal bulan Hijriah 1447-1453 H. Tambah tahun baru di sini |
| `lib/bumi.js` | Bola bumi 3D, dimuat setelah panel data tampil |
| `lib/three.min.js` | three.js r160, hanya bagian yang dipakai (MIT) |
| `lib/astronomy.min.js` | Astronomy Engine 2.1.19 (MIT) |
| `assets/` | Tekstur bumi, awan, dan bulan |

## Sumber dan cara hitung

- Tanggal Hijriah: tabel di `lib/hijriah.js` (sumber tertulis di berkas itu).
- Posisi hilal: hisab tinggi dan elongasi bulan saat Maghrib per kota.
- ISS: [wheretheiss.at](https://wheretheiss.at).

Hasil hisab bersifat perkiraan.
