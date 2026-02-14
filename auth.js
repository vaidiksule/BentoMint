// website/auth.js
// Supabase Configuration
const SUPABASE_URL = "https://uzslnyfrezqxnqtlwbpn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Auth UI Logic
const authSection = document.getElementById("auth-section");

async function updateAuthUI() {
    const { data: { session } } = await sb.auth.getSession();
    const btnFree = document.getElementById("btn-free");
    const btnPro = document.getElementById("btn-pro");

    if (session) {
        const user = session.user;
        const avatarUrl = user.user_metadata.avatar_url || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop";

        authSection.innerHTML = `
            <div class="user-profile" id="user-profile-trigger">
                <img src="${avatarUrl}" alt="${user.email}" class="user-avatar">
                <div class="auth-dropdown" id="auth-dropdown">
                    <div class="dropdown-item" id="btn-signout">
                        <i data-lucide="log-out"></i>
                        <span>Log out</span>
                    </div>
                </div>
            </div>
        `;

        // Check User Plan
        const { data: profile } = await sb.from('profiles').select('plan_type').eq('id', user.id).single();
        const plan = profile?.plan_type || 'free';

        // Update Pricing Buttons
        if (btnFree) {
            btnFree.innerText = plan === 'free' ? "Current Plan" : "Included";
            btnFree.disabled = plan === 'free';
            btnFree.classList.remove('btn-signin-trigger');
        }
        if (btnPro) {
            if (plan === 'pro') {
                btnPro.innerText = "Current Plan";
                btnPro.disabled = true;
                btnPro.style.opacity = "0.7";
                btnPro.style.cursor = "default";
                btnPro.removeAttribute('onclick');
            } else {
                btnPro.innerText = "Unlock Lifetime Access";
                btnPro.disabled = false;
            }
        }

        // Initialize icons for the dropdown
        if (typeof lucide !== 'undefined') lucide.createIcons();

        const trigger = document.getElementById("user-profile-trigger");
        const dropdown = document.getElementById("auth-dropdown");

        trigger.onclick = (e) => {
            e.stopPropagation();
            dropdown.classList.toggle("show");
        };

        const signOutBtn = document.getElementById("btn-signout");
        if (signOutBtn) {
            signOutBtn.onclick = (e) => {
                e.stopPropagation();
                signOut();
            };
        }

        // Static listener for closing dropdowns
        if (!window._authDropdownListenerAdded) {
            document.addEventListener('click', () => {
                const openDropdowns = document.querySelectorAll('.auth-dropdown.show');
                openDropdowns.forEach(d => d.classList.remove('show'));
            });
            window._authDropdownListenerAdded = true;
        }
    } else {
        authSection.innerHTML = `
            <button id="btn-signin" class="btn-ghost">Sign In</button>
        `;
        document.getElementById("btn-signin").onclick = signInWithGoogle;

        // Reset pricing buttons for logged out state
        if (btnFree) {
            btnFree.innerText = "Sign In to Start";
            btnFree.disabled = false;
            btnFree.classList.add('btn-signin-trigger');
        }
        if (btnPro) {
            btnPro.innerText = "Unlock Lifetime Access";
            btnPro.disabled = false;
            btnPro.setAttribute('onclick', 'initiateCheckout()');
        }
    }
}

async function signInWithGoogle() {
    const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: window.location.origin + window.location.pathname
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

    // Clean up URL hash or purchase params after successful login/purchase
    if (window.location.search.includes('purchase=success')) {
        console.log("Purchase success detected! Refreshing profile...");
        // Wait a second for the webhook to finish before refreshing
        setTimeout(() => {
            updateAuthUI();
            history.replaceState(null, null, window.location.pathname);
        }, 2000);
    } else if (event === 'SIGNED_IN' && window.location.hash) {
        history.replaceState(null, null, window.location.pathname);
    }
});

// Trigger sign-in from pricing
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-signin-trigger')) {
        signInWithGoogle();
    }
});

// Polar.sh Integration
async function initiateCheckout() {
    try {
        const { data: { session } } = await sb.auth.getSession();

        if (!session) {
            alert("Please sign in first so we can link your purchase to your account.");
            signInWithGoogle();
            return;
        }

        // NOTE: This is your unique 'Checkout Link' ID
        const POLAR_CHECKOUT_ID = "polar_cl_lr2VUdNW8DgKmgHaNsphpcoZrfTveaFrsAVOn1T4KZ6";

        // Using buy.polar.sh which is the standard for one-click checkout links
        const checkoutUrl = new URL(`https://buy.polar.sh/${POLAR_CHECKOUT_ID}`);

        // Prefill email and pass User ID as reference_id for the webhook
        if (session.user.email) {
            checkoutUrl.searchParams.set('customer_email', session.user.email);
        }
        checkoutUrl.searchParams.set('reference_id', session.user.id);

        console.log("Redirecting to: ", checkoutUrl.toString());
        window.location.href = checkoutUrl.toString();
    } catch (err) {
        console.error("Checkout failed:", err);
        alert("Proceeding to checkout... (if popup blocked, check your browser bar)");
    }
}
