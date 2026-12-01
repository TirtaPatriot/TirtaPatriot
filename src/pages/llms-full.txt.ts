import type { APIRoute } from 'astro'
import { buildLlmsFullTxt, LLMS_HEADERS } from '../lib/llms'

/** Isi situs (profil dan seluruh artikel) dalam satu berkas teks untuk model bahasa. */
export const GET: APIRoute = async ({ site }) => new Response(await buildLlmsFullTxt(site!), { headers: LLMS_HEADERS })
