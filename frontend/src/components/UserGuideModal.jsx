import React, { useEffect } from 'react';
import {
  X,
  Printer,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  HardDrive,
  Home,
  Receipt,
  MessageSquareMore,
  LogOut,
  Landmark,
  SlidersHorizontal,
} from 'lucide-react';
import IconBadge from './IconBadge';

const TOC_ITEMS = [
  { id: 'guide-cover', label: 'Sampul' },
  { id: 'guide-bab-1', label: '1. Profil & Kamar' },
  { id: 'guide-bab-2', label: '2. Masuk & Kuitansi' },
  { id: 'guide-bab-3', label: '3. Denda & WA 3 Level' },
  { id: 'guide-bab-4', label: '4. Checkout & Deposit' },
  { id: 'guide-bab-5', label: '5. 5 Kantong Uang' },
  { id: 'guide-bab-6', label: '6. Simulasi & Tutup Buku' },
];

export default function UserGuideModal({ onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handlePrintPdf = () => {
    window.print();
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-[2px] sm:p-5 print:static print:block print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="userGuideModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0">
        {/* Top Action Bar (Hidden when Printing PDF) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-3">
            <IconBadge icon={BookOpen} tone="finance" size="sm" />
            <div>
              <span className="ramp-caption text-[#6d6c6b]">
                DOKUMEN RESMI · SIAP LAMPIRAN HKI (DJKI)
              </span>
              <h2 id="userGuideModalTitle" className="text-[18px] leading-[1.25] text-[#0c0a08]">
                Buku Panduan Pengguna KELOLAKOSTT (PDF Ready)
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
            >
              <Printer strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
              Unduh / Simpan sebagai PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] transition-colors hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
              aria-label="Tutup panduan pengguna"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Quick Jump TOC Strip (Hidden when Printing PDF) */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e5e7eb] bg-[#ffffff] px-5 py-2.5 print:hidden">
          {TOC_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="min-h-[36px] shrink-0 rounded-[6px] border border-[#e5e7eb] bg-[#f4f2f0] px-2.5 text-[12px] text-[#0c0a08] transition-colors hover:border-[#0c0a08]"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Scrollable Manual Content (Prints cleanly on A4 white paper) */}
        <article className="flex-1 overflow-y-auto bg-[#ffffff] p-6 text-[#0c0a08] sm:p-10 print:overflow-visible print:p-0">
          {/* ================================================================
              HALAMAN SAMPUL (COVER DOKUMEN PDF — Page Break After)
             ================================================================ */}
          <section
            id="guide-cover"
            className="print-page-break-after flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#f4f2f0] p-8 sm:p-10 print:min-h-[250mm] print:rounded-none print:border-2 print:border-[#0c0a08] print:bg-white print:p-10"
          >
            <div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5 print:border-slate-900">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#1a1919] text-[24px] text-[#e4f222] print:border print:border-slate-900 print:bg-slate-900">
                    K
                  </span>
                  <div>
                    <span className="block font-display text-xl font-extrabold tracking-tight text-slate-900">
                      KELOLAKOSTT
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0c0a08] print:text-slate-700">
                      Panduan Resmi Pengguna • Versi v1.0
                    </span>
                  </div>
                </div>
                <span className="rounded-[6px] bg-[#e4f222] px-3 py-1 text-[12px] text-[#0c0a08] print:border print:border-slate-800 print:bg-white print:text-slate-900">
                  DOKUMEN MANUAL v1.0
                </span>
              </div>

              <div className="mt-10 sm:mt-14">
                <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#0c0a08] print:text-slate-700">
                  MANUAL OPERASIONAL &amp; PENGELOLAAN KEUANGAN
                </span>
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">
                  BUKU PANDUAN PENGGUNAAN APLIKASI KELOLAKOSTT
                </h1>
                <p className="mt-3 text-lg font-medium text-slate-600">
                  Sistem Manajemen Operasional &amp; Keuangan Bisnis Rumah Kos
                </p>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Panduan langkah demi langkah dengan bahasa sehari-hari untuk membantu pemilik dan
                  pengelola rumah kos mencatat penghuni, menagih sewa tepat waktu, menjaga uang
                  deposit tetap aman, memisahkan 5 kantong kas usaha, dan menghitung balik modal
                  renovasi kamar tanpa perlu latar belakang akuntansi.
                </p>
              </div>

              {/* Kotak Keterangan Client-Side & Local Storage */}
              <div className="mt-8 rounded-2xl border border-[#e5e7eb] bg-[#ffffff] p-5 print:rounded-lg print:border-slate-800 print:bg-white">
                <div className="flex items-start gap-3">
                  <HardDrive
                    strokeWidth={2.2}
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#0c0a08] print:text-slate-900"
                  />
                  <div className="text-xs leading-relaxed text-slate-700">
                    <p className="font-display text-sm font-bold text-slate-900">
                      Informasi Teknis &amp; Penyimpanan Data Aplikasi (Client-Side)
                    </p>
                    <p className="mt-1">
                      Aplikasi <strong>KELOLAKOSTT v1.0</strong> berjalan sepenuhnya secara{' '}
                      <strong>client-side</strong> langsung di peramban (browser) Anda menggunakan
                      penyimpanan lokal (<strong>localStorage</strong>). Seluruh data kamar,
                      penghuni, catatan kas, kuitansi, dan laporan keuangan tersimpan aman di
                      perangkat Anda sendiri tanpa memerlukan server eksternal atau biaya langganan
                      bulanan.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Daftar Isi Ringkas pada Sampul */}
            <div className="mt-10 border-t border-slate-200 pt-6 print:border-slate-900">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                DAFTAR ISI PANDUAN (6 BAGIAN PRAKTIS)
              </span>
              <div className="mt-3 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                <div><strong>Bagian 1:</strong> Persiapan Awal (Setup Profil &amp; Kamar Kos)</div>
                <div><strong>Bagian 2:</strong> Penghuni Masuk, Bayar Sewa, &amp; Kuitansi Otomatis</div>
                <div><strong>Bagian 3:</strong> Denda Telat &amp; Penagihan WhatsApp 3 Tingkat</div>
                <div><strong>Bagian 4:</strong> Penghuni Keluar (Checkout) &amp; Potong Deposit</div>
                <div><strong>Bagian 5:</strong> Laporan Untung/Rugi &amp; "5 Kantong Uang Aman"</div>
                <div><strong>Bagian 6:</strong> Simulasi Masa Depan (What-If) &amp; Tutup Buku Bulanan</div>
              </div>
              <p className="mt-6 font-mono text-[10.5px] text-slate-500">
                Dikelola dengan KELOLAKOSTT • Karya Perangkat Lunak Orisinal (v1.0 — 2026/2027)
              </p>
            </div>
          </section>

          {/* ================================================================
              ISI 6 BAGIAN PANDUAN (STEP-BY-STEP BAHASA AWAM)
             ================================================================ */}
          <div className="mt-10 space-y-8 print:mt-0">
            {/* BAGIAN 1 */}
            <section
              id="guide-bab-1"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={Home} tone="property" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-600 print:text-slate-600">
                    BAGIAN 1
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Persiapan Awal (Setup Profil &amp; Kamar Kos)
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p>
                  Sebelum mulai mencatat transaksi, atur dulu identitas rumah kos Anda dan jumlah
                  kamar yang tersedia agar setiap kuitansi, berita acara, dan pesan WhatsApp
                  otomatis memakai nama kos Anda sendiri.
                </p>

                <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm">
                  <li>
                    <strong>Mengubah Nama, Alamat, &amp; Kontak Kos:</strong> Klik tombol{' '}
                    <strong>"Atur Profil Kos"</strong> di bagian atas layar. Isi <em>Nama Properti Kos</em>{' '}
                    (misal: <em>Kos Harmoni</em>), <em>Nama Pemilik</em>, <em>Alamat</em>, dan{' '}
                    <em>No. WhatsApp</em>, lalu klik <strong>Simpan Profil Kos</strong>.
                  </li>
                  <li>
                    <strong>Menambah 1 Kamar Baru:</strong> Buka menu <strong>Operasional &amp; Kamar</strong>,
                    klik tombol hijau <strong>"+ Tambah Kamar"</strong>, pilih tab{' '}
                    <em>Tambah 1 Kamar</em>, isi nomor kamar (misal <code>K-11</code>), pilih tipe
                    (<em>Standard</em>, <em>Deluxe AC</em>, <em>VIP Kamar Mandi Dalam</em>, atau{' '}
                    <em>Eksklusif</em>), centang fasilitasnya, lalu isi harga sewa bulanan dan uang
                    deposit standar.
                  </li>
                  <li>
                    <strong>Menambah Banyak Kamar Sekaligus (Batch):</strong> Jika kos Anda punya
                    banyak kamar baru (misal 5 kamar di lantai 2), pilih tab{' '}
                    <em>Tambah Banyak Kamar Sekaligus (Batch)</em>. Isi awalan kode <code>B-</code>,
                    mulai nomor <code>1</code>, jumlah <code>5</code> → aplikasi otomatis membuat{' '}
                    <code>B-01</code> sampai <code>B-05</code> dalam sekali klik.
                  </li>
                  <li>
                    <strong>Mengubah Harga atau Menghapus Kamar Kosong:</strong> Klik ikon{' '}
                    <strong>Pensil</strong> di kartu kamar untuk mengubah tipe, fasilitas, atau
                    tarif baru. Klik ikon <strong>Tempat Sampah</strong> untuk menghapus kamar yang
                    masih <em>Kosong</em> (kamar yang sedang terisi otomatis dilindungi agar tidak
                    terhapus tidak sengaja).
                  </li>
                </ol>

                <div className="rounded-xl border border-[#e5e7eb] bg-[#f4f2f0] p-3.5 text-xs text-slate-700 print:border-slate-400 print:bg-white">
                  <div className="flex items-center gap-1.5 font-bold text-[#0c0a08] print:text-slate-900">
                    <Lightbulb className="h-4 w-4" />
                    Tips Aman Saat Naik Harga Kamar Terisi:
                  </div>
                  <p className="mt-1">
                    Jika Anda menaikkan harga standar kamar yang sedang ditempati penghuni lama,
                    harga kontrak penghuni tersebut tetap aman sesuai perjanjian awal. Tarif baru
                    otomatis berlaku untuk penghuni baru atau perpanjangan berikutnya.
                  </p>
                </div>
              </div>
            </section>

            {/* BAGIAN 2 */}
            <section
              id="guide-bab-2"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={Receipt} tone="finance" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0c0a08] print:text-slate-600">
                    BAGIAN 2
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Mencatat Penghuni Masuk, Bayar Sewa, &amp; Kuitansi Otomatis
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-800 print:border-slate-400 print:bg-white">
                  <p className="font-bold text-amber-900 print:text-slate-900">
                    Mengapa Bayar Sewa 1 Tahun Sekaligus Tidak Boleh Langsung Dianggap Untung Bulan Ini?
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Misalnya penghuni masuk dan langsung membayar sewa 12 bulan sebesar{' '}
                    <strong className="font-mono">Rp 9.600.000</strong> (Rp 800.000/bulan) ditambah
                    uang jaminan (deposit) <strong className="font-mono">Rp 500.000</strong>. Di
                    rekening memang masuk Rp 10.100.000, tetapi hak untung bulan ini sebenarnya baru{' '}
                    <strong>Rp 800.000</strong>. Sisanya adalah <em>uang titipan sewa</em> untuk
                    11 bulan ke depan (untuk bayar listrik, air, dan perawatan) serta uang deposit
                    milik penghuni. KELOLAKOSTT otomatis memisahkan uang titipan ini agar Anda tidak
                    terkecoh merasa untung besar lalu kehabisan uang di bulan berikutnya.
                  </p>
                </div>

                <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm">
                  <li>
                    <strong>Mencatat Penghuni Baru (Check-In):</strong> Di menu{' '}
                    <strong>Operasional &amp; Kamar</strong>, klik salah satu kamar yang berstatus{' '}
                    <em>Kosong</em>, lalu isi formulir <strong>Check-In Penghuni Baru</strong> (nama,
                    no. WhatsApp, durasi bayar 1/3/6/12 bulan, dan nominal deposit). Klik{' '}
                    <strong>Proses Check-In</strong>.
                  </li>
                  <li>
                    <strong>Mencatat Pembayaran Sewa Bulanan:</strong> Pada tabel{' '}
                    <em>Urutan Jatuh Tempo Terdekat</em> atau langsung di kartu kamar, klik tombol{' '}
                    <strong>"Catat Bayar"</strong>. Periksa rincian sewa pokok dan denda (jika ada),
                    pilih metode pembayaran (Transfer Bank / QRIS / Tunai), lalu klik{' '}
                    <strong>Konfirmasi Bayar &amp; Terbitkan Kuitansi</strong>.
                  </li>
                  <li>
                    <strong>Mengirim &amp; Mencetak Kuitansi Digital:</strong> Setelah pembayaran
                    disimpan, <strong>Kuitansi Digital Resmi</strong> berstempel <strong>LUNAS</strong>{' '}
                    langsung terbuka. Klik <strong>"Salin Ringkasan ke WA"</strong> untuk dikirim ke
                    WhatsApp penghuni, atau klik <strong>"Cetak / Simpan PDF"</strong> untuk
                    menyimpan bukti pembayaran rapi.
                  </li>
                </ol>
              </div>
            </section>

            {/* BAGIAN 3 */}
            <section
              id="guide-bab-3"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={MessageSquareMore} tone="analytics" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600 print:text-slate-600">
                    BAGIAN 3
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Mengatur Denda Telat &amp; Penagihan WhatsApp 3 Tingkat
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p>
                  Anda tidak perlu menghitung denda keterlambatan secara manual atau bingung merangkai
                  kata saat menagih penghuni kos.
                </p>

                <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm">
                  <li>
                    <strong>Menyetel Aturan Denda Fleksibel:</strong> Di bagian atas menu{' '}
                    <strong>Operasional &amp; Kamar</strong> (sejajar dengan kotak <em>Aging Piutang</em>),
                    buka kotak <strong>Atur Kebijakan Denda</strong>. Anda bisa mengatur 3 hal:
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600">
                      <li><strong>Masa Tenggang (Hari):</strong> Contoh <code>3 hari</code>. Jika telat 1–3 hari, denda masih Rp 0.</li>
                      <li><strong>Denda per Hari (Rp):</strong> Contoh <code>Rp 15.000/hari</code>, mulai dihitung sejak hari ke-4.</li>
                      <li><strong>Batas Maksimal Denda (%):</strong> Contoh <code>20%</code> dari harga sewa kamar agar denda tetap wajar.</li>
                    </ul>
                  </li>
                  <li>
                    <strong>Menggunakan Pesan Pengingat WhatsApp 3 Tingkat:</strong> Klik tombol{' '}
                    <strong>"Pengingat WA"</strong> pada kamar yang mendekati jatuh tempo atau
                    menunggak, lalu pilih tingkat nada pesan yang sesuai:
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600">
                      <li><strong>Level 1 — Pengingat Ramah:</strong> Untuk H-3 sampai masa tenggang (sopan, tanpa tekanan denda).</li>
                      <li><strong>Level 2 — Teguran Jatuh Tempo:</strong> Untuk telat lewat masa tenggang (tegas, mencantumkan rincian denda harian).</li>
                      <li><strong>Level 3 — Peringatan Terakhir:</strong> Untuk tunggakan berat (&gt; 14 hari / menyentuh batas denda maksimal).</li>
                    </ul>
                  </li>
                  <li>
                    Begitu dipilih, teks tagihan lengkap (nama penghuni, nomor kamar, tanggal jatuh
                    tempo, dan total rupiah) langsung tersalin. Tinggal <em>Paste</em> (Tempel) di
                    chat WhatsApp penghuni.
                  </li>
                </ol>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 font-mono text-xs text-slate-700 tabular-nums print:border-slate-400 print:bg-white">
                  <strong>Ilustrasi Hitungan Otomatis:</strong> Sewa Rp 800.000, telat 5 hari,
                  tenggang 3 hari → hari kena denda = <strong>2 hari</strong> × Rp 15.000 ={' '}
                  <strong>Rp 30.000</strong>. Jika telat 14 hari (11 hari × Rp 15.000 = Rp 165.000),
                  sistem otomatis membatasi maksimal 20% × Rp 800.000 = <strong>Rp 160.000</strong>.
                </div>
              </div>
            </section>

            {/* BAGIAN 4 */}
            <section
              id="guide-bab-4"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={LogOut} tone="danger" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-600 print:text-slate-600">
                    BAGIAN 4
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Proses Penghuni Keluar (Checkout) &amp; Potong Deposit
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p>
                  Saat penghuni berhenti menyewa kamar, selesaikan pengembalian uang jaminan
                  (deposit) secara transparan agar tidak menimbulkan salah paham.
                </p>

                <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm">
                  <li>
                    <strong>Buka Formulir Checkout:</strong> Klik tombol <strong>"Checkout"</strong>{' '}
                    pada kartu kamar yang ditempati penghuni. Sistem otomatis menampilkan saldo
                    deposit awal penghuni tersebut.
                  </li>
                  <li>
                    <strong>Masukkan Potongan Kerusakan &amp; Link Foto Bukti:</strong> Klik tombol
                    pilihan cepat (misal <em>Cuci AC Akhir Rp 75.000</em>, <em>Ganti Kunci Rp 50.000</em>)
                    atau ketik manual. Jika ada foto kerusakan, tempelkan <strong>link Google Drive / WhatsApp</strong>{' '}
                    di kolom <em>Link URL Bukti Foto</em> (tanpa upload gambar berat agar aplikasi
                    tetap cepat).
                  </li>
                  <li>
                    <strong>Atur Tenggat Pengembalian Deposit:</strong> Secara otomatis tenggat
                    transfer sisa deposit diatur <strong>+3 hari</strong> dari tanggal keluar (bisa
                    Anda ubah). Jika potongan melebihi deposit, sistem otomatis memberi tanda merah
                    berapa kekurangan yang wajib dibayar penghuni.
                  </li>
                  <li>
                    <strong>Cetak Berita Acara Serah Terima (PDF) &amp; Tandai Ditransfer:</strong>{' '}
                    Klik <strong>Konfirmasi Checkout</strong>. Di tabel <em>Riwayat Checkout</em>,
                    klik <strong>"Cetak Berita Acara (PDF)"</strong> untuk mencetak dokumen resmi
                    dengan kolom tanda tangan Pemilik &amp; Penghuni. Setelah Anda mentransfer sisa
                    deposit ke rekening penghuni, klik <strong>"Tandai Sudah Ditransfer"</strong>.
                  </li>
                </ol>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 font-mono text-xs text-slate-700 tabular-nums print:border-slate-400 print:bg-white">
                  <strong>Contoh:</strong> Deposit awal Rp 500.000 − Cuci AC Rp 75.000 ={' '}
                  <strong>Sisa dikembalikan Rp 425.000</strong> (status: <em>Menunggu Transfer</em>{' '}
                  maksimal H+3). Kamar otomatis kembali berstatus <em>Kosong</em>.
                </div>
              </div>
            </section>

            {/* BAGIAN 5 */}
            <section
              id="guide-bab-5"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={Landmark} tone="finance" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0c0a08] print:text-slate-600">
                    BAGIAN 5
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Membaca Laporan Untung/Rugi &amp; "5 Kantong Uang Aman"
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p>
                  Banyak pemilik kos bingung mengapa angka <strong>Untung di Catatan</strong>{' '}
                  berbeda dengan <strong>Jumlah Uang Tunai di Rekening</strong>. Di menu{' '}
                  <strong>Pusat Akuntansi → Jembatan Akrual vs Kas</strong>, aplikasi menjelaskan
                  selisih tersebut secara terbuka baris demi baris (misalnya karena ada uang titipan
                  deposit, sewa tahunan di muka, atau penghuni yang belum bayar).
                </p>

                <p className="font-semibold text-slate-900">
                  Cara Kerja "5 Kantong Uang Aman" di Dashboard:
                </p>
                <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <strong className="text-slate-900">1. Kantong Deposit (Wajib Kunci 100%)</strong>
                    <p className="mt-0.5 text-slate-600">
                      Uang jaminan milik penghuni. Sebaiknya dipisah di rekening khusus dan tidak
                      boleh dipakai keperluan pribadi.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <strong className="text-slate-900">2. Kantong Sewa Belum Terpakai</strong>
                    <p className="mt-0.5 text-slate-600">
                      Uang sewa 3/6/12 bulan yang dibayar di depan. Cair bertahap tiap bulan untuk
                      menutup operasional kos.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <strong className="text-slate-900">3. Kantong Cadangan Perawatan (5%)</strong>
                    <p className="mt-0.5 text-slate-600">
                      Dana tabungan servis AC, cat dinding, dan penggantian furnitur agar kas harian
                      tidak kaget saat ada kerusakan.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <strong className="text-slate-900">4. Kantong Cadangan Pajak (0,5%)</strong>
                    <p className="mt-0.5 text-slate-600">
                      Sisihan otomatis dari pendapatan sewa untuk kesiapan setoran pajak usaha/UMKM.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e5e7eb] bg-[#ffffff] p-3 sm:col-span-2 print:border-slate-400 print:bg-white">
                    <strong className="text-[#0c0a08] print:text-slate-900">
                      5. Uang Bersih Aman Dipakai Pemilik (Safe-to-Spend / Prive)
                    </strong>
                    <p className="mt-0.5 text-slate-700">
                      Inilah sisa uang yang <strong>benar-benar aman</strong> untuk Anda ambil ke
                      rekening pribadi. Klik tombol <strong>"Catat Tarik Prive (Pribadi)"</strong>{' '}
                      untuk mencatat pengambilan uang pribadi. Jika Anda mencoba mengambil melebihi
                      batas Kantong 5, sistem otomatis memunculkan <strong>peringatan merah</strong>{' '}
                      agar uang titipan penghuni tidak ikut terpakai.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* BAGIAN 6 */}
            <section
              id="guide-bab-6"
              className="print-avoid-break rounded-2xl border border-slate-200/80 bg-white p-6 print:rounded-lg print:border-slate-300"
            >
              <div className="flex items-start gap-3.5 border-b border-slate-200/75 pb-4">
                <IconBadge icon={SlidersHorizontal} tone="analytics" size="md" className="print:hidden" />
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600 print:text-slate-600">
                    BAGIAN 6
                  </span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Simulasi Masa Depan (Lab What-If) &amp; Tutup Buku Bulanan
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <ol className="list-decimal space-y-2.5 pl-5 text-xs sm:text-sm">
                  <li>
                    <strong>Mencoba Simulasi Tanpa Merusak Data Asli (Lab Simulator What-If):</strong>{' '}
                    Buka tab <strong>Lab Simulator What-If</strong>. Anda bebas menggeser slider
                    untuk menguji:
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600">
                      <li><em>Jika tarif dinaikkan +10%, berapa minimal kamar terisi agar tetap untung?</em></li>
                      <li><em>Jika renovasi 2 kamar tambah AC seharga Rp 4,5 juta/kamar dan tarif naik Rp 300.000/bulan (listrik naik Rp 75.000), butuh berapa bulan balik modal (Payback Period)?</em></li>
                      <li><em>Jika libur semester okupansi turun jadi 50% dan ada biaya perbaikan tak terduga, berapa bulan uang kas bisa bertahan?</em></li>
                    </ul>
                    Seluruh percobaan ini bersifat simulasi (<em>read-only</em>) sehingga tidak akan
                    mengubah catatan keuangan asli Anda.
                  </li>
                  <li>
                    <strong>Melakukan Tutup Buku di Akhir Bulan:</strong> Setiap akhir bulan, buka
                    tab <strong>Pusat Akuntansi</strong>, masukkan perkiraan penyusutan bangunan/perabot
                    bulanan (misal <code>Rp 1.000.000</code>), lalu klik{' '}
                    <strong>"Proses Tutup Buku &amp; Amortisasi Bulanan"</strong>. Dalam 1 klik,
                    jatah sewa 1 bulan dari penghuni tahunan otomatis diakui sebagai pendapatan bulan
                    ini dan laporan Neraca tetap seimbang (selisih Rp 0).
                  </li>
                  <li>
                    <strong>Backup Data &amp; Arsip Laporan:</strong> Karena data tersimpan di
                    peramban perangkat Anda, biasakan di akhir bulan mengklik{' '}
                    <strong>"Ekspor Excel (.xlsx)"</strong> dan <strong>"Cetak / Simpan PDF"</strong>{' '}
                    di menu <em>Pusat Akuntansi</em> sebagai arsip cadangan (<em>backup</em>) di
                    komputer atau Google Drive Anda.
                  </li>
                </ol>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 font-mono text-[10.5px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0c0a08] print:text-slate-900" />
                    Dikelola dengan KELOLAKOSTT v1.0
                  </span>
                  <span>Panduan Pengguna Resmi • Siap Cetak A4 / PDF</span>
                </div>
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
