import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
    try {
        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        const payload = await req.json()
        console.log('Received webhook:', payload)

        const { type, data } = payload

        // Handle both 'order.created' and 'checkout.session.completed' events
        if (type === 'order.created' || type === 'checkout.session.completed') {
            const email = data.customer_email || data.email
            if (!email) throw new Error('No email found in payload')

            console.log(`Processing Pro upgrade for: ${email}`)

            // 1. Find user by email using Supabase Auth Admin API
            const { data: { user }, error: userError } = await supabase.auth.admin.getUserByEmail(email)

            if (userError) {
                console.error(`Error finding user ${email}:`, userError.message)
                // We return 200 anyway so Polar doesn't keep retrying for a user that might not exist yet
                return new Response(JSON.stringify({ error: 'User not found' }), { status: 200 })
            }

            if (user) {
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({ plan_type: 'pro', updated_at: new Date().toISOString() })
                    .eq('id', user.id)

                if (updateError) throw updateError
                console.log(`Successfully upgraded ${email} to Pro`)
            } else {
                console.log(`No user found with email ${email}`)
            }
        }

        return new Response(JSON.stringify({ received: true }), {
            headers: { 'Content-Type': 'application/json' },
            status: 200,
        })
    } catch (error) {
        console.error('Webhook error:', error.message)
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { 'Content-Type': 'application/json' },
            status: 400,
        })
    }
})
