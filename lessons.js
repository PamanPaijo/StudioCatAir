// Lesson text. Each step matches a `yield { step }` marker in references.js and suggests settings.
window.LESSONS = [
  {
    id: 'dasar', title: 'Teknik dasar', level: 'Pemula',
    intro: 'Enam latihan yang menjadi fondasi semua lukisan cat air. Kerjakan berurutan di kotak sketsa.',
    steps: [
      { t: 'Wash rata', d: 'Kuas pipih, Ultramarin dengan sedikit Sienna, kekentalan susu. Sapukan garis horizontal dari kiri ke kanan. Setiap sapuan menimpa sedikit sapuan sebelumnya selagi masih basah, supaya tidak ada garis.', use: { brush: 'pipih', mix: [['ultra', 1], ['sienna', .12]], water: .62, size: 46 } },
      { t: 'Wash gradasi', d: 'Mulai dengan Sienna kental di baris atas. Tiap baris berikutnya tambahkan air (geser ke arah Teh), sehingga makin ke bawah makin pucat dan tetap mulus.', use: { brush: 'pipih', mix: [['sienna', 1]], water: .42, size: 42 } },
      { t: 'Basah di basah', d: 'Basahi kotak dengan Kuas air sampai mengkilap. Teteskan Rose, Ultramarin dan Kuning. Biarkan bercampur sendiri. Jangan diaduk.', use: { brush: 'bulat', mix: [['rose', 1]], water: .5, size: 44 } },
      { t: 'Basah di kering', d: 'Di kertas kering, goreskan kuas bulat berisi Viridian. Tepinya tegas, dan pigmen berkumpul di pinggir sehingga tepi sedikit lebih gelap.', use: { brush: 'bulat', mix: [['viridian', 1], ['ultra', .3]], water: .45, size: 22 } },
      { t: 'Glazing', d: 'Lukis kotak kuning, lalu tahan Pengering sampai kering. Timpa kotak rose, keringkan, lalu biru. Lapisan tetap bersih karena lapisan bawah sudah kering. Kalau masih basah, warnanya akan teraduk dan keruh.', use: { brush: 'pipih', mix: [['kuning', 1]], water: .6, size: 34 } },
      { t: 'Kuas kering dan percik', d: 'Kuas kering dengan sedikit air hanya menyentuh puncak tekstur kertas, cocok untuk kayu, batu dan rumput. Untuk percik, ketuk-ketukkan kuas percik di atas kertas.', use: { brush: 'kering', mix: [['sienna', 1], ['umber', .4]], water: .18, size: 40 } },
    ],
  },
  {
    id: 'senja', title: 'Senja di danau', level: 'Pemula–menengah',
    intro: 'Langit basah di basah yang menyatu lembut, cakrawala tegas, dan siluet cemara dengan pantulannya.',
    steps: [
      { t: 'Basahi langit', d: 'Pakai Kuas air atau mop berisi air bersih. Basahi seluruh langit sampai mengkilap rata. Bagian danau dibiarkan kering.', use: { brush: 'air', mix: [], water: 1, size: 100 } },
      { t: 'Cahaya di cakrawala', d: 'Kuning Hansa dengan sedikit Jingga, kekentalan susu–teh. Sapuan mendatar dekat cakrawala.', use: { brush: 'mop', mix: [['kuning', 1], ['jingga', .15]], water: .78, size: 90 } },
      { t: 'Pita merah muda', d: 'Rose Permanen di atas kuning. Biarkan tepinya bertemu dan menyatu sendiri di kertas yang masih basah.', use: { brush: 'mop', mix: [['rose', 1]], water: .76, size: 100 } },
      { t: 'Langit ungu dan awan', d: 'Ultramarin dengan Ungu di bagian atas, lalu sapuan bergelombang untuk awan. Jangan diulang-ulang. Biarkan air yang bekerja.', use: { brush: 'mop', mix: [['ultra', 1], ['ungu', .7]], water: .72, size: 100 } },
      { t: 'Danau', d: 'Keringkan langit dulu (tahan Pengering) supaya cakrawala tegas. Basahi danau, tarik pantulan kuning-rose tipis di bawah cakrawala, lalu Serulean yang makin ke bawah makin tua.', use: { brush: 'mop', mix: [['serulean', 1], ['ftalo', .15]], water: .7, size: 80 } },
      { t: 'Pulau dan cemara', d: 'Di kertas kering, campur Abu Payne, Umber dan sedikit Ungu, kekentalan krim. Batang tipis dengan liner, lalu ranting pendek yang makin lebar ke bawah. Kuas kering membuat tepi daun berbulu.', use: { brush: 'liner', mix: [['payne', 1], ['umber', .5], ['ungu', .35]], water: .36, size: 6 } },
      { t: 'Pantulan', d: 'Basahi tipis air di bawah pulau. Sapuan mendatar yang terputus-putus dengan warna gelap akan melembut menjadi pantulan. Angkat garis cahaya dengan spons.', use: { brush: 'bulat', mix: [['payne', 1], ['umber', .5], ['ungu', .35]], water: .6, size: 9 } },
    ],
  },
  {
    id: 'sungai', title: 'Sungai dan pohon', level: 'Menengah',
    intro: 'Vignet lanskap: langit lembut, padang hijau, sungai berkilau dan pohon dari tutulan kuas.',
    steps: [
      { t: 'Langit lembut', d: 'Basahi area langit dengan bentuk tak beraturan, sisakan pinggir putih. Serulean di kanan atas, Rose di tengah, Kuning dekat cakrawala.', use: { brush: 'mop', mix: [['serulean', 1], ['ultra', .2]], water: .74, size: 100 } },
      { t: 'Hutan jauh', d: 'Selagi langit masih lembap, tutul Jingga dan Oker kecil-kecil di sepanjang cakrawala. Tepinya akan melembut sendiri.', use: { brush: 'bulat', mix: [['jingga', 1], ['oker', .5]], water: .62, size: 20 } },
      { t: 'Padang', d: 'Setelah kering, wash Hijau Sap dengan Kuning di kiri dan kanan. Bentuk sungai dibiarkan putih. Tutul hijau lebih tua di tepi sungai selagi basah.', use: { brush: 'mop', mix: [['sap', 1], ['kuning', .8]], water: .74, size: 60 } },
      { t: 'Sungai', d: 'Serulean encer (teh) mengikuti bentuk sungai, ditambah sedikit Oker dan Rose untuk pantulan langit.', use: { brush: 'mop', mix: [['serulean', 1], ['ultra', .1]], water: .86, size: 50 } },
      { t: 'Pohon', d: 'Tutulan kuas bulat: hijau tua di kiri bawah (bayangan), Hijau Sap di tengah, Kuning di kanan atas (cahaya). Tutulan saling bersentuhan selagi basah supaya menyatu.', use: { brush: 'bulat', mix: [['sap', 1], ['viridian', .4]], water: .58, size: 44 } },
      { t: 'Batang dan ranting', d: 'Setelah daun kering, pakai liner dengan Payne dan Umber kental untuk batang ganda dan ranting tipis.', use: { brush: 'liner', mix: [['payne', 1], ['umber', .7]], water: .4, size: 10 } },
      { t: 'Detail akhir', d: 'Rumput dengan sentakan liner ke atas, burung kecil, lalu percikan hijau dan kuning.', use: { brush: 'liner', mix: [['viridian', 1], ['payne', .7]], water: .35, size: 4 } },
    ],
  },
  {
    id: 'semangka', title: 'Semangka segar', level: 'Menengah',
    intro: 'Masking untuk menjaga putih, belang yang menyebar di kertas lembap, daging buah merah, dan genangan merah muda dengan bloom.',
    steps: [
      { t: 'Lindungi irisan', d: 'Oleskan masking fluid di dua bentuk irisan. Area ini akan tetap putih saat kulit semangka dicat, sehingga merahnya nanti bersih dan tidak bercampur hijau.', use: { brush: 'masking', mix: [], water: .5, size: 20 } },
      { t: 'Kulit semangka', d: 'Wash Hijau Sap dengan Kuning di bentuk lonjong. Masking membuat cat melompati area irisan.', use: { brush: 'mop', mix: [['sap', 1], ['kuning', .6]], water: .64, size: 60 } },
      { t: 'Belang', d: 'Selagi masih lembap, gores belang Viridian dan Payne yang kental mengikuti lengkung buah. Belang akan menyebar sedikit dan tepinya lembut. Lalu keringkan.', use: { brush: 'bulat', mix: [['viridian', 1], ['sap', .4], ['payne', .25]], water: .38, size: 34 } },
      { t: 'Lepas masking, daging buah', d: 'Setelah benar-benar kering, tekan Lepas masking. Isi irisan dengan Merah dan Rose, lalu selagi basah tambahkan Merah dan Krimson yang lebih kental di tengah.', use: { brush: 'bulat', mix: [['merah', 1], ['rose', .6]], water: .6, size: 30 } },
      { t: 'Kulit irisan dan biji', d: 'Liner hijau kekuningan untuk lapisan dalam kulit, hijau tua di tepi luar. Biji dibuat dari Umber dan Payne berupa tetesan kecil di kertas kering supaya tegas.', use: { brush: 'liner', mix: [['umber', 1], ['payne', .8]], water: .3, size: 6 } },
      { t: 'Genangan merah muda', d: 'Basahi area besar dengan Rose encer, lalu tambahkan Krimson. Saat mulai lembap, teteskan air bersih untuk efek bloom, lalu beri percikan.', use: { brush: 'mop', mix: [['rose', 1], ['merah', .3]], water: .92, size: 70 } },
    ],
  },
];
