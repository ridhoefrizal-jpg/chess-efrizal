// 7 level lawan komputer. Angka di sini hanya parameter mesin (UCI),
// BUKAN klaim rating. Yang tampil ke pemain hanya nama + deskripsi.
export interface Level {
  id: number
  name: string
  blurb: string
  skill: number // UCI "Skill Level" 0-20
  limitElo: number | null // UCI_Elo bila dibatasi, null = kekuatan penuh
  depth: number | null
  movetime: number // ms
}

export const LEVELS: Level[] = [
  { id: 1, name: 'Pemula', blurb: 'Sering salah langkah. Cocok untuk belajar.', skill: 0, limitElo: 1320, depth: 3, movetime: 200 },
  { id: 2, name: 'Santai', blurb: 'Main sederhana, kadang lengah.', skill: 3, limitElo: 1500, depth: 5, movetime: 300 },
  { id: 3, name: 'Menengah', blurb: 'Paham taktik dasar.', skill: 7, limitElo: 1700, depth: 7, movetime: 400 },
  { id: 4, name: 'Mahir', blurb: 'Jarang memberi hadiah gratis.', skill: 11, limitElo: 1950, depth: 9, movetime: 600 },
  { id: 5, name: 'Pakar', blurb: 'Taktik tajam, posisi rapi.', skill: 15, limitElo: 2300, depth: 11, movetime: 900 },
  { id: 6, name: 'Master', blurb: 'Hampir tanpa kesalahan.', skill: 19, limitElo: null, depth: 14, movetime: 1200 },
  { id: 7, name: 'Grandmaster', blurb: 'Kekuatan penuh mesin di perangkatmu.', skill: 20, limitElo: null, depth: null, movetime: 1800 },
]

export function getLevel(id: number): Level {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[2]
}
