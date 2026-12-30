/* Logika game "Desa Teduh": murni data dan aturan, tanpa grafis.
   Browser: const game = new GameDesa();   Node: const GameDesa = require('./logika-game.js');
   Setiap aksi mengembalikan { ok, pesan } untuk ditampilkan di kotak dialog. */
(function (root) {
  'use strict';

  const NPC = {
    harto: { nama: 'Pak Harto', job: 'Kepala desa', x: 0, z: -8, sapa: 'Selamat datang di desa. Kenali semua warga, ya.' },
    rina:  { nama: 'Mbak Rina', job: 'Pemilik toko', x: 11, z: -3.3, sapa: 'Benih baru sudah datang.' },
    ratna: { nama: 'Bu Ratna', job: 'Juru masak', x: 11, z: 10.6, sapa: 'Makan dulu biar kuat.' },
    joko:  { nama: 'Pak Joko', job: 'Pandai besi', x: -11, z: 10.6, sapa: 'Alatmu mau diasah?' },
    maya:  { nama: 'Dokter Maya', job: 'Dokter', x: -11, z: -3.3, sapa: 'Jaga kesehatan, jangan terlalu lelah.' },
    budi:  { nama: 'Pak Budi', job: 'Petani', x: -23, z: 7.8, sapa: 'Tanah ini subur. Ayo menanam.' },
    sari:  { nama: 'Bu Sari', job: 'Peternak', x: -22, z: -8.5, sapa: 'Hewan-hewan menunggu makan.' },
    dimas: { nama: 'Mas Dimas', job: 'Nelayan', x: 12, z: 20.4, sapa: 'Ombaknya tenang hari ini.' }
  };

  // [nama, xMin, xMax, zMin, zMax]; area pertama yang cocok dipakai
  const AREA = [
    ['Sungai', 22, 28, -30, 16], ['Pantai', -33, 40, 16, 23], ['Pusat desa', -8, 8, -9, 9],
    ['Toko dan warung', 8, 20, -11, 12], ['Bengkel dan klinik', -16, -8, -11, 12],
    ['Perkebunan', -33, -16, 0, 16], ['Peternakan', -33, -4, -28, 0],
    ['Rumah warga', -12, 12, 9, 16], ['Hutan', -33, 40, -28, -11]
  ];

  const HARGA_BELI = { benih: 10, pakan: 5, makanan: 25 };
  const HARGA_JUAL = { wortel: 25, ikan: 30, telur: 15, kayu: 8 };

  const MISI = [
    { id: 'kenalan', judul: 'Kenali 8 warga', target: 8, nilai: s => s.kenal.length, hadiah: 100 },
    { id: 'panen', judul: 'Panen 3 wortel', target: 3, nilai: s => s.hitung.panen, hadiah: 75 },
    { id: 'pancing', judul: 'Tangkap 1 ikan', target: 1, nilai: s => s.hitung.ikan, hadiah: 50 },
    { id: 'kapak', judul: 'Asah kapak di bengkel', target: 2, nilai: s => s.kapak, hadiah: 60 }
  ];

  const awal = () => ({
    versi: 1, hari: 1, jam: 7, x: 3, z: 7, koin: 100, stamina: 100, kapak: 1,
    tas: { benih: 3, pakan: 2, makanan: 0, wortel: 0, ikan: 0, telur: 0, kayu: 0 },
    lahan: Array(6).fill(null),          // jam total saat benih ditanam
    diberiMakan: 0,                      // hari terakhir ayam diberi makan
    telurDiambil: 0,
    kenal: [], misiSelesai: [], hitung: { panen: 0, ikan: 0 }
  });

  const hasil = (ok, pesan) => ({ ok, pesan });

  class GameDesa {
    constructor(acak = Math.random) { this.acak = acak; this.s = awal(); }

    /* Waktu dan posisi: 20 detik nyata = 1 jam di desa */
    update(detik) { this.maju(detik / 20); }
    maju(jam) {
      this.s.jam += jam;
      while (this.s.jam >= 24) { this.s.jam -= 24; this.s.hari++; }
    }
    get totalJam() { return (this.s.hari - 1) * 24 + this.s.jam; }
    pindah(x, z) { this.s.x = x; this.s.z = z; }
    area() {
      const { x, z } = this.s;
      const a = AREA.find(a => x >= a[1] && x <= a[2] && z >= a[3] && z <= a[4]);
      return a ? a[0] : 'Jalan desa';
    }
    npcDekat(jarak = 3) {
      return Object.keys(NPC).find(id => Math.hypot(NPC[id].x - this.s.x, NPC[id].z - this.s.z) <= jarak) || null;
    }

    pakaiTenaga(n) {
      if (this.s.stamina < n) return false;
      this.s.stamina -= n;
      return true;
    }
    lelah() { return hasil(false, 'Tenagamu habis. Makan atau tidur dulu.'); }

    cekMisi() {
      const selesai = [];
      for (const m of MISI) {
        if (!this.s.misiSelesai.includes(m.id) && m.nilai(this.s) >= m.target) {
          this.s.misiSelesai.push(m.id);
          this.s.koin += m.hadiah;
          selesai.push(m.judul + ' selesai (+' + m.hadiah + ' koin)');
        }
      }
      return selesai;
    }
    misiAktif() { return MISI.find(m => !this.s.misiSelesai.includes(m.id)) || null; }
    tutup(pesan) { return hasil(true, [pesan, ...this.cekMisi()].join(' ')); }

    bicara() {
      const id = this.npcDekat();
      if (!id) return hasil(false, 'Tidak ada warga di dekatmu.');
      if (!this.s.kenal.includes(id)) this.s.kenal.push(id);
      return this.tutup(NPC[id].nama + ': ' + NPC[id].sapa);
    }

    /* Toko, warung, bengkel, klinik */
    beli(barang) {
      const penjual = barang === 'makanan' ? 'ratna' : 'rina';
      if (!(barang in HARGA_BELI)) return hasil(false, 'Barang tidak dijual.');
      if (this.npcDekat() !== penjual) return hasil(false, 'Temui ' + NPC[penjual].nama + ' dulu.');
      if (this.s.koin < HARGA_BELI[barang]) return hasil(false, 'Koinmu kurang.');
      this.s.koin -= HARGA_BELI[barang];
      this.s.tas[barang]++;
      return this.tutup('Kamu membeli ' + barang + '.');
    }
    jual(barang) {
      if (this.npcDekat() !== 'rina') return hasil(false, 'Jual hasil panen ke Mbak Rina.');
      if (!(barang in HARGA_JUAL) || !this.s.tas[barang]) return hasil(false, 'Tidak ada yang bisa dijual.');
      this.s.tas[barang]--;
      this.s.koin += HARGA_JUAL[barang];
      return this.tutup('Terjual: ' + barang + '.');
    }
    makan() {
      if (!this.s.tas.makanan) return hasil(false, 'Kamu tidak punya makanan.');
      this.s.tas.makanan--;
      this.s.stamina = Math.min(100, this.s.stamina + 40);
      return this.tutup('Segar lagi.');
    }
    asahKapak() {
      if (this.npcDekat() !== 'joko') return hasil(false, 'Temui Pak Joko dulu.');
      if (this.s.kapak >= 3) return hasil(false, 'Kapakmu sudah paling tajam.');
      const biaya = 80 * this.s.kapak;
      if (this.s.koin < biaya) return hasil(false, 'Butuh ' + biaya + ' koin.');
      this.s.koin -= biaya;
      this.s.kapak++;
      return this.tutup('Kapak naik ke tingkat ' + this.s.kapak + '.');
    }
    berobat() {
      if (this.npcDekat() !== 'maya') return hasil(false, 'Temui Dokter Maya dulu.');
      if (this.s.koin < 40) return hasil(false, 'Butuh 40 koin.');
      this.s.koin -= 40;
      this.s.stamina = 100;
      return this.tutup('Tenagamu pulih.');
    }

    /* Perkebunan: wortel siap setelah 24 jam */
    tanam(i) {
      if (this.area() !== 'Perkebunan') return hasil(false, 'Pergi ke perkebunan dulu.');
      if (this.s.lahan[i] !== null) return hasil(false, 'Petak ini tidak bisa ditanami.');
      if (!this.s.tas.benih) return hasil(false, 'Benih habis.');
      if (!this.pakaiTenaga(8)) return this.lelah();
      this.s.tas.benih--;
      this.s.lahan[i] = this.totalJam;
      return this.tutup('Benih ditanam.');
    }
    panen(i) {
      if (this.area() !== 'Perkebunan') return hasil(false, 'Pergi ke perkebunan dulu.');
      const t = this.s.lahan[i];
      if (t == null) return hasil(false, 'Petak kosong.');
      if (this.totalJam - t < 24) return hasil(false, 'Belum siap dipanen.');
      if (!this.pakaiTenaga(5)) return this.lelah();
      this.s.lahan[i] = null;
      this.s.tas.wortel++;
      this.s.hitung.panen++;
      return this.tutup('Kamu memanen wortel.');
    }

    /* Peternakan: beri pakan hari ini, telur bisa diambil besok */
    beriMakan() {
      if (this.area() !== 'Peternakan') return hasil(false, 'Pergi ke peternakan dulu.');
      if (this.s.diberiMakan === this.s.hari) return hasil(false, 'Hewan sudah kenyang.');
      if (!this.s.tas.pakan) return hasil(false, 'Pakan habis.');
      if (this.s.diberiMakan && this.s.telurDiambil < this.s.diberiMakan) return hasil(false, 'Ambil telur dulu.');
      this.s.tas.pakan--;
      this.s.diberiMakan = this.s.hari;
      return this.tutup('Ayam-ayam makan dengan lahap.');
    }
    ambilTelur() {
      const { diberiMakan: d, telurDiambil, hari } = this.s;
      if (this.area() !== 'Peternakan') return hasil(false, 'Pergi ke peternakan dulu.');
      if (!d || d >= hari || telurDiambil >= d) return hasil(false, 'Belum ada telur.');
      this.s.telurDiambil = d;
      this.s.tas.telur += 2;
      return this.tutup('Kamu mendapat 2 telur.');
    }

    pancing() {
      if (this.area() !== 'Pantai') return hasil(false, 'Memancing hanya di pantai.');
      if (!this.pakaiTenaga(10)) return this.lelah();
      this.maju(0.5);
      if (this.acak() > 0.6) return hasil(true, 'Ikannya lepas.');
      this.s.tas.ikan++;
      this.s.hitung.ikan++;
      return this.tutup('Dapat ikan!');
    }
    tebang() {
      if (this.area() !== 'Hutan') return hasil(false, 'Cari kayu di hutan.');
      if (!this.pakaiTenaga(12)) return this.lelah();
      this.s.tas.kayu += this.s.kapak;
      return this.tutup('Kayu +' + this.s.kapak + '.');
    }

    tidur() {
      this.maju(this.s.jam < 6 ? 6 - this.s.jam : 30 - this.s.jam);
      this.s.stamina = 100;
      return this.tutup('Selamat pagi. Hari ke-' + this.s.hari + '.');
    }

    /* Simpan dan muat */
    simpan() { return JSON.stringify(this.s); }
    muat(teks) {
      try {
        const d = JSON.parse(teks);
        if (!d || d.versi !== 1) return false;
        this.s = { ...awal(), ...d };
        return true;
      } catch (e) { return false; }
    }
    baru() { this.s = awal(); }
  }

  Object.assign(GameDesa, { NPC, AREA, MISI, HARGA_BELI, HARGA_JUAL });
  if (typeof module !== 'undefined' && module.exports) module.exports = GameDesa;
  else root.GameDesa = GameDesa;
})(this);
