import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { isSigned, proPurchase } from './verify.ts'

const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req: Request) => {
    if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' })
    const body = await req.text()
    // Never process an unsigned request, even if the secret is missing.
    if (!await isSigned(Deno.env.get('POLAR_WEBHOOK_SECRET') ?? '', req.headers, body)) {
        console.error('Rejected: signature did not match POLAR_WEBHOOK_SECRET')
        return reply(401, { error: 'Invalid signature' })
    }
    try {
        const buyer = proPurchase(JSON.parse(body))
        if (!buyer) return reply(200, { received: true, info: 'Not a paid BentoMint Pro order' })

        const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
        const upgrade = async (id: string) => {
            const { data, error } = await db.from('profiles')
                .update({ plan_type: 'pro', updated_at: new Date().toISOString() }).eq('id', id).select('id')
            if (error) throw error
            return data.length > 0
        }

        if (buyer.userId && await upgrade(buyer.userId)) return reply(200, { upgraded: true })
        for (let page = 1; buyer.email && page <= 100; page++) {
            const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
            if (error) throw error
            const user = data.users.find((u) => u.email?.toLowerCase() === buyer.email)
            if (user && await upgrade(user.id)) return reply(200, { upgraded: true })
            if (data.users.length < 1000) break
        }
        console.error('Paid Pro order without a matching account. Upgrade it by hand.')
        return reply(200, { received: true, info: 'No matching account' })
    } catch (err) {
        console.error('Webhook error:', err instanceof Error ? err.message : err)
        return reply(500, { error: 'Could not process the order' }) // Polar will retry
    }
})
