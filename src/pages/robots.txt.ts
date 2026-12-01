import type { APIRoute } from 'astro'

/** robots.txt mengikuti domain situs (SITE_URL), sehingga alamat sitemap selalu benar. Content-Signal (contentsignals.org) menyatakan konten boleh dipakai untuk pencarian dan jawaban AI. */
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
Disallow: /cari.json

Sitemap: ${new URL('/sitemap.xml', site)}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
