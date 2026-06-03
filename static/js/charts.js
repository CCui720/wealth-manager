// Chart.js factory with theme-aware defaults for the dark financial terminal theme

const CHART_COLORS = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4',
    '#ec4899', '#84cc16', '#f97316', '#6366f1', '#14b8a6', '#d4a853',
];

const CHART_DEFAULTS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: 'bottom',
            labels: {
                color: '#94a3b8',
                padding: 16,
                usePointStyle: true,
                pointStyleWidth: 8,
                font: { size: 12 },
            },
        },
        tooltip: {
            backgroundColor: 'rgba(17, 24, 39, 0.95)',
            titleColor: '#e2e8f0',
            bodyColor: '#cbd5e1',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            borderWidth: 1,
            padding: 12,
        },
    },
    scales: {
        x: {
            ticks: { color: '#64748b', font: { size: 11 } },
            grid: { color: 'rgba(255, 255, 255, 0.04)' },
        },
        y: {
            ticks: { color: '#64748b', font: { size: 11 }, callback: v => '¥' + (v / 10000).toFixed(1) + '万' },
            grid: { color: 'rgba(255, 255, 255, 0.04)' },
        },
    },
};

const ChartFactory = {
    _applyDefaults(options) {
        return Object.assign({}, CHART_DEFAULTS, options);
    },

    line(canvasId, labels, datasets) {
        const ctx = document.getElementById(canvasId)?.getContext('2d');
        if (!ctx) return null;
        return new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: datasets.map((ds, i) => ({
                    label: ds.label,
                    data: ds.data,
                    borderColor: ds.color || CHART_COLORS[i % CHART_COLORS.length],
                    backgroundColor: 'transparent',
                    borderWidth: ds.borderWidth || 2,
                    tension: ds.tension ?? 0.3,
                    pointRadius: ds.pointRadius ?? 2,
                    pointHoverRadius: 5,
                    fill: false,
                })),
            },
            options: this._applyDefaults({
                interaction: { mode: 'index', intersect: false },
            }),
        });
    },

    doughnut(canvasId, labels, data, backgroundColors) {
        const ctx = document.getElementById(canvasId)?.getContext('2d');
        if (!ctx) return null;
        return new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: backgroundColors || CHART_COLORS }],
            },
            options: this._applyDefaults({
                cutout: '60%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#94a3b8',
                            padding: 16,
                            usePointStyle: true,
                            font: { size: 12 },
                        },
                    },
                    tooltip: {
                        ...CHART_DEFAULTS.plugins.tooltip,
                        callbacks: {
                            label: function(ctx) {
                                const val = ctx.parsed;
                                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                                return ctx.label + ': ¥' + val.toLocaleString() + ' (' + pct + '%)';
                            },
                        },
                    },
                },
            }),
        });
    },

    bar(canvasId, labels, datasets) {
        const ctx = document.getElementById(canvasId)?.getContext('2d');
        if (!ctx) return null;
        return new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: datasets.map((ds, i) => ({
                    label: ds.label,
                    data: ds.data,
                    backgroundColor: ds.color || CHART_COLORS[i % CHART_COLORS.length],
                    borderRadius: 6,
                })),
            },
            options: this._applyDefaults({
                scales: {
                    x: CHART_DEFAULTS.scales.x,
                    y: {
                        ...CHART_DEFAULTS.scales.y,
                        beginAtZero: true,
                    },
                },
            }),
        });
    },
};
