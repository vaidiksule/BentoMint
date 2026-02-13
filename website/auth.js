// website/auth.js
// Supabase Configuration
const SUPABASE_URL = "https://uzslnyfrezqxnqtlwbpn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Auth UI Logic
const authSection = document.getElementById("auth-section");

async function updateAuthUI() {
    const { data: { session } } = await sb.auth.getSession();

    if (session) {
        const user = session.user;
        const avatarUrl = user.user_metadata.avatar_url || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop";

        authSection.innerHTML = `
            <div class="user-profile">
                <img src="${avatarUrl}" alt="${user.email}" class="user-avatar">
                <button id="btn-signout" class="btn-signout">Sign Out</button>
            </div>
        `;

        document.getElementById("btn-signout").onclick = signOut;
    } else {
        authSection.innerHTML = `
            <button id="btn-signin" class="btn-ghost">Sign In</button>
        `;
        document.getElementById("btn-signin").onclick = signInWithGoogle;
    }
}

async function signInWithGoogle() {
    const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: window.location.href // This will now point to bentomint.dev or localhost dynamically
        }
    });

    if (error) {
        console.error("Error signing in:", error.message);
        alert("Login failed. Check console for details.");
    }
}

async function signOut() {
    const { error } = await sb.auth.signOut();
    if (error) console.error("Error signing out:", error.message);
    updateAuthUI();
}

// Initial session check
updateAuthUI().then(() => {
    // Proactively check and broadcast current session
    sb.auth.getSession().then(({ data: { session } }) => {
        if (session) broadcastSession(session);
    });
});

function broadcastSession(session) {
    console.log("Broadcasting session to extension:", !!session);
    window.postMessage({
        type: "BENTOMINT_SESSION",
        session: session
    }, "*");
}

// Listen for auth changes
sb.auth.onAuthStateChange((event, session) => {
    updateAuthUI();
    broadcastSession(session);

    // Clean up URL hash after successful login
    if (event === 'SIGNED_IN' && window.location.hash) {
        history.replaceState(null, null, window.location.pathname);
    }
});

// Trigger sign-in from pricing
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-signin-trigger')) {
        signInWithGoogle();
    }
});

// Polar.sh Integration (Placeholder)
async function initiateCheckout() {
    // You will replace this with your Polar.sh checkout link or SDK call
    // Example: window.location.href = "https://polar.sh/your-product-link";
    alert("Polar.sh checkout would initiate here. Please set your product link in auth.js");
}
