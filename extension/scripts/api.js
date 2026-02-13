// api.js - Backend communication

const API_BASE_URL = 'https://api.bentomint.com'; // Placeholder

const API = {
    async request(endpoint, method = 'GET', body = null) {
        const token = await Auth.getToken();
        const headers = {
            'Content-Type': 'application/json'
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers
        };

        if (body) {
            config.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
            if (!response.ok) {
                if (response.status === 401) {
                    await Auth.clearSession();
                    // Trigger login UI update?
                }
                throw new Error(`API Error: ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error('API Request Failed:', error);
            throw error;
        }
    },

    async login(email, password) {
        const data = await this.request('/auth/login', 'POST', { email, password });
        if (data.token && data.user) {
            await Auth.setSession(data.token, data.user);
        }
        return data;
    },

    async register(email, password) {
        return this.request('/auth/register', 'POST', { email, password });
    },

    async getMe() {
        return this.request('/users/me');
    },

    async verifyLicense(licenseKey) {
        return this.request('/licenses/verify', 'POST', { key: licenseKey });
    }
};
