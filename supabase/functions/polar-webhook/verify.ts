// Pure helpers for the Polar webhook, kept separate so they can be tested.
export const PRO_PRODUCT_ID = '8bcad3d1-656b-4617-bfa2-e5eb204676cb' // BentoMint Pro, $39 once
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function same(a: string, b: string): boolean {
    if (a.length !== b.length) return false
    let diff = 0
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
    return diff === 0
}

/** Polar signs `id.timestamp.body` with HMAC-SHA256. Older secrets use the whole string as the key, newer ones the base64 part. */
export async function isSigned(secret: string, headers: Headers, body: string, now = Date.now()): Promise<boolean> {
    const id = headers.get('webhook-id'), ts = headers.get('webhook-timestamp'), sig = headers.get('webhook-signature')
    if (!secret || !id || !ts || !sig) return false
    if (!(Math.abs(now / 1000 - Number(ts)) <= 300)) return false
    const enc = new TextEncoder()
    const keys: Uint8Array[] = [enc.encode(secret)]
    try {
        const raw = atob(secret.replace(/^whsec_/, ''))
        if (raw.length >= 16) keys.push(Uint8Array.from(raw, (c) => c.charCodeAt(0)))
    } catch { /* not base64, so only the older scheme applies */ }
    const received = sig.split(' ').filter((s) => s.startsWith('v1,')).map((s) => s.slice(3))
    for (const k of keys) {
        const key = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
        const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${id}.${ts}.${body}`))
        const want = btoa(String.fromCharCode(...new Uint8Array(mac)))
        if (received.some((r) => same(r, want))) return true
    }
    return false
}

/** Only a paid order for BentoMint Pro may unlock Pro. */
// deno-lint-ignore no-explicit-any
export function proPurchase(payload: any): { userId: string | null; email: string | null } | null {
    const { type, data } = payload ?? {}
    if (type !== 'order.created' && type !== 'order.paid') return null
    if (!data || !(data.paid === true || data.status === 'paid')) return null
    if ((data.product_id ?? data.product?.id) !== PRO_PRODUCT_ID) return null
    const ref = [data.metadata?.reference_id, data.checkout?.metadata?.reference_id, data.customer?.external_id].find((v) => typeof v === 'string' && UUID.test(v))
    return { userId: ref ?? null, email: data.customer?.email?.toLowerCase() ?? null }
}
