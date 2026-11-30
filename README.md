# Akreva

Akreva adalah aplikasi web audit rekam medis. Data terstruktur (pasien, pengguna, dokter, aktivitas, dan profil RS) disimpan pada satu baris database Supabase; PDF disimpan pada bucket privat Supabase Storage. Keduanya diakses melalui Vercel Functions. Browser hanya menyimpan cache; login memakai cookie sesi `HttpOnly`.

## Menyiapkan database bersama

1. Buat project Supabase dan jalankan isi [`supabase.sql`](./supabase.sql) di **SQL Editor**.
2. Pada pengaturan project Vercel, tambahkan environment variables berikut untuk **Production**, **Preview**, dan **Development**:
   - `SUPABASE_URL`: URL project Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY`: service-role key Supabase. Simpan hanya sebagai environment variable server Vercel; jangan masukkan ke berkas frontend atau GitHub.
   - `AKREVA_SESSION_SECRET`: nilai acak rahasia minimal 32 karakter.
   - `AKREVA_ADMIN_USERNAME`: username administrator awal (misalnya `admin`).
   - `AKREVA_ADMIN_PASSWORD`: kata sandi administrator awal yang kuat dan unik.
   - `AKREVA_ADMIN_NAME`: nama yang ditampilkan untuk administrator awal (opsional; default `Administrator`).
3. Redeploy aplikasi Vercel setelah mengatur environment variables.
4. Masuk memakai username dan kata sandi administrator yang telah diset. Pada akses pertama, database bersama akan diinisialisasi. Jika browser tersebut sudah memiliki data `akreva_v2`, data lokal itu akan menjadi isi awal database bersama. Karena itu, lakukan inisialisasi dari browser yang menyimpan data yang ingin dipertahankan.
5. PDF lama yang hanya tersimpan di IndexedDB browser asal dipindahkan ke Storage bersama saat pengguna membuka pratinjaunya. Pastikan browser asal yang memiliki file lama masih tersedia dan masuk ke aplikasi untuk memindahkannya; file yang tidak lagi tersedia pada browser asal tidak dapat dipulihkan dari database.

Jangan gunakan lagi kata sandi lama `admin123`: sebelumnya kata sandi tersebut tertanam di kode publik. Akun administrator awal sekarang diambil dari environment Vercel. Akun lain yang sudah ada pada data lokal dapat tetap masuk setelah data akun mereka menjadi bagian dari database bersama.

## Keamanan dan operasi

- Tabel `akreva_state` tidak memberi akses langsung kepada peran `anon` atau `authenticated`. Hanya API server Vercel yang memakai service-role key.
- Jangan pernah menambahkan `SUPABASE_SERVICE_ROLE_KEY`, kata sandi admin, atau `AKREVA_SESSION_SECRET` ke HTML/JavaScript sisi browser.
- Login mempertahankan kolom username dan kata sandi, tetapi validasi dan sesi dilakukan server-side.
- Perubahan data dikirim ke database bersama. Jika perangkat lain telah menyimpan versi lebih baru, aplikasi menolak penyimpanan yang basi; muat ulang halaman untuk mengambil versi terbaru.
- Data rekam medis bersifat sensitif. Batasi akses ke project Supabase dan Vercel, gunakan kata sandi kuat, dan ikuti kebijakan privasi serta retensi data organisasi.
