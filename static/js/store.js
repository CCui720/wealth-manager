// localStorage-based data store — replaces Flask + SQLite backend

const ASSET_TYPES = [
    ['current_deposit', '活期资产'],
    ['fixed_deposit', '定期存款'],
    ['fund', '基金'],
    ['stock', '股票'],
    ['precious_metal', '贵金属'],
    ['insurance', '保险'],
    ['wealth_product', '理财产品'],
];
const ASSET_TYPE_MAP = Object.fromEntries(ASSET_TYPES);
const ASSET_COLORS = {
    current_deposit: '#3b82f6', fixed_deposit: '#14b8a6', fund: '#8b5cf6',
    stock: '#ef4444', precious_metal: '#f59e0b', insurance: '#6366f1', wealth_product: '#f97316',
};

const Store = {
    _data: null,

    _defaults() {
        return {
            institutions: [],
            accounts: [],
            snapshots: [],
            nextId: 1,
        };
    },

    load() {
        if (this._data) return;
        const raw = localStorage.getItem('finance_data');
        if (raw) {
            this._data = JSON.parse(raw);
        } else {
            this._data = this._defaults();
        }
    },

    save() {
        localStorage.setItem('finance_data', JSON.stringify(this._data));
    },

    _nextId() {
        return this._data.nextId++;
    },

    // ── Seed defaults ──────────────────────────────────────────────────────

    seedDefaults() {
        this.load();
        const names = this._data.institutions.map(i => i.name);
        const defaults = ['建设银行', '工商银行', '中国银行', '汇丰中国', '汇丰香港', '农业银行'];
        for (const name of defaults) {
            if (!names.includes(name)) {
                this._data.institutions.push({
                    id: this._nextId(), name, institution_type: 'bank',
                    icon: 'bank', sort_order: this._data.institutions.length,
                    created_at: new Date().toISOString(),
                });
            }
        }
        this.save();
    },

    // ── Institutions ───────────────────────────────────────────────────────

    getInstitutions() {
        this.load();
        return [...this._data.institutions].sort((a, b) => a.sort_order - b.sort_order);
    },

    getInstitution(id) {
        this.load();
        return this._data.institutions.find(i => i.id === id);
    },

    addInstitution(data) {
        this.load();
        const inst = { ...data, id: this._nextId(), created_at: new Date().toISOString() };
        this._data.institutions.push(inst);
        this.save();
        return inst;
    },

    deleteInstitution(id) {
        this.load();
        const hasAccounts = this._data.accounts.some(a => a.institution_id === id && a.is_active !== false);
        if (hasAccounts) return false;
        this._data.institutions = this._data.institutions.filter(i => i.id !== id);
        this.save();
        return true;
    },

    // ── Accounts ───────────────────────────────────────────────────────────

    getAccounts(typeFilter, instFilter) {
        this.load();
        let list = this._data.accounts.filter(a => a.is_active !== false);
        if (typeFilter) list = list.filter(a => a.asset_type === typeFilter);
        if (instFilter) list = list.filter(a => a.institution_id === instFilter);
        return list.map(a => this._enrichAccount(a));
    },

    getAccount(id) {
        this.load();
        const a = this._data.accounts.find(a => a.id === id);
        return a ? this._enrichAccount(a) : null;
    },

    addAccount(data) {
        this.load();
        const acc = {
            ...data,
            id: this._nextId(),
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        };
        this._data.accounts.push(acc);
        // Auto-create initial snapshot
        if (acc.current_value > 0) {
            this._data.snapshots.push({
                id: this._nextId(), account_id: acc.id,
                value: acc.current_value, cost_basis: acc.cost_basis || null,
                date: new Date().toISOString().slice(0, 10),
                source: 'manual', note: '',
                created_at: new Date().toISOString(),
            });
        }
        this.save();
        return this._enrichAccount(acc);
    },

    deleteAccount(id) {
        this.load();
        const acc = this._data.accounts.find(a => a.id === id);
        if (!acc) return false;
        acc.is_active = false;
        this.save();
        return true;
    },

    _enrichAccount(acc) {
        const inst = this._data.institutions.find(i => i.id === acc.institution_id);
        const latestSnap = this._data.snapshots
            .filter(s => s.account_id === acc.id)
            .sort((a, b) => b.date.localeCompare(a.date))[0];
        const pnl = (acc.cost_basis && acc.current_value) ? acc.current_value - acc.cost_basis : 0;
        const pnlPct = (acc.cost_basis && acc.cost_basis > 0) ? (pnl / acc.cost_basis * 100) : 0;
        return {
            ...acc,
            type_label: ASSET_TYPE_MAP[acc.asset_type] || acc.asset_type,
            color: ASSET_COLORS[acc.asset_type] || '#6b7280',
            institution_name: inst ? inst.name : null,
            latest_date: latestSnap ? latestSnap.date : null,
            pnl, pnl_pct: Math.round(pnlPct * 100) / 100,
        };
    },

    // ── Snapshots ──────────────────────────────────────────────────────────

    addSnapshot(accountId, value, costBasis, date, note) {
        this.load();
        const snap = {
            id: this._nextId(), account_id: accountId,
            value, cost_basis: costBasis || null, date,
            source: 'manual', note: note || '',
            created_at: new Date().toISOString(),
        };
        this._data.snapshots.push(snap);
        // Update denormalized current_value
        const acc = this._data.accounts.find(a => a.id === accountId);
        if (acc) {
            acc.current_value = value;
            if (costBasis !== null && costBasis !== undefined) acc.cost_basis = costBasis;
        }
        this.save();
        return snap;
    },

    getSnapshots(accountId) {
        this.load();
        return this._data.snapshots
            .filter(s => s.account_id === accountId)
            .sort((a, b) => b.date.localeCompare(a.date));
    },

    deleteSnapshot(id) {
        this.load();
        this._data.snapshots = this._data.snapshots.filter(s => s.id !== id);
        this.save();
    },

    // ── Dashboard queries ──────────────────────────────────────────────────

    getDashboardSummary() {
        this.load();
        const accounts = this._data.accounts.filter(a => a.is_active !== false);
        let totalValue = 0, totalCash = 0;

        const typeTotals = {};
        const instTotals = {};

        for (const acc of accounts) {
            const val = acc.current_value || 0;
            totalValue += val;
            if (acc.asset_type === 'current_deposit') totalCash += val;

            typeTotals[acc.asset_type] = (typeTotals[acc.asset_type] || 0) + val;

            if (acc.institution_id) {
                const inst = this._data.institutions.find(i => i.id === acc.institution_id);
                const key = inst ? inst.name : '未知';
                instTotals[key] = (instTotals[key] || 0) + val;
            }
        }

        const allocByType = Object.entries(typeTotals)
            .filter(([_, v]) => v > 0)
            .map(([type, value]) => ({
                name: ASSET_TYPE_MAP[type] || type,
                value: Math.round(value * 100) / 100,
                color: ASSET_COLORS[type] || '#6b7280',
            }));

        const allocByInst = Object.entries(instTotals)
            .filter(([_, v]) => v > 0)
            .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
            .sort((a, b) => b.value - a.value);

        return {
            total_value: Math.round(totalValue * 100) / 100,
            total_cash: Math.round(totalCash * 100) / 100,
            account_count: accounts.length,
            institution_count: this._data.institutions.length,
            alloc_by_type: allocByType,
            alloc_by_inst: allocByInst,
        };
    },

    getNetWorthData() {
        this.load();
        const accounts = this._data.accounts.filter(a => a.is_active !== false);
        const allDates = [...new Set(this._data.snapshots.map(s => s.date))].sort();

        const datasets = accounts.map(acc => {
            const snapMap = {};
            for (const s of this._data.snapshots) {
                if (s.account_id === acc.id) snapMap[s.date] = s.value;
            }
            let lastVal = 0;
            const data = allDates.map(d => {
                if (d in snapMap) lastVal = snapMap[d];
                return lastVal;
            });
            return {
                label: acc.name,
                data,
                color: ASSET_COLORS[acc.asset_type] || '#6b7280',
            };
        });

        const total = allDates.map((_, i) =>
            Math.round(datasets.reduce((sum, ds) => sum + (ds.data[i] || 0), 0) * 100) / 100
        );

        return { labels: allDates, datasets, total };
    },

    getAllocationData() {
        return this.getDashboardSummary();
    },
};
