# Panduan Online: Vercel + Supabase + GitHub

Hasil akhirnya adalah web `https://nama-anda.vercel.app`. Anggota cukup login dengan username dan password, tanpa perlu akun claude.ai.

## Isi folder `vercel`

| File | Fungsi | Ikut ke GitHub? |
|---|---|---|
| `index.html` | Halaman aplikasi | Ya |
| `adapter.js` | Penghubung aplikasi ke Supabase | Ya |
| `config.js` | Alamat dan anon key Supabase (diisi di Langkah 2) | Ya |
| `vercel.json`, `.vercelignore` | Pengaturan Vercel | Ya |
| `supabase/01_schema.sql` | Tabel dan aturan hak akses | Ya |
| `supabase/02_data.sql` | Data lama: 31 transaksi, anggaran, target, tahun | **Tidak** (data pribadi) |
| `scripts/akun.json`, `scripts/buat-akun.mjs` | Membuat 9 akun lama sekaligus | `akun.json` **tidak** |

---

## Langkah 1. Buat project Supabase

1. Buka **supabase.com**, lalu login (bisa pakai GitHub) dan klik **New project**.
2. Isi nama (misalnya `tabungan-uhamka`), buat **Database Password** lalu simpan, dan pilih region **Southeast Asia (Singapore)**.
3. Tunggu sekitar 2 menit sampai project siap.

## Langkah 2. Isi `config.js`

1. Di Supabase, buka **Project Settings → API**.
2. Salin **Project URL** dan **anon public key** ke `config.js`:
   ```js
   SUPABASE_URL: "https://abcdxyz.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```
3. **Jangan** pakai key `service_role` di sini. Key itu rahasia.

## Langkah 3. Matikan konfirmasi email

Di Supabase, buka **Authentication → Sign In / Providers → Email**, matikan **Confirm email**, lalu **Save**.
Ini perlu karena login memakai username, dan email di balik username tidak pernah dikirimi surat.

## Langkah 4. Buat tabel dan aturan akses

1. Buka **SQL Editor → New query**.
2. Tempel seluruh isi `supabase/01_schema.sql`, lalu klik **Run**. Hasilnya harus *Success*.
3. Buat query baru, tempel isi `supabase/02_data.sql`, lalu **Run**. Data lama akan masuk.
4. Jika Anda sudah pernah menjalankan `01_schema.sql` versi lama (sebelum ada menu Dokumentasi), jalankan juga `supabase/03_tambah_dokumentasi.sql`.

## Langkah 5. Buat akun anggota

Pilih salah satu:

**A. Otomatis (9 akun lama sekaligus).** Butuh Node.js. Jalankan di PowerShell dari folder `vercel`:

```powershell
$env:SUPABASE_URL="https://abcdxyz.supabase.co"
```
```powershell
$env:SERVICE_ROLE_KEY="isi-service-role-key"
```
```powershell
$env:PASSWORD_AWAL="isi-password-awal"
```
```powershell
node scripts/buat-akun.mjs
```

Semua akun (superadmin, bendahara, harfan, sugi, kahfi, febrian, iduy, azhar, hesti) dibuat dengan peran dan keluarga yang sama seperti sekarang. Password-nya memakai `PASSWORD_AWAL`, dan Superadmin bisa melihat atau menggantinya di menu **Pengguna**.

**B. Manual.** Lewati langkah ini. Saat web pertama kali dibuka, akan muncul layar **Buat akun Superadmin**. Setelah itu, buat akun lain di menu **Pengguna**.

## Langkah 6. Upload ke GitHub

1. Di **github.com**, klik **New repository**, beri nama `tabungan-uhamka`, dan pilih **Private**.
2. Di PowerShell, dari folder `vercel`, jalankan satu per satu:

```powershell
git init
```
```powershell
git add .
```
```powershell
git commit -m "Aplikasi tabungan keluarga"
```
```powershell
git branch -M main
```
```powershell
git remote add origin https://github.com/USERNAME-ANDA/tabungan-uhamka.git
```
```powershell
git push -u origin main
```

`.gitignore` sudah mencegah file data pribadi ikut ter-upload.

## Langkah 7. Hubungkan ke Vercel

1. Buka **vercel.com**, lalu login dengan **GitHub**.
2. Klik **Add New → Project** dan pilih repository `tabungan-uhamka`, lalu **Import**.
3. Framework Preset: **Other**. Build Command dan Output Directory **dikosongkan**.
4. Klik **Deploy**. Dalam sekitar 30 detik akan muncul link `https://tabungan-uhamka.vercel.app`.

Setiap kali Anda `git push`, Vercel otomatis memperbarui web.

## Langkah 8. Coba

1. Buka link Vercel, lalu login sebagai superadmin.
2. Cek Dashboard. Totalnya harus **Rp6.700.000**, sama dengan versi sekarang.
3. Login sebagai anggota di jendela Incognito. Pastikan anggota bisa input setoran keluarganya sendiri tetapi **tidak** bisa mengedit atau menghapus.

---

## Hak akses (dijaga server, tidak bisa diakali)

| Peran | Transaksi | Anggaran | Target/Tahun | Akun |
|---|---|---|---|---|
| Superadmin | Tambah, lihat, ubah, hapus | Tambah, ubah, hapus | Ubah | Kelola, lihat password |
| Bendahara | Tambah, lihat | Tambah, ubah, hapus | Lihat | – |
| Anggota | Tambah (keluarganya sendiri), lihat | Lihat | Lihat | Ganti password sendiri |
| Hanya lihat | Lihat | Lihat | Lihat | Ganti password sendiri |

## Mengubah tampilan nanti

Ubah `online/index.html` (versi claude.ai), lalu jalankan dari folder `tabungan_keluarga`:

```powershell
python vercel/scripts/build.py
```

Setelah itu `git add`, `git commit`, dan `git push`.

## Catatan

- **Salinan password** untuk superadmin disimpan di tabel `sandi_salinan` dan hanya bisa dibaca superadmin. Ini sesuai permintaan, tapi artinya siapa pun yang memegang akun superadmin atau akses dashboard Supabase bisa melihat password anggota. Jaga akun tersebut baik-baik.
- **Bukti transfer lama** dari Google Form tetap berupa link Google Drive. Bukti yang diupload di versi claude.ai tidak ikut pindah.
- **Menghapus akun** di menu Pengguna mencabut aksesnya. Untuk menghapus total, buka Supabase **Authentication → Users**, lalu hapus user tersebut.
- **Paket gratis Supabase**: project yang tidak dipakai selama 7 hari akan dijeda. Buka dashboard Supabase untuk menyalakannya kembali.
