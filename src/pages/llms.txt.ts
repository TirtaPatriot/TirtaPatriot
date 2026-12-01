import type { APIRoute } from 'astro'
import { buildLlmsTxt, LLMS_HEADERS } from '../lib/llms'

/** Indeks untuk model bahasa (https://llmstxt.org), mengikuti domain situs (SITE_URL). */
export const GET: APIRoute = async ({ site }) => new Response(await buildLlmsTxt(site!), { headers: LLMS_HEADERS })
