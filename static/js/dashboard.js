// Dashboard initialization

function formatCurrency(val) {
    return '¥ ' + val.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function updateSummaryCards(data) {
    const cards = document.querySelectorAll('#summaryCards .summary-card');
    if (cards.length < 4) return;

    // Remove skeleton class
    cards.forEach(c => c.classList.remove('skeleton'));

    const updateCard = (index, label, value, prefix) => {
        const card = cards[index];
        card.querySelector('.card-label').textContent = label;
        const valEl = card.querySelector('.card-value');
        valEl.innerHTML = `<span class="card-prefix">${prefix || '¥'}</span><span class="count-up">${value.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>`;
    };

    updateCard(0, '总资产', data.total_value);
    updateCard(1, '净资产', data.net_value);
    updateCard(2, '可支配现金', data.total_cash);
    updateCard(3, '本月变动', data.monthly_return, data.monthly_return >= 0 ? '¥+' : '¥');
}

function renderCharts(data) {
    // Type allocation pie
    if (data.alloc_by_type && data.alloc_by_type.length > 0) {
        ChartFactory.doughnut(
            'typePieChart',
            data.alloc_by_type.map(d => d.name),
            data.alloc_by_type.map(d => d.value),
            data.alloc_by_type.map(d => d.color),
        );
    }

    // Institution bar chart
    if (data.alloc_by_inst && data.alloc_by_inst.length > 0) {
        ChartFactory.bar(
            'instBarChart',
            data.alloc_by_inst.map(d => d.name),
            [{ label: '总资产', data: data.alloc_by_inst.map(d => d.value), color: '#d4a853' }],
        );
    }
}

async function loadNetWorth() {
    try {
        const data = await API.netWorth();
        if (data.labels.length === 0) return;
        const datasets = data.datasets.map(ds => ({
            ...ds, color: ds.color, tension: 0.3, pointRadius: 2,
        }));
        datasets.push({
            label: '总资产', data: data.total, color: '#d4a853',
            borderWidth: 3, tension: 0.3, pointRadius: 3,
        });
        ChartFactory.line('netWorthChart', data.labels, datasets);
    } catch (e) {
        console.error('Net worth chart load failed:', e);
    }
}

async function initDashboard() {
    try {
        const data = await API.dashboardSummary();
        updateSummaryCards(data);
        renderCharts(data);
    } catch (e) {
        console.error('Dashboard init failed:', e);
    }
    loadNetWorth();
}

document.addEventListener('DOMContentLoaded', initDashboard);
