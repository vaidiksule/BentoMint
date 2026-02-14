/**
 * TEST WEBHOOK CONNECTION
 * Run this with: node tests/test-webhook.js
 */

const crypto = require('crypto');

// 1. CONFIGURATION
const WEBHOOK_URL = "https://uzslnyfrezqxnqtlwbpn.supabase.co/functions/v1/polar-webhook";
const WEBHOOK_SECRET = "polar_whs_AKFovuTDQ53WX6QrboRKEOqtriFWL6JEAJuGw1uAtwx";

// 2. MOCK PAYLOAD (matching your benefit_grant.created)
const payload = {
    "type": "benefit_grant.created",
    "timestamp": new Date().toISOString(),
    "data": {
        "id": "test_event_" + Date.now(),
        "customer": {
            "email": "vaidiksule@gmail.com",
        },
        "user_id": "8c33d473-974f-4a8c-a3df-ab24a1766b2f"
    }
};

const body = JSON.stringify(payload);

// 3. GENERATE SIGNATURE (Matching Polar/Svix standard)
const webhookId = "msg_" + Math.random().toString(36).substring(7);
const timestamp = Math.floor(Date.now() / 1000).toString();

// Clean secret for base64 signing
const cleanSecret = WEBHOOK_SECRET.startsWith('polar_whs_')
    ? WEBHOOK_SECRET.split('_').pop()
    : WEBHOOK_SECRET;

const toSign = `${webhookId}.${timestamp}.${body}`;
const hmac = crypto.createHmac('sha256', Buffer.from(cleanSecret, 'base64'));
const signature = hmac.update(toSign).digest('base64');

// 4. SEND REQUEST
console.log('--- Sending Test Webhook ---');
console.log('URL:', WEBHOOK_URL);
console.log('Payload Email:', payload.data.customer.email);

fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'webhook-id': webhookId,
        'webhook-timestamp': timestamp,
        'webhook-signature': `v1,${signature}`
    },
    body: body
})
    .then(async res => {
        const data = await res.json();
        console.log('--- Response ---');
        console.log('Status:', res.status);
        console.log('Body:', JSON.stringify(data, null, 2));

        if (res.status === 200) {
            console.log('\n✅ SUCCESS: Connection and signature verified!');
        } else {
            console.log('\n❌ FAILED: Check the status and error above.');
        }
    })
    .catch(err => {
        console.error('\n❌ ERROR:', err.message);
    });
