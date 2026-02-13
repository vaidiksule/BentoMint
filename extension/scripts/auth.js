// extension/scripts/auth.js

const SUPABASE_URL = "https://uzslnyfrezqxnqtlwbpn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs";

async function getSession() {
    const data = await chrome.storage.local.get('sb_session');
    return data.sb_session;
}

async function getUserPlan() {
    const session = await getSession();
    if (!session || !session.user) return 'free';

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${session.user.id}&select=plan_type`, {
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${session.access_token}`
            }
        });
        const profiles = await response.json();
        return profiles[0]?.plan_type || 'free';
    } catch (e) {
        console.error("Error fetching plan:", e);
        return 'free';
    }
}

// Global export
window.BentoAuth = {
    getSession,
    getUserPlan
};
