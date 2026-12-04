/**
 * Karosel teratas beranda (src/components/Karosel.astro): geser dengan sentuh/gulir (scroll-snap), tombol, titik penanda,
 * dan putar otomatis yang berhenti saat disentuh, difokus, atau bila pengguna memilih mengurangi animasi.
 * Isinya dimuat ulang dari API Informasi Pelanggan agar sama dengan aplikasi Tirta Patriot Mobile.
 */
import { fetchPengumuman, isGangguan, type Pengumuman } from '../lib/info-pelanggan'
import { el } from './dom'
import { paragraphs } from './gangguan'
import { reducedMotion } from './motion'

const INTERVAL = 6000

/** Dipanggil setelah gambar selesai dimuat dan didekode (juga bila gagal, agar bingkai tidak menggantung). */
function reveal (img: HTMLImageElement, done?: () => void): void {
  const show = (): void => {
    img.setAttribute('data-termuat', '')
    done?.()
  }
  if (img.hasAttribute('data-termuat')) {
    done?.()
  } else if (img.complete) {
    void img.decode().then(show, show)
  } else {
    img.addEventListener('load', () => void img.decode().then(show, show), { once: true })
    img.addEventListener('error', show, { once: true })
  }
}

// pengguna sudah menyentuh, mengetik, atau menggulir halaman sebelum karosel siap
let halamanDipakai = false
for (const type of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']) {
  window.addEventListener(type, () => { halamanDipakai = true }, { passive: true, once: true, capture: true })
}

// batas tunggu agar karosel tetap tampil bila ada gambar yang tak kunjung selesai (koneksi sangat lambat)
const MAX_WAIT = 12000

// karosel baru terbuka sekian lama setelah animasi judul hero (h1 .line-mask) selesai
const AFTER_HEADLINE = 2000

/** Beri tahu bahwa karosel sudah tampil sepenuhnya (sekali saja). */
function announce (root: HTMLElement): void {
  if (!root.hasAttribute('data-tampil')) {
    root.setAttribute('data-tampil', '')
    root.dispatchEvent(new CustomEvent('karosel:tampil'))
  }
}

const SAPU = 1500

/** Poster tersingkap oleh tepi bergelombang yang menyapu dari bawah ke atas; clip-path dilepas setelah selesai. */
function sapuGelombang (track: HTMLElement, done: () => void): void {
  const { clientWidth: w, clientHeight: h } = track
  const start = performance.now()
  const step = (now: number): void => {
    const p = Math.min(1, (now - start) / SAPU)
    const e = 1 - (1 - p) ** 3
    const y = h * (1.15 - e * 1.3)
    const amp = w * 0.027 * (1 - p * 0.4)
    const phase = p * 14
    let d = `M0 ${h} L0 ${y}`
    for (let x = 0; x <= w; x += 20) {
      d += ` L${x} ${y + Math.sin(x / w * Math.PI * 4 + phase) * amp}`
    }
    track.style.clipPath = `path('${d} L${w} ${h} Z')`
    if (p < 1) {
      requestAnimationFrame(step)
    } else {
      track.style.clipPath = ''
      done()
    }
  }
  track.style.clipPath = `path('M0 ${h} L${w} ${h} Z')`
  requestAnimationFrame(step)
}

/** Tampilkan karosel setelah semua gambar slidenya siap; bila tak ada gambar, langsung. */
function openWhenReady (root: HTMLElement, track: HTMLElement): void {
  if (root.hasAttribute('data-siap')) {
    return
  }
  let opened = false
  const open = (): void => {
    if (opened) {
      return
    }
    opened = true
    const editing = document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea, select, [contenteditable]')
    if (!(halamanDipakai || editing || window.scrollY > 8)) {
      const instant = reducedMotion()
      root.toggleAttribute('data-diam', instant)
      // satu frame untuk keadaan awal sebelum transisi dimulai
      requestAnimationFrame(() => {
        root.setAttribute('data-siap', '')
        if (instant) {
          announce(root)
          return
        }
        // putar otomatis menunggu sapuan selesai
        sapuGelombang(track, () => announce(root))
      })
      return
    }
    // pengguna sudah memakai halaman: sisipkan karosel seketika lalu geser gulir sebesar tingginya (dalam satu frame,
    // sebelum digambar) agar isi yang sedang dilihat atau diketik tidak berpindah tempat
    const html = document.documentElement
    html.style.overflowAnchor = 'none'
    root.setAttribute('data-diam', '')
    root.setAttribute('data-siap', '')
    window.scrollBy({ top: root.offsetHeight, behavior: 'instant' })
    requestAnimationFrame(() => { html.style.overflowAnchor = '' })
    announce(root)
  }
  // gambar bisa selesai lebih cepat dari judul hero: buka AFTER_HEADLINE setelah animasi judul berakhir
  // (langsung bila animasi dikurangi atau judul tidak beranimasi)
  const openAfterIntro = (): void => {
    const now = Number(document.timeline.currentTime ?? 0)
    const headline = reducedMotion() ? [] : [...document.querySelectorAll('h1 .line-mask > span')]
    const ends = headline.flatMap(node => node.getAnimations()).map(animation =>
      Number(animation.startTime ?? now) + Number(animation.effect?.getComputedTiming().endTime ?? 0))
    const wait = ends.length > 0 ? Math.max(...ends) + AFTER_HEADLINE - now : 0
    if (wait > 0) {
      window.setTimeout(open, wait)
    } else {
      open()
    }
  }
  const images = [...track.querySelectorAll<HTMLImageElement>('.karosel-gambar')]
  let remaining = images.length
  if (remaining === 0) {
    openAfterIntro()
    return
  }
  window.setTimeout(open, MAX_WAIT)
  for (const img of images) {
    reveal(img, () => {
      remaining -= 1
      if (remaining === 0) {
        openAfterIntro()
      }
    })
  }
}

function slideFor (item: Pengumuman, index: number, total: number): HTMLLIElement {
  const image = item.cover_image || item.image || ''

  const open = el('button', 'mx-auto block w-full max-w-[calc((100svh-4.25rem-clamp(36px,6vw,84px)-2.75rem)*16/9)] cursor-pointer overflow-hidden')
  if (image) {
    const img = el('img', 'karosel-gambar block aspect-video w-full object-cover')
    img.src = image
    img.alt = ''
    img.width = 1280
    img.height = 720
    img.loading = 'eager'
    img.fetchPriority = index === 0 ? 'high' : 'low'
    open.append(img)
  } else {
    open.append(el('span', 'grid aspect-video w-full place-items-center p-8 text-center text-title font-extrabold text-white', item.title))
  }
  open.type = 'button'
  open.setAttribute('aria-label', `${item.title}, ${item.date}`)
  open.dataset.karoselOpen = ''
  open.dataset.title = item.title
  open.dataset.tanggal = item.date
  open.dataset.image = image
  open.toggleAttribute('data-gangguan', isGangguan(item))

  // isi API ditampilkan sebagai teks polos, tidak pernah sebagai HTML
  const detail = el('template')
  detail.dataset.karoselDetail = ''
  detail.content.append(el('div', 'grid gap-3', ...paragraphs(item.description).map(text => el('p', '', text))))

  const slide = el('li', 'w-full shrink-0 snap-start pb-[calc(clamp(36px,6vw,84px)+2.75rem)]')
  slide.append(open, detail)
  slide.setAttribute('aria-roledescription', 'slide')
  slide.setAttribute('aria-label', `${index + 1} dari ${total}`)
  slide.dataset.karoselSlide = item.id
  return slide
}

async function refresh (root: HTMLElement, track: HTMLElement): Promise<boolean> {
  let items: Pengumuman[]
  try {
    items = await fetchPengumuman()
  } catch {
    return false
  }
  const ids = items.map(item => item.id).join(',')
  if (ids === root.dataset.karoselIds) {
    return false
  }
  root.dataset.karoselIds = ids
  track.replaceChildren(...items.map((item, index) => slideFor(item, index, items.length)))
  track.scrollLeft = 0
  root.hidden = items.length === 0
  return true
}

function openDetail (root: HTMLElement, trigger: HTMLElement): void {
  const dialog = root.querySelector<HTMLDialogElement>('[data-karosel-dialog]')
  const template = trigger.closest('li')?.querySelector<HTMLTemplateElement>('[data-karosel-detail]')
  if (!dialog || !template) {
    return
  }
  const { title = '', tanggal = '', image = '' } = trigger.dataset
  const gangguan = trigger.hasAttribute('data-gangguan')

  const img = dialog.querySelector<HTMLImageElement>('[data-karosel-dialog-image]')
  if (img) {
    img.hidden = !image
    img.src = image
  }
  dialog.querySelector<HTMLElement>('[data-karosel-dialog-title]')!.textContent = title
  dialog.querySelector<HTMLElement>('[data-karosel-dialog-tanggal]')!.textContent = tanggal
  dialog.querySelector<HTMLElement>('[data-karosel-dialog-body]')!.replaceChildren(template.content.cloneNode(true))
  for (const node of dialog.querySelectorAll<HTMLElement>('[data-karosel-dialog-gangguan], [data-karosel-dialog-link]')) {
    node.hidden = !gangguan
  }
  dialog.showModal()
  dialog.scrollTop = 0
}

export function initKarosel (): void {
  const root = document.querySelector<HTMLElement>('[data-karosel]')
  const track = root?.querySelector<HTMLElement>('[data-karosel-track]')
  if (!root || !track) {
    return
  }
  const controls = root.querySelector<HTMLElement>('[data-karosel-controls]')
  const dots = root.querySelector<HTMLElement>('[data-karosel-dots]')
  const play = root.querySelector<HTMLButtonElement>('[data-karosel-play]')
  const dialog = root.querySelector<HTMLDialogElement>('[data-karosel-dialog]')

  const slides = (): HTMLElement[] => [...track.querySelectorAll<HTMLElement>('[data-karosel-slide]')]
  // jumlah posisi berhenti: slide terakhir yang masih bisa menjadi slide pertama yang terlihat
  const stops = (): number => {
    const all = slides()
    const width = all[0]?.offsetWidth ?? 0
    const perView = width ? Math.max(1, Math.round(track.clientWidth / width)) : 1
    return Math.max(1, all.length - perView + 1)
  }
  const current = (): number => {
    const all = slides()
    const left = track.scrollLeft
    let best = 0
    all.forEach((slide, index) => {
      if (Math.abs(slide.offsetLeft - left) < Math.abs((all[best]?.offsetLeft ?? 0) - left)) {
        best = index
      }
    })
    return Math.min(best, stops() - 1)
  }
  const go = (index: number): void => {
    const count = stops()
    const target = slides()[((index % count) + count) % count]
    if (target) {
      track.scrollTo({ left: target.offsetLeft, behavior: reducedMotion() ? 'auto' : 'smooth' })
    }
  }

  const renderDots = (): void => {
    const count = stops()
    if (controls) {
      controls.hidden = count < 2
    }
    if (!dots) {
      return
    }
    const active = current()
    dots.replaceChildren(...(count < 2 ? [] : Array.from({ length: count }, (_, index) => {
      const dot = el('button', `h-2.5 cursor-pointer rounded-full transition-all duration-300 ${index === active ? 'w-7 bg-white' : 'w-2.5 bg-white/45 hover:bg-white/75'}`)
      dot.type = 'button'
      dot.setAttribute('aria-label', `Tampilkan slide ${index + 1}`)
      dot.toggleAttribute('aria-current', index === active)
      dot.addEventListener('click', () => go(index))
      return dot
    })))
  }

  let frame = 0
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(renderDots)
  }, { passive: true })
  new ResizeObserver(renderDots).observe(track)

  root.querySelector('[data-karosel-prev]')?.addEventListener('click', () => go(current() - 1))
  root.querySelector('[data-karosel-next]')?.addEventListener('click', () => go(current() + 1))
  track.addEventListener('click', event => {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-karosel-open]')
    if (trigger) {
      openDetail(root, trigger)
    }
  })
  // klik di luar isi dialog menutupnya
  dialog?.addEventListener('click', event => {
    if (event.target === dialog) {
      dialog.close()
    }
  })

  // putar otomatis: berhenti selama disentuh/difokus/dialog terbuka; tombol jeda menghentikannya sepenuhnya
  let paused = reducedMotion()
  let hovering = false
  let focused = false
  const setPaused = (value: boolean): void => {
    paused = value
    play?.toggleAttribute('data-paused', value)
    play?.setAttribute('aria-label', value ? 'Putar otomatis' : 'Hentikan putar otomatis')
  }
  setPaused(paused)
  play?.addEventListener('click', () => setPaused(!paused))
  root.addEventListener('pointerenter', () => { hovering = true })
  root.addEventListener('pointerleave', () => { hovering = false })
  root.addEventListener('focusin', () => { focused = true })
  root.addEventListener('focusout', event => { focused = root.contains(event.relatedTarget as Node | null) })
  track.addEventListener('touchstart', () => setPaused(true), { passive: true })
  // dimulai setelah karosel selesai muncul, supaya slide pertama mendapat waktu tayang penuh
  const startAutoplay = (): void => {
    window.setInterval(() => {
      if (!paused && !hovering && !focused && !document.hidden && !dialog?.open && stops() > 1) {
        go(current() + 1)
      }
    }, INTERVAL)
  }
  if (root.hasAttribute('data-tampil')) {
    startAutoplay()
  } else {
    root.addEventListener('karosel:tampil', startAutoplay, { once: true })
  }

  const watchImages = (): void => {
    for (const img of track.querySelectorAll<HTMLImageElement>('.karosel-gambar')) {
      reveal(img)
    }
  }
  watchImages()
  openWhenReady(root, track)
  renderDots()
  void refresh(root, track).then(changed => {
    if (changed) {
      watchImages()
      openWhenReady(root, track)
      renderDots()
    }
  })
}
