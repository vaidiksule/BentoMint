import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req: Request) => {
    try {
        const webhookSecret = Deno.env.get('POLAR_WEBHOOK_SECRET')
        const body = await req.text()

        // 1. Verify Webhook Signature (Manual implementation to avoid bundling issues)
        if (webhookSecret) {
            const webhookId = req.headers.get('webhook-id')
            const webhookTimestamp = req.headers.get('webhook-timestamp')
            const webhookSignature = req.headers.get('webhook-signature')

            if (!webhookId || !webhookTimestamp || !webhookSignature) {
                return new Response(JSON.stringify({ error: 'Missing headers' }), { status: 401 })
            }

            // Standard Webhooks signature verification
            const msg = `${webhookId}.${webhookTimestamp}.${body}`
            const encoder = new TextEncoder()
            const key = await crypto.subtle.importKey(
                'raw',
                encoder.encode(webhookSecret),
                { name: 'HMAC', hash: 'SHA-256' },
                false,
                ['sign']
            )
            const signatureBuffer = await crypto.subtle.sign(
                'HMAC',
                key,
                encoder.encode(msg)
            )

            // Convert signature to base64
            const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)))

            // Polar signatures might have multiple versions comma separated, or just the base64
            // Checking if the signature matches any of the provided ones
            const signatures = webhookSignature.split(' ').map(s => s.split(',')[1] || s)
            const isValid = signatures.some(s => s === signatureBase64)

            if (!isValid) {
                console.error('Webhook verification failed')
                return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401 })
            }
        }

        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const payload = JSON.parse(body)
        console.log('Received webhook:', payload)

        const { type, data } = payload

        // Handle both 'order.created' and 'checkout.session.completed' events
        if (type === 'order.created' || type === 'checkout.session.completed') {
            const email = data.customer_email || data.email || data.customer?.email
            const userId = data.reference_id || data.metadata?.user_id

            if (!email && !userId) {
                throw new Error('No email or user identifier found in payload')
            }

            console.log(`Processing Pro upgrade for: ${userId || email}`)

            // 1. Identify user (either by ID if reference_id was passed, or by email)
            let userToUpgrade = null

            if (userId) {
                // If we have the reference_id, it's the exact Supabase User ID
                userToUpgrade = { id: userId }
            } else if (email) {
                // Fallback to searching by email if reference_id is missing
                const { data: { user }, error: userError } = await supabase.auth.admin.getUserByEmail(email)
                if (userError) {
                    console.error(`Error finding user by email ${email}:`, userError.message)
                } else {
                    userToUpgrade = user
                }
            }

            if (userToUpgrade) {
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({
                        plan_type: 'pro',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', userToUpgrade.id)

                if (updateError) throw updateError
                console.log(`Successfully upgraded user ${userToUpgrade.id} to Pro`)
            } else {
                console.log(`Could not identify user to upgrade (Email: ${email}, ID: ${userId})`)
            }
        }

        return new Response(JSON.stringify({ received: true }), {
            headers: { 'Content-Type': 'application/json' },
            status: 200,
        })
    } catch (err) {
        const e = err as Error
        console.error('Webhook error:', e.message)
        return new Response(JSON.stringify({ error: e.message }), {
            headers: { 'Content-Type': 'application/json' },
            status: 400,
        })
    }
})
