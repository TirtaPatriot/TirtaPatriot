/** Bahan llms.txt dan llms-full.txt: ringkasan situs untuk model bahasa, dibuat saat build dari konten di repo. */
import { getCollection } from 'astro:content'
import { getArtikel, type Jenis, JENIS } from './artikel'
import { ADDRESS, CONTACTS, HOURS, SITE_DESCRIPTION, SITE_LEGAL_NAME, SITE_NAME } from './site'

export const LLMS_HEADERS = { 'Content-Type': 'text/plain; charset=utf-8' }

type Tautan = { judul: string, path: string, ringkasan: string }

/** Layanan dan informasi yang dapat dipakai publik (tanpa data per pelanggan). */
const LAYANAN: Tautan[] = [
  { judul: 'Cek tagihan air', path: '/pelanggan/tagihan', ringkasan: 'Rincian rekening dan tagihan yang belum dibayar, dicari dengan nomor pelanggan.' },
  { judul: 'Tarif air dan simulasi tagihan', path: '/pelanggan/tarif', ringkasan: 'Tarif tiap golongan pelanggan dan perkiraan tagihan dari pemakaian bulanan.' },
  { judul: 'Pendaftaran sambungan baru', path: '/pelanggan/pendaftaran', ringkasan: 'Daftar sambungan air baru secara online dan pantau status permohonan.' },
  { judul: 'Pengaduan', path: '/pelanggan/pengaduan', ringkasan: 'Laporkan air mati, air keruh, atau kendala sambungan rumah, lalu lacak dengan nomor tiket.' },
  { judul: 'Lapor kebocoran', path: '/pelanggan/lapor-kebocoran', ringkasan: 'Laporkan pipa bocor di jalan atau fasilitas umum dengan foto dan titik lokasi.' },
  { judul: 'Catat meter mandiri', path: '/pelanggan/catat-meter', ringkasan: 'Laporkan angka meter air sendiri dengan foto dari kamera.' },
  { judul: 'Perubahan data pelanggan', path: '/pelanggan/ubah-data', ringkasan: 'Ajukan perubahan nama, alamat, dan layanan lain secara online.' },
  { judul: 'Riwayat pemakaian dan pembayaran', path: '/pelanggan/riwayat', ringkasan: 'Grafik pemakaian 12 bulan dan rekening yang sudah dibayar.' },
  { judul: 'Gangguan layanan', path: '/informasi/gangguan-layanan', ringkasan: 'Pekerjaan perbaikan dan gangguan aliran air yang sedang ditangani.' },
  { judul: 'Tempat pembayaran', path: '/informasi/tempat-pembayaran', ringkasan: 'Bank, mitra, virtual account, dan loket kantor untuk membayar rekening air.' },
  { judul: 'Peta layanan', path: '/informasi/peta-layanan', ringkasan: 'Jaringan pipa, zona layanan, dan lokasi kantor pelayanan.' },
  { judul: 'Kinerja layanan', path: '/informasi/kinerja-layanan', ringkasan: 'Jumlah pelanggan, air terjual, dan sambungan baru dalam angka.' },
]

const PROFIL: Tautan[] = [
  { judul: 'Sejarah', path: '/perusahaan/sejarah', ringkasan: 'Perjalanan melayani air bersih masyarakat Kota Bekasi.' },
  { judul: 'Visi & Misi', path: '/perusahaan/visi-misi', ringkasan: 'Arah dan komitmen layanan air minum.' },
  { judul: 'Manajemen', path: '/perusahaan/manajemen', ringkasan: 'Jajaran direksi serta susunan organisasi dan tata kerja.' },
  { judul: 'Kontak', path: '/perusahaan/kontak', ringkasan: 'Telepon, WhatsApp, email, media sosial, dan unit pelayanan.' },
  { judul: 'Kebijakan privasi dan ketentuan layanan', path: '/informasi/privacy-policy', ringkasan: 'Kebijakan privasi dan ketentuan layanan digital.' },
]

const url = (site: URL, path: string): string => new URL(path, site).toString()
const link = (site: URL, item: Tautan): string => `- [${item.judul}](${url(site, item.path)}): ${item.ringkasan}`
const oneLine = (value: string): string => value.replace(/\s+/g, ' ').trim()

function pengantar (site: URL): string {
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Situs resmi ${SITE_LEGAL_NAME}, berbahasa Indonesia. Pelanggan dapat mengecek tagihan, melihat tarif, mendaftar sambungan baru, melapor gangguan atau kebocoran, dan membaca berita serta edukasi air bersih. Situs hanya memuat informasi umum dan angka agregat; data per pelanggan tidak pernah dipublikasikan.

- Alamat: ${ADDRESS}
- Jam layanan kantor: ${HOURS}
${CONTACTS.map(contact => `- ${contact.title}: ${contact.value}`).join('\n')}
- Situs: ${url(site, '/')}`
}

async function artikelTerbit () {
  const [berita, edukasi] = await Promise.all([getArtikel('berita'), getArtikel('edukasi')])
  return { berita, edukasi }
}

/** /llms.txt: indeks ringkas berisi tautan ke halaman penting dan artikel terbaru (https://llmstxt.org). */
export async function buildLlmsTxt (site: URL): Promise<string> {
  const { berita, edukasi } = await artikelTerbit()
  const artikel = (jenis: Jenis, entries: typeof berita) => entries.map(entry => `- [${entry.data.judul}](${url(site, `/${entry.id}`)}): ${oneLine(entry.data.ringkasan ?? JENIS[jenis].lead)}`)

  return `${pengantar(site)}

## Layanan pelanggan

${LAYANAN.map(item => link(site, item)).join('\n')}

## Profil perusahaan

${PROFIL.map(item => link(site, item)).join('\n')}

## Edukasi

${artikel('edukasi', edukasi).join('\n')}

## Berita terbaru

${artikel('berita', berita.slice(0, 20)).join('\n')}

## Optional

- [Isi lengkap situs dalam satu berkas](${url(site, '/llms-full.txt')}): profil, visi misi, dan seluruh artikel dalam teks.
- [Semua berita](${url(site, '/berita')})
- [Umpan RSS](${url(site, '/rss.xml')}): 30 berita dan materi edukasi terbaru.
- [Sitemap](${url(site, '/sitemap.xml')})
`
}

/** Markdown artikel tanpa gambar; judul terdangkal diturunkan ke `tingkat` agar tidak bentrok dengan judul bagian. */
function bersih (markdown: string, tingkat: number): string {
  const levels = [...markdown.matchAll(/^(#{1,6})\s/gm)].map(match => match[1]!.length)
  const geser = tingkat - Math.min(...levels, tingkat)
  return markdown
    .replace(/^\s*!\[[^\]]*\]\([^)]*\)\s*$/gm, '')
    .replace(/^(#{1,6})\s/gm, (_, hashes: string) => `${'#'.repeat(Math.min(6, hashes.length + geser))} `)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** /llms-full.txt: profil perusahaan dan seluruh artikel terbit dalam satu berkas teks. */
export async function buildLlmsFullTxt (site: URL): Promise<string> {
  const { berita, edukasi } = await artikelTerbit()
  const halaman = (await getCollection('halaman')).toSorted((a, b) => a.id.localeCompare(b.id))
  const direksi = await getCollection('direksi')
  const bagianArtikel = (entries: typeof berita) => entries.map(entry => {
    const tanggal = entry.data.terbit.toISOString().slice(0, 10)
    return `### ${entry.data.judul}\n\nSumber: ${url(site, `/${entry.id}`)}\nTerbit: ${tanggal}\n\n${bersih(entry.body ?? '', 4)}`
  }).join('\n\n')

  return `${pengantar(site)}

## Layanan pelanggan

${LAYANAN.map(item => link(site, item)).join('\n')}

## Direksi

${direksi.map(entry => `- ${entry.data.nama}: ${entry.data.jabatan}`).join('\n')}

## Profil perusahaan

${halaman.map(entry => `### ${entry.data.judul}\n\nSumber: ${url(site, `/perusahaan/${entry.id}`)}\n\n${bersih(entry.body ?? '', 4)}`).join('\n\n')}

## Edukasi

${bagianArtikel(edukasi)}

## Berita

${bagianArtikel(berita)}
`
}
