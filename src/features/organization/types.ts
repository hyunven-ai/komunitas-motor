export interface OrganizationPledgeItem {
  number: string;
  title: string;
  description: string;
}

export interface OrganizationProfile {
  historySubtitle: string;
  historyTitle: string;
  /** Founding story on the About page. The founding year itself is in the system settings. */
  founders: string;
  foundedMonth: string;
  foundedPlace: string;
  storyTitle: string;
  /** Paragraphs are separated by an empty line */
  founderStory: string;
  visionBadge: string;
  visionTitle: string;
  visionText: string;
  missionBadge: string;
  missionTitle: string;
  missions: string[];
  sopBadge: string;
  sopTitle: string;
  sopItems: OrganizationPledgeItem[];
  updatedAt?: string;
}

export const DEFAULT_ORGANIZATION_PROFILE: OrganizationProfile = {
  historySubtitle: "Profil & Sejarah Organisasi",
  historyTitle: "MENJELAJAH DENGAN KEHORMATAN, BERSAUDARA DALAM KEBAIKAN",
  // Placeholder until the founders send the real story: no names, and the month is only an example
  founders: "Sekelompok sahabat pecinta motor",
  foundedMonth: "Januari",
  foundedPlace: "Sungai Pinyuh, Kabupaten Mempawah",
  storyTitle: "Berawal dari hobi, menjadi saudara",
  founderStory: [
    "Semua berawal dari hobi yang sama, yaitu motor. Kami sering bertemu di jalan, singgah di warung kopi yang sama, lalu berbincang lama soal mesin, rute, dan perjalanan yang belum sempat dilalui.",
    "Dari obrolan itu kami mulai berkendara bersama. Di jalan, kami belajar saling menunggu. Kalau satu motor mogok, semua berhenti. Kalau satu orang lelah, semua ikut beristirahat. Pelan-pelan, teman seperjalanan berubah menjadi saudara.",
    "Karena itulah kami mendirikan Borneo Brotherhood. Kami ingin setiap orang yang mencintai motor punya tempat pulang, teman yang bisa diandalkan di jalan, dan alasan untuk selalu berkendara dengan tertib.",
    "Motor mempertemukan kami, dan persaudaraan membuat kami terus berkumpul.",
  ].join("\n\n"),
  visionBadge: "VISION 2030",
  visionTitle: "Visi Komunitas",
  visionText:
    "Menjadi barometer komunitas motor touring di Indonesia yang terdepan dalam keselamatan berkendara, tata kelola organisasi yang transparan, serta persaudaraan sejati tanpa membedakan merk, kapasitas mesin, latar belakang, dan status sosial anggota.",
  missionBadge: "CORE MISSION",
  missionTitle: "Misi Pokok",
  missions: [
    "Menyelenggarakan kegiatan touring terstruktur dengan manajemen rute dan SOP safety riding berstandar.",
    "Mengikis stigma negatif klub motor arogan melalui ketertiban di jalan raya dan edukasi berkendara sopan.",
    "Melaksanakan aksi filantropi dan kepedulian lingkungan di setiap destinasi touring yang disinggahi.",
    "Tata kelola keuangan mandiri dan laporan terbuka bagi seluruh anggota melalui portal digital.",
  ],
  sopBadge: "SOP Jalanan & Dokumen Resmi Ikrar",
  sopTitle: "5 IKRAR KESELAMATAN BERKENDARA ANGGOTA BROTHERHOOD",
  sopItems: [
    {
      number: "01",
      title: "Kelengkapan Perlindungan Pribadi",
      description:
        "Wajib menggunakan helm standar SNI/DOT/ECE, jaket riding dengan protektor, celana panjang tebal, sarung tangan tertutup, dan sepatu menutupi mata kaki.",
    },
    {
      number: "02",
      title: "Zero Alcohol & Drugs",
      description:
        "Dilarang keras mengonsumsi alkohol, obat terlarang, atau zat yang memicu kantuk sebelum maupun selama mengendalikan kendaraan bermotor.",
    },
    {
      number: "03",
      title: "Menghormati Pengguna Jalan Lain",
      description:
        "Tidak menggunakan sirine, lampu strobo ilegal, atau memotong antrean secara intimidatif. Jalan raya adalah milik bersama.",
    },
    {
      number: "04",
      title: "Kepatuhan Terhadap Komando Road Captain (RC)",
      description:
        "Seluruh peserta konvoi wajib mematuhi sinyal tangan, batas kecepatan konvoi, dan formasi yang ditetapkan oleh Road Captain dan Safety Officer.",
    },
    {
      number: "05",
      title: "Kelayakan Teknis Kendaraan",
      description:
        "Ban laik jalan, rem depan dan belakang berfungsi optimal, lampu penerangan menyala, dan surat-surat kendaraan (STNK & SIM C) masih berlaku sah.",
    },
  ],
};
