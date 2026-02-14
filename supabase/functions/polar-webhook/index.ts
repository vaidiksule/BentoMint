import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req: Request) => {
    try {
        const webhookSecret = Deno.env.get('POLAR_WEBHOOK_SECRET')
        const body = await req.text()

        // 1. Verify Webhook Signature
        if (webhookSecret) {
            const webhookId = req.headers.get('webhook-id') || req.headers.get('x-webhook-id')
            const webhookTimestamp = req.headers.get('webhook-timestamp') || req.headers.get('x-webhook-timestamp')
            const webhookSignature = req.headers.get('webhook-signature') || req.headers.get('polar-signature') || req.headers.get('x-webhook-signature')

            if (!webhookId || !webhookTimestamp || !webhookSignature) {
                console.error('Missing webhook headers. Received:', [...req.headers.keys()])
                return new Response(JSON.stringify({ error: 'Missing headers' }), { status: 401 })
            }

            const cleanSecret = webhookSecret.includes('_') ? webhookSecret.split('_').pop()! : webhookSecret;
            const msg = `${webhookId}.${webhookTimestamp}.${body}`
            const encoder = new TextEncoder()

            // Try both: literal secret AND base64 decoded secret
            const secretsToTry = [encoder.encode(cleanSecret)]
            try {
                const binaryString = atob(cleanSecret);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
                secretsToTry.push(bytes)
            } catch (e) { /* not base64 */ }

            let authenticated = false;
            for (const sToTry of secretsToTry) {
                const key = await crypto.subtle.importKey('raw', sToTry, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
                const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(msg))
                const sigBase64 = btoa(String.fromCharCode(...new Uint8Array(sigBuffer)))

                const receivedList = webhookSignature.split(' ').map(s => s.includes(',') ? s.split(',')[1] : s)
                if (receivedList.some(s => s === sigBase64)) {
                    authenticated = true;
                    break;
                }
            }

            if (!authenticated) {
                console.error('Signature Mismatch after trying all formats.')
                return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401 })
            }
        }

        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const payload = JSON.parse(body)
        const { type, data } = payload
        console.log(`--- Event Received: ${type} ---`)

        // Handle successful purchase events
        if (type === 'order.created' || type === 'checkout.session.completed' || type === 'benefit_grant.created') {
            const email = data.customer_email || data.email || data.customer?.email || data.order?.customer_email
            const userId = data.reference_id || data.metadata?.user_id || data.customer?.external_id || data.order?.customer?.external_id || data.metadata?.client_reference_id

            console.log(`Discovery -> User: ${userId}, Email: ${email}`)

            let targetUser = null
            if (userId) {
                targetUser = { id: userId }
            } else if (email) {
                const { data: { user } } = await supabase.auth.admin.getUserByEmail(email)
                targetUser = user
            }

            if (targetUser) {
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({ plan_type: 'pro', updated_at: new Date().toISOString() })
                    .eq('id', targetUser.id)

                if (updateError) throw updateError
                console.log(`✅ UPGRADE COMPLETE: ${targetUser.id}`)
                return new Response(JSON.stringify({ success: true }), { status: 200 })
            } else {
                console.warn('Could not identify user to upgrade.')
            }
        }
        return new Response(JSON.stringify({ received: true }), { status: 200 })
    } catch (err: any) {
        console.error('Webhook error:', err.message)
        return new Response(JSON.stringify({ error: err.message }), { status: 500 })
    }
})
