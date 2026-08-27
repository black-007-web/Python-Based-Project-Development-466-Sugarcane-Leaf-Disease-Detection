// ============================================================
// compare.js — Door 3: metrics charts + live inference benchmark
// ============================================================
const modelRegistry = window.MODEL_REGISTRY;
const modelOrder = window.MODEL_ORDER;
const metrics = window.COMPARISON_METRICS; // null if notebook export not run yet

const CHART_TEXT_COLOR = '#9fb0a3';
const CHART_GRID_COLOR = 'rgba(255,255,255,0.06)';

Chart.defaults.color = CHART_TEXT_COLOR;
Chart.defaults.font.family = "'Inter','Segoe UI',system-ui,sans-serif";

const modelColors = modelOrder.map(key => modelRegistry[key].color);
const modelLabels = modelOrder.map(key => modelRegistry[key].display_name);

// ------------------------------------------------------------
// Metrics bar chart + table (Accuracy / Precision / Recall / F1)
// ------------------------------------------------------------
function renderMetricsChart() {
    if (!metrics) {
        document.getElementById('no-metrics-notice').classList.remove('hidden');
        document.querySelector('.chart-card').style.opacity = '0.4';
        document.querySelector('.metrics-table-card').style.opacity = '0.4';
        return;
    }

    const metricNames = ['accuracy', 'precision', 'recall', 'f1_score'];
    const metricLabels = ['Accuracy', 'Precision', 'Recall', 'F1-Score'];

    const datasets = modelOrder.map((key, i) => ({
        label: modelLabels[i],
        data: metricNames.map(m => (metrics[key] ? metrics[key][m] : 0)),
        backgroundColor: modelColors[i] + 'cc',
        borderRadius: 6,
    }));

    new Chart(document.getElementById('metrics-chart'), {
        type: 'bar',
        data: { labels: metricLabels, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, max: 1, grid: { color: CHART_GRID_COLOR } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { position: 'bottom' } }
        }
    });

    // Table
    const tbody = document.getElementById('metrics-table-body');
    modelOrder.forEach((key, i) => {
        if (!metrics[key]) return;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><span class="table-dot" style="background:${modelColors[i]}"></span>${modelLabels[i]}</td>
            <td>${(metrics[key].accuracy * 100).toFixed(2)}%</td>
            <td>${(metrics[key].precision * 100).toFixed(2)}%</td>
            <td>${(metrics[key].recall * 100).toFixed(2)}%</td>
            <td>${(metrics[key].f1_score * 100).toFixed(2)}%</td>
        `;
        tbody.appendChild(row);
    });

    // Radar chart (overall profile)
    new Chart(document.getElementById('radar-chart'), {
        type: 'radar',
        data: {
            labels: metricLabels,
            datasets: modelOrder.map((key, i) => ({
                label: modelLabels[i],
                data: metricNames.map(m => (metrics[key] ? metrics[key][m] : 0)),
                borderColor: modelColors[i],
                backgroundColor: modelColors[i] + '22',
                pointBackgroundColor: modelColors[i],
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true, max: 1,
                    grid: { color: CHART_GRID_COLOR },
                    angleLines: { color: CHART_GRID_COLOR },
                    pointLabels: { color: CHART_TEXT_COLOR }
                }
            },
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

// ------------------------------------------------------------
// Live prediction-speed benchmark
// ------------------------------------------------------------
let speedChartInstance = null;

async function runBenchmark() {
    const statusEl = document.getElementById('benchmark-status');
    statusEl.textContent = 'Running benchmark on this server...';

    try {
        const response = await fetch('/api/benchmark', { method: 'POST' });
        const data = await response.json();

        const labels = modelOrder.filter(k => data[k]).map(k => data[k].display_name);
        const avgTimes = modelOrder.filter(k => data[k]).map(k => data[k].avg_ms);
        const colors = modelOrder.filter(k => data[k]).map(k => modelRegistry[k].color);

        if (speedChartInstance) speedChartInstance.destroy();

        speedChartInstance = new Chart(document.getElementById('speed-chart'), {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Avg inference time (ms)',
                    data: avgTimes,
                    backgroundColor: colors.map(c => c + 'cc'),
                    borderRadius: 6,
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { beginAtZero: true, grid: { color: CHART_GRID_COLOR }, title: { display: true, text: 'Milliseconds per image (lower is faster)' } },
                    y: { grid: { display: false } }
                },
                plugins: { legend: { display: false } }
            }
        });

        statusEl.textContent = `Benchmarked on ${new Date().toLocaleTimeString()} · 5 runs per model, averaged.`;
    } catch (err) {
        statusEl.textContent = 'Benchmark failed — is the server running?';
    }
}

document.getElementById('run-benchmark-btn').addEventListener('click', runBenchmark);

renderMetricsChart();
runBenchmark();
