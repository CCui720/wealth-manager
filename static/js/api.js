// Thin fetch wrapper for /api/* endpoints

const API = {
    async get(url) {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`API ${resp.status}`);
        return resp.json();
    },

    async dashboardSummary() {
        return this.get('/api/dashboard-summary');
    },

    async netWorth() {
        return this.get('/api/net-worth');
    },

    async allocation() {
        return this.get('/api/allocation');
    },

    async accountHistory(accountId) {
        return this.get(`/snapshots/api/account/${accountId}/history`);
    },
};
