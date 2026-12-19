// [cladding, wall, roof, trim, roof shape]. Cladding selects a facade layout
// as well as a finish. 0 limestone, 1 brick, 2 curtain wall, 3 colonnade,
// 4 limewash, 5 render, 6 industrial, 7 framed wood.
const loft = [1, 0x9a5542, 0x565351, 0xd3bc99, "tank"],
  row = [1, 0x995845, 0x3e454c, 0xe1cdb0, "gable"],
  artDeco = [0, 0xcbb59b, 0x797873, 0xe3d6be, "step"],
  glass = [2, 0x64889a, 0x7b8d92, 0x97adb8, "glass"],
  tower = [2, 0x4a6472, 0x565e68, 0xb3babb, "step"],
  warehouse = [6, 0x887b67, 0x696d6e, 0xaea797, "shed"],
  slate = [0, 0xe9d5b0, 0x495666, 0xd3c8b2, "mansard"],
  stucco = [5, 0xd5a47e, 0x8e4938, 0xf4ddb9, "hip"],
  stuccoGray = [5, 0xccc2a6, 0x576365, 0xe4dfce, "flat"],
  baroque = [0, 0xdabcd0, 0x566674, 0xe3d9c2, "mansard"],
  han = [3, 0xc0afa0, 0x485055, 0x874a33, "court"],
  red = [3, 0xa46750, 0x3b4042, 0xb98a53, "hip"],
  timber = [7, 0xb18c6c, 0x384246, 0x655040, "gable"],
  ochre = [4, 0xbb8152, 0xc4966f, 0xe8cc8f, "terrace"],
  lime = [4, 0xead9bb, 0xc5ab85, 0xe3c8a1, "terrace"],
  plaster = [4, 0xd1ac82, 0x836849, 0xf2d4a6, "flat"],
  tile = [5, 0xdbaa7a, 0xa04930, 0xecd3a6, "gable"],
  frost = [0, 0xc18962, 0xd2d9d9, 0xe0dbcd, "hip"],
  cottage = [7, 0xe3d3b1, 0x7c4536, 0x624a36, "gable"],
  barn = [7, 0x954737, 0x515455, 0xd8ccb7, "shed"];
export const kits = {
  hutong: [han, red, han, timber, stuccoGray, han],
  walled: [han, timber, red, stuccoGray, han],
  manhattan: [loft, artDeco, glass, tower, loft, artDeco, warehouse, glass],
  berlin: [slate, stucco, row, warehouse, baroque, stuccoGray],
  paris: [slate, slate, stucco, baroque, slate, row],
  london: [row, slate, loft, row, warehouse, artDeco],
  highland: [timber, han, cottage, timber, red],
  iraq: [ochre, lime, plaster, warehouse, ochre],
  nile: [ochre, lime, plaster, stucco, loft],
  oldtown: [lime, ochre, plaster, lime, ochre],
  gulf: [glass, lime, plaster, artDeco, tower, ochre],
  bund: [loft, artDeco, han, slate, warehouse, row],
  tokyo: [glass, tower, timber, stuccoGray, artDeco, warehouse],
  korea: [han, red, timber, stuccoGray, warehouse],
  rome: [stucco, tile, slate, stucco, tile, lime],
  strait: [tile, stucco, plaster, timber, lime],
  bay: [row, stuccoGray, cottage, glass, artDeco, loft],
  winter: [frost, baroque, stuccoGray, frost, warehouse],
  farm: [cottage, row, tile, barn, warehouse],
  prairie: [cottage, barn, timber, row, barn],
};
export function kitFor(a, style) {
  const catalog = kits[style];
  return catalog[Math.floor(a.variant * catalog.length) % catalog.length];
}
