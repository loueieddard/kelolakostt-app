# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## KOSTNARA: Smart Boarding House & Financial Intelligence System

**Versi Dokumen:** 1.0  
**Mata Kuliah:** Pemodelan Keuangan dan Simulasi Bisnis (Gasal 2026/2027)  
**Target Keluaran:** Prototipe Web App Terintegrasi & Pendaftaran Hak Kekayaan Intelektual (HKI — Program Komputer)  
**Estimasi Waktu Pengerjaan:** 2 Minggu (Minggu ke-11 s.d. Minggu ke-13)  

---

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Pernyataan Masalah (*Problem Statement*)
Pengelolaan usaha rumah kos (*boarding house*) pada skala UMKM umumnya masih menghadapi tiga masalah mendasar:
1. **Distorsi Pencatatan Pendapatan (*Cash vs. Accrual Bias*):** Pemilik kos sering langsung mengakui pembayaran sewa tahunan/semesteran dan uang jaminan (*deposit*) sebagai pendapatan bulan berjalan, sehingga laporan laba rugi melonjak semu di awal dan merugi di bulan berikutnya.
2. **Kebutaan Profitabilitas per Unit (*Room-Level Unit Economics*):** Pemilik tidak melacak akumulasi biaya perbaikan (*maintenance*) spesifik per nomor kamar, sehingga tidak mengetahui kamar mana yang sebenarnya menggerus laba.
3. **Pengambilan Keputusan Berbasis *Feeling*:** Keputusan menaikkan tarif sewa, memberikan diskon promo, atau merenovasi kamar (dari Standar ke VIP/AC) dilakukan tanpa simulasi titik impas (*Break-Even Occupancy*) maupun perhitungan masa balik modal (*Payback Period*).

### 1.2 Solusi yang Diusulkan
**KOSTNARA** adalah aplikasi web sistem informasi akuntansi berbasis akrual (*accrual basis*) yang terintegrasi dengan simulator pemodelan keuangan (*what-if & capital budgeting sandbox*). Aplikasi ini dirancang tidak hanya untuk mencatat transaksi harian kos, tetapi juga mengotomatiskan jurnal akuntansi, menyusun laporan keuangan secara *real-time*, menilai kesehatan bisnis melalui algoritma **KOST-Index**, serta menyediakan laboratorium simulasi keputusan investasi sebelum pemilik mengeksekusi kebijakan bisnis.

### 1.3 Tujuan Proyek
* **Tujuan Akademik:** Menerapkan siklus akuntansi terkomputerisasi ($\text{Aset} = \text{Liabilitas} + \text{Ekuitas}$) dan pemodelan keuangan bisnis secara akurat.
* **Tujuan Inovasi (HKI):** Menghasilkan arsitektur perangkat lunak orisinal dengan formula komputasi kesehatan bisnis dan simulator keputusan terukur yang layak didaftarkan pada Hak Kekayaan Intelektual (HKI).

---

## 2. Target Pengguna (*User Persona*)

| Persona | Peran | Kebutuhan Utama |
| :--- | :--- | :--- |
| **Pemilik Kos (*Owner*)** | Pengambil keputusan utama & pengelola keuangan | Memantau tingkat hunian, arus kas aktual, profitabilitas per kamar, skor kesehatan bisnis, dan melakukan simulasi tarif/renovasi. |
| **Dosen & Asisten Lab** | Evaluator & Kurator HKI | Menguji validitas jurnal otomatis, keseimbangan Neraca (*Balance Sheet*), akurasi rumus simulasi keuangan, serta orisinalitas kode. |

---

## 3. Arsitektur Akuntansi & Pemodelan Keuangan

### 3.1 Daftar Akun (*Chart of Accounts / CoA*)
Sistem menggunakan kode akun standar berikut untuk menggerakkan mesin jurnal otomatis:

| Kode Akun | Nama Akun | Klasifikasi | Saldo Normal |
| :---: | :--- | :--- | :---: |
| `101` | Kas | Aset Lancar | Debit |
| `102` | Piutang Sewa Penghuni | Aset Lancar | Debit |
| `103` | Bangunan & Furnitur Kos | Aset Tetap | Debit |
| `104` | Akumulasi Penyusutan Aset Kos | Kontra Aset Tetap | Kredit |
| `201` | Utang Deposit Penghuni | Liabilitas Jangka Pendek | Kredit |
| `202` | Pendapatan Sewa Diterima di Muka | Liabilitas Jangka Pendek | Kredit |
| `301` | Modal Pemilik | Ekuitas | Kredit |
| `302` | Prive | Kontra Ekuitas | Debit |
| `401` | Pendapatan Sewa Kamar | Pendapatan | Kredit |
| `402` | Pendapatan Denda & Utilitas | Pendapatan | Kredit |
| `501` | Beban Listrik, Air & Internet | Beban Operasional | Debit |
| `502` | Beban Perbaikan & Maintenance Kamar | Beban Operasional | Debit |
| `503` | Beban Kebersihan & Operasional | Beban Operasional | Debit |
| `504` | Beban Penyusutan Aset Kos | Beban Non-Kas | Debit |

### 3.2 Aturan Jurnal Otomatis (*Rule-Based Accounting Engine*)
Setiap aktivitas operasional wajib menghasilkan ayat jurnal berpasangan ($\sum \text{Debit} = \sum \text{Kredit}$):
1. **Penerimaan Sewa Bulanan (1 Bulan):** Debit `101 Kas` / Kredit `401 Pendapatan Sewa Kamar`.
2. **Penerimaan Sewa Dibayar di Muka (>1 Bulan, misal 6 atau 12 bulan):** Debit `101 Kas` / Kredit `202 Pendapatan Sewa Diterima di Muka`.
3. **Penerimaan Uang Jaminan (*Deposit*):** Debit `101 Kas` / Kredit `201 Utang Deposit Penghuni`.
4. **Pengembalian Deposit (Check-Out tanpa kerusakan):** Debit `201 Utang Deposit Penghuni` / Kredit `101 Kas`.
5. **Pengembalian Deposit dengan Potongan Kerusakan:** Debit `201 Utang Deposit Penghuni` / Kredit `101 Kas` (sisa dikembalikan) & Kredit `402 Pendapatan Denda & Utilitas` (potongan kerusakan).
6. **Pembayaran Biaya Perbaikan Kamar:** Debit `502 Beban Perbaikan & Maintenance Kamar` / Kredit `101 Kas` (terikat pada `Room_ID`).
7. **Proses Tutup Buku & Amortisasi Bulanan:**
   * Mengakui 1 bulan sewa di muka: Debit `202 Pendapatan Sewa Diterima di Muka` / Kredit `401 Pendapatan Sewa Kamar`.
   * Mencatat penyusutan bulanan: Debit `504 Beban Penyusutan Aset Kos` / Kredit `104 Akumulasi Penyusutan Aset Kos`.

### 3.3 Algoritma Kesehatan Bisnis (`KOST-Index`)
Skor kesehatan kos dihitung pada skala `0–100` dengan bobot transparan:
$$\text{KOST-Index} = (0.30 \times S_{\text{okupansi}}) + (0.25 \times S_{\text{bayar}}) + (0.25 \times S_{\text{efisiensi}}) + (0.20 \times S_{\text{maintenance}})$$

* **$S_{\text{okupansi}}$ (Bobot 30%):** $\frac{\text{Kamar Terisi}}{\text{Total Kamar}} \times 100$
* **$S_{\text{bayar}}$ (Bobot 25%):** $\frac{\text{Penghuni Lunas Tepat Waktu}}{\text{Total Penghuni Aktif}} \times 100$
* **$S_{\text{efisiensi}}$ (Bobot 25%):** $\max\left(0, 100 - \left(\frac{\text{Total Beban Operasional}}{\text{Total Pendapatan}} \times 100\right)\right)$
* **$S_{\text{maintenance}}$ (Bobot 20%):** $\max\left(0, 100 - \left(\frac{\text{Biaya Perbaikan Bulanan}}{\text{Total Pendapatan}} \times 200\right)\right)$

---

## 4. Spesifikasi Fitur Fungsional (*Functional Requirements*)

### 4.1 Header Global & Kontrol Demo
* **Indikator Integritas Neraca:** *Badge* status *real-time* di bilah atas yang menampilkan **`NERACA SEIMBANG (BALANCE)`** (hijau) apabila $\text{Total Aset} = \text{Total Liabilitas} + \text{Ekuitas}$, dan peringatan merah apabila terjadi selisih.
* **Kontrol Data Demo:** Tombol **`Isi Data Dummy 10 Kamar`** (mengisi transaksi realistis 1 bulan penuh beserta aset dan jurnal penyesuaian) serta tombol **`Reset Data`**.

### 4.2 Modul 1: Smart Dashboard & KOST-Index (`DashboardPage`)
* **KPI Cards:** Menampilkan Tingkat Okupansi (%), Saldo Kas Aktual, Laba Bersih Bulan Berjalan, dan Kamar dengan Biaya Perbaikan Tertinggi.
* **Visualisasi KOST-Index:** Grafik *gauge* skor `0–100` lengkap dengan rincian skor per komponen.
* **Owner Decision Center:** Panel rekomendasi otomatis berbasis aturan (*rule-based alerts*), misalnya peringatan evaluasi kamar apabila biaya perbaikan melebihi 30% dari tarif sewa kamar tersebut.

### 4.3 Modul 2: Operasional Kamar, Penghuni & Tagihan Akrual (`OperationsPage`)
* **Peta Grid 10 Kamar:** Visualisasi status kamar (Terisi/Kosong), tipe (Standar/VIP), tarif bulanan, dan akumulasi biaya perbaikan per kamar (*Room Unit Economics*).
* **Form Check-In & Pembayaran Sewa:** Mendukung pilihan termin pembayaran (1 bulan, 6 bulan, 12 bulan) serta input uang deposit dengan pratinjau jurnal otomatis.
* **Form Check-Out & Rekonsiliasi Deposit:** Kalkulator pengembalian deposit bersih setelah dikurangi biaya perbaikan/tunggakan.
* **Form Pengeluaran & *Fair Bill Calculator*:** Pencatatan biaya perbaikan yang terikat ke nomor kamar serta pembagi otomatis tagihan listrik/air/internet bersama kepada seluruh penghuni aktif.

### 4.4 Modul 3: Pusat Akuntansi & Tutup Buku (`AccountingPage`)
* **Eksekusi Tutup Buku Bulanan:** Satu tombol untuk memproses amortisasi pendapatan sewa diterima di muka dan pencatatan beban penyusutan aset tetap.
* **Laporan Keuangan Terintegrasi:**
  1. Jurnal Umum Otomatis (kronologis Debit/Kredit).
  2. Laporan Laba Rugi (*Income Statement*).
  3. Laporan Perubahan Ekuitas (*Statement of Owner's Equity*).
  4. Neraca (*Balance Sheet*) dua kolom yang saling mengunci.

### 4.5 Modul 4: Lab Simulator KOSTNARA (`SimulatorPage`)
Mengambil data aktual dari `KostContext` sebagai *baseline* tanpa mengubah data transaksi asli:
1. **Simulator Elastisitas Tarif & *Break-Even Occupancy*:**
   * *Slider* penyesuaian tarif sewa (`-20%` s.d. `+40%`), jumlah kamar terisi (`0` s.d. `10`), dan kenaikan biaya utilitas (`0%` s.d. `+50%`).
   * Grafik garis titik impas (*Break-Even Occupancy*) dan notifikasi batas toleransi penurunan penghuni saat tarif dinaikkan.
2. **Simulator Upgrade & Renovasi Kamar (*Capital Budgeting*):**
   * Input jumlah kamar yang di-upgrade (Standar $\rightarrow$ AC/VIP), biaya renovasi/AC per kamar, kenaikan tarif sewa, dan kenaikan beban listrik bulanan.
   * Output *real-time*: Tambahan laba bersih bulanan, *Payback Period* (bulan balik modal), dan ROI tahunan (%).
3. **Simulator *Stress-Test* Arus Kas 6 Bulan:**
   * *Slider* skenario krisis okupansi (misal libur semester) dan input rencana pengeluaran modal mendadak untuk memproyeksikan saldo kas bulan ke-1 hingga bulan ke-6 (*Cash Runway*).

---

## 5. Spesifikasi Teknis (*Tech Stack*)

* **Lingkungan Pengembangan:** Google Antigravity (Agentic IDE).
* **Framework Frontend:** React 18+ (Vite).
* **Styling & Ikon:** Tailwind CSS & `lucide-react`.
* **Visualisasi Data:** `recharts` (LineChart, AreaChart, BarChart).
* **Penyimpanan Data:** Browser `localStorage` (persisten tanpa ketergantungan server eksternal sehingga aman untuk demo *offline* maupun *online*).
* **Deployment & Hosting:** GitHub Repository + Netlify / Vercel.

---

## 6. Lini Masa Pengerjaan & Pembagian Peran Tim (2 Minggu)

### 6.1 Jadwal Eksekusi
* **Hari 1–2 (Perancangan & Validasi Rumus):** Finalisasi CoA, pengujian *dummy data* 10 kamar di Excel untuk memverifikasi saldo Neraca dan rumus *KOST-Index*.
* **Hari 3–6 (Pembangunan Modul Inti):** Eksekusi Prompt Tahap 1 di Antigravity (`DashboardPage`, `OperationsPage`, `AccountingPage`, dan `KostContext`).
* **Hari 7–10 (Pembangunan Lab Simulator):** Eksekusi Prompt Tahap 2 di Antigravity (`SimulatorPage` dengan grafik interaktif Recharts).
* **Hari 11–12 (Audit & *Stress-Testing*):** Pengujian skenario ekstrem (division by zero, check-out dengan denda, tutup buku berulang) dan *deployment* ke Netlify.
* **Hari 13–14 (Finalisasi HKI & Gladi Presentasi):** Penyusunan dokumen deskripsi ciptaan program komputer (`README.md`) dan latihan demo presentasi Minggu ke-13.

### 6.2 Pembagian Tugas Kelompok (5 Mahasiswa)
1. **Lead Akuntansi & Pemodelan:** Merancang aturan jurnal akrual, memverifikasi keseimbangan Neraca, dan menguji rumus BEP serta *Payback Period*.
2. **Lead Frontend & Agentic Coding:** Mengoperasikan Google Antigravity, mengeksekusi *prompt* bertahap, dan memastikan UI responsif.
3. **Data & QA Tester:** Menyusun skenario *dummy data* 10 kamar yang realistis dan menguji potensi *bug* pada setiap tombol transaksi.
4. **Dokumentasi HKI & Sistem:** Menyusun diagram alur sistem, spesifikasi formula *KOST-Index*, dan berkas pendaftaran HKI Program Komputer.
5. **Presenter & Demo Specialist:** Menyusun alur cerita (*storytelling*) presentasi Minggu ke-13 yang menghubungkan masalah bisnis kos dengan solusi di KOSTNARA.

---

## 7. Kriteria Keberhasilan (*Acceptance Criteria*)

Aplikasi dinyatakan selesai dan siap dipresentasikan apabila memenuhi seluruh kriteria berikut:
- [ ] Setiap input transaksi (Check-in bulanan, Check-in tahunan, Deposit, Pengeluaran kamar, dan Tutup Buku) otomatis tercatat di Jurnal Umum dengan posisi $\sum \text{Debit} = \sum \text{Kredit}$.
- [ ] Indikator status Neraca selalu menunjukkan **SEIMBANG (Selisih Rp 0)** pada seluruh skenario pengujian.
- [ ] Perubahan *slider* pada Lab Simulator langsung memperbarui grafik dan angka proyeksi tanpa mengubah saldo asli di Laporan Keuangan.
- [ ] Aplikasi berhasil di-*build* (`npm run build`) tanpa *error* dan dapat diakses melalui tautan publik (Netlify/Vercel) saat demonstrasi kelas.