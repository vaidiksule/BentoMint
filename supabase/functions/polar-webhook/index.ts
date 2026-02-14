import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req: Request) => {
    try {
        const webhookSecret = Deno.env.get('POLAR_WEBHOOK_SECRET')
        const body = await req.text()

        // 1. Verify Webhook Signature
        if (webhookSecret) {
            const webhookId = req.headers.get('webhook-id')
            const webhookTimestamp = req.headers.get('webhook-timestamp')
            const webhookSignature = req.headers.get('webhook-signature')

            if (!webhookId || !webhookTimestamp || !webhookSignature) {
                console.error('Missing webhook headers')
                return new Response(JSON.stringify({ error: 'Missing headers' }), { status: 401 })
            }

            // Cleanup secret prefix if present
            const cleanSecret = webhookSecret.includes('_') ? webhookSecret.split('_').pop()! : webhookSecret;

            const msg = `${webhookId}.${webhookTimestamp}.${body}`
            const encoder = new TextEncoder()

            // Convert base64 secret to Uint8Array
            let keyData;
            try {
                // Try decoding as base64 (standard for Polar/Svix)
                const binaryString = atob(cleanSecret);
                keyData = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    keyData[i] = binaryString.charCodeAt(i);
                }
            } catch (e) {
                // Fallback to plain string if not base64
                keyData = encoder.encode(cleanSecret);
            }

            const key = await crypto.subtle.importKey(
                'raw',
                keyData,
                { name: 'HMAC', hash: 'SHA-256' },
                false,
                ['sign']
            )

            const signatureBuffer = await crypto.subtle.sign(
                'HMAC',
                key,
                encoder.encode(msg)
            )

            const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)))

            // Polar sends: v1,base64_sig
            const signatures = webhookSignature.split(' ').map(s => s.includes(',') ? s.split(',')[1] : s)
            const isValid = signatures.some(s => s === signatureBase64)

            if (!isValid) {
                console.error('--- SIGNATURE ERROR ---')
                console.error('Expected (Base64):', signatureBase64)
                console.error('Received (List):', signatures)
                console.error('Webhook ID:', webhookId)
                // In production, you'd keep this 401. 
                // For this ONE deploy, let's log it and return 401.
                return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401 })
            }
        }

        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const payload = JSON.parse(body)
        const { type, data } = payload
        console.log(`--- Event: ${type} ---`)

        // Handle successful purchase events
        if (type === 'order.created' || type === 'checkout.session.completed' || type === 'benefit_grant.created') {
            // Find identifiers in order or checkout data
            const email = data.customer_email || data.email || data.customer?.email || (data.order?.customer_email)
            const userId = data.reference_id || data.metadata?.user_id || data.customer?.external_id || (data.order?.customer?.external_id) || data.metadata?.client_reference_id

            console.log(`Found UserID: ${userId}, Email: ${email}`)

            let targetUser = null

            if (userId && userId.length > 20) { // Simple UUID check
                targetUser = { id: userId }
                console.log(`Identified via ID: ${userId}`)
            } else if (email) {
                console.log(`Searching via email: ${email}`)
                const { data: { user }, error: userError } = await supabase.auth.admin.getUserByEmail(email)
                if (!userError && user) {
                    targetUser = user
                } else {
                    console.error('Supabase user search failed:', userError?.message)
                }
            }

            if (targetUser) {
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({
                        plan_type: 'pro',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', targetUser.id)

                if (updateError) throw updateError
                console.log(`PRO UPGRADE SUCCESS: ${targetUser.id}`)
                return new Response(JSON.stringify({ success: true, upgraded: targetUser.id }), { status: 200 })
            } else {
                console.warn('COULD NOT IDENTIFY USER. Paylod was:', JSON.stringify(data))
            }
        }

        return new Response(JSON.stringify({ received: true }), { status: 200 })
    } catch (err: any) {
        console.error('WEBHOOK EXCEPTION:', err.message)
        return new Response(JSON.stringify({ error: err.message }), { status: 500 })
    }
})
