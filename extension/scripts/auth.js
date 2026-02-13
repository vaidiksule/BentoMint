// auth.js - Authentication handler

const AUTH_KEY = 'bentomint_auth_token';
const USER_KEY = 'bentomint_user';

const Auth = {
    async getToken() {
        return new Promise(resolve => {
            chrome.storage.local.get(AUTH_KEY, (result) => {
                resolve(result[AUTH_KEY]);
            });
        });
    },

    async getUser() {
        return new Promise(resolve => {
            chrome.storage.local.get(USER_KEY, (result) => {
                resolve(result[USER_KEY]);
            });
        });
    },

    async setSession(token, user) {
        return new Promise(resolve => {
            chrome.storage.local.set({
                [AUTH_KEY]: token,
                [USER_KEY]: user
            }, resolve);
        });
    },

    async clearSession() {
        return new Promise(resolve => {
            chrome.storage.local.remove([AUTH_KEY, USER_KEY], resolve);
        });
    },

    async isLoggedIn() {
        const token = await this.getToken();
        return !!token;
    },

    async isPremium() {
        const user = await this.getUser();
        return user && user.is_premium;
    }
};
