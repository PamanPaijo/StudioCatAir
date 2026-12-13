// Pigments as absorbance: each is defined by its medium tint over white paper.
window.PIGMENTS = [
  ['kuning', 'Kuning Hansa', [0.98, 0.84, 0.22]],
  ['oker', 'Oker Kuning', [0.9, 0.72, 0.42]],
  ['jingga', 'Jingga', [0.97, 0.56, 0.24]],
  ['merah', 'Merah Kadmium', [0.92, 0.32, 0.24]],
  ['rose', 'Rose Permanen', [0.94, 0.46, 0.64]],
  ['krimson', 'Krimson Alizarin', [0.74, 0.22, 0.34]],
  ['ungu', 'Ungu Dioksazin', [0.56, 0.4, 0.72]],
  ['ultra', 'Biru Ultramarin', [0.42, 0.5, 0.86]],
  ['ftalo', 'Biru Ftalo', [0.22, 0.52, 0.74]],
  ['serulean', 'Biru Serulean', [0.5, 0.78, 0.86]],
  ['sap', 'Hijau Sap', [0.55, 0.7, 0.34]],
  ['viridian', 'Hijau Viridian', [0.3, 0.6, 0.5]],
  ['sienna', 'Sienna Bakar', [0.76, 0.5, 0.36]],
  ['umber', 'Umber Bakar', [0.6, 0.5, 0.42]],
  ['payne', 'Abu Payne', [0.46, 0.5, 0.58]],
  ['hitam', 'Hitam Lampu', [0.34, 0.34, 0.36]],
  ['putih', 'Putih Cina', [1, 1, 1]],
].map(([id, name, tint]) => ({ id, name, tint, k: tint.map((c) => -Math.log(c)), white: id === 'putih' }));
// Share of opaque white in a mix (white paint covers what is under it and makes a milky tint).
window.mixWhite = (parts) => {
  let w = 0, total = 0;
  for (const { id, amount } of parts) { if (amount <= 0) continue; total += amount; if (id === 'putih') w += amount; }
  return total ? w / total : 0;
};
window.mixPigments = (parts) => {
  // parts: [{id, amount}] -> absorbance vector, normalised so a mix is as strong as one pigment
  let sum = [0, 0, 0], total = 0;
  for (const { id, amount } of parts) {
    const p = window.PIGMENTS.find((x) => x.id === id); if (!p || amount <= 0) continue;
    sum = sum.map((v, i) => v + p.k[i] * amount); total += amount;
  }
  return total ? sum.map((v) => v / total) : [0, 0, 0];
};
