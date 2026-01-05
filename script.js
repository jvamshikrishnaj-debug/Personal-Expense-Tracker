// ==========================
// STATE
// ==========================
let expenses = JSON.parse(localStorage.getItem("expenses")) || [];
let goal = JSON.parse(localStorage.getItem("goal")) || null;

const budgets = {
    Food: 5000,
    Transport: 3000,
    Shopping: 4000,
    Bills: 6000,
    Entertainment: 2000,
    Health: 3000,
    Education: 5000,
    Other: 2000
};

const categoryColors = {
    Food: "#f87171",
    Transport: "#60a5fa",
    Shopping: "#fbbf24",
    Bills: "#34d399",
    Entertainment: "#818cf8",
    Health: "#f472b6",
    Education: "#2dd4bf",
    Other: "#94a3b8"
};

// ==========================
// INIT
// ==========================
document.addEventListener("DOMContentLoaded", () => {

    // Restore theme
    if (localStorage.getItem("theme") === "light") {
        document.body.classList.add("light-mode");
    }

    document.getElementById("date").valueAsDate = new Date();

    // Event listeners
    document.getElementById("themeToggle").addEventListener("click", toggleTheme);
    document.getElementById("exportBtn").addEventListener("click", exportCSV);
    document.getElementById("expenseForm").addEventListener("submit", addExpense);
    document.getElementById("goalForm").addEventListener("submit", setGoal);

    updateUI();
});

// ==========================
// CORE UPDATE
// ==========================
function updateUI() {
    localStorage.setItem("expenses", JSON.stringify(expenses));
    if (goal) localStorage.setItem("goal", JSON.stringify(goal));

    renderScore();
    renderStats();
    renderExpenses();
    renderChart();
    renderGoal();
    renderAlerts();
    renderAdvice();
}

// ==========================
// THEME
// ==========================
function toggleTheme() {
    document.body.classList.toggle("light-mode");
    localStorage.setItem(
        "theme",
        document.body.classList.contains("light-mode") ? "light" : "dark"
    );
}

// ==========================
// ADD EXPENSE
// ==========================
function addExpense(e) {
    e.preventDefault();

    expenses.unshift({
        amount: Number(amount.value),
        category: category.value,
        description: description.value,
        date: date.value,
        id: Date.now()
    });

    e.target.reset();
    date.valueAsDate = new Date();
    updateUI();
}

// ==========================
// SCORE
// ==========================
function renderScore() {
    const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
    const totalBudget = Object.values(budgets).reduce((s, b) => s + b, 0);

    let score = 100 - Math.min(80, (totalSpent / totalBudget) * 80);
    if (goal) score += 10;
    score = Math.max(0, Math.min(100, score));

    scoreValue.textContent = Math.round(score);
    scoreCircle.style.strokeDashoffset = 565 - (565 * score) / 100;

    scoreDescription.textContent =
        score > 70 ? "Excellent 💚" :
            score > 40 ? "Average ⚠️" :
                "High Spending 🚨";
}

// ==========================
// STATS
// ==========================
function renderStats() {
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const days = new Set(expenses.map(e => e.date)).size || 1;

    totalSpent.textContent = `₹${total}`;
    avgDaily.textContent = `₹${Math.round(total / days)}`;
    transactionCount.textContent = expenses.length;

    const cats = {};
    expenses.forEach(e => cats[e.category] = (cats[e.category] || 0) + e.amount);
    const top = Object.keys(cats).reduce((a, b) => cats[a] > cats[b] ? a : b, "-");
    topCategory.textContent = top;
}

// ==========================
// EXPENSE LIST
// ==========================
function renderExpenses() {
    if (expenses.length === 0) {
        expenseList.innerHTML = `<p class="empty-msg">No expenses yet.</p>`;
        return;
    }

    const anomalies = mlDetectAnomalies();
    const anomalyIds = anomalies.map(a => a.id);

    expenseList.innerHTML = expenses.slice(0, 10).map(e => `
        <div class="expense-item ${anomalyIds.includes(e.id) ? "anomaly" : ""}">
            <div>
                <strong>₹${e.amount}</strong>
                <div style="font-size:0.7rem;opacity:0.6">${e.description}</div>
            </div>
            <span style="font-size:0.7rem;color:${categoryColors[e.category]}">
                ${e.category}
            </span>
        </div>
    `).join("");
}

// ==========================
// BAR CHART
// ==========================
function renderChart() {
    const totals = {};
    expenses.forEach(e => totals[e.category] = (totals[e.category] || 0) + e.amount);

    const values = Object.values(totals);
    const max = values.length ? Math.max(...values) : 1000;

    barChart.innerHTML = Object.keys(budgets).map(cat => {
        const val = totals[cat] || 0;
        return `
            <div class="bar"
                data-label="${cat}"
                style="height:${(val / max) * 100}%;
                       background:${categoryColors[cat]}">
            </div>`;
    }).join("");
}

// ==========================
// GOAL
// ==========================
function setGoal(e) {
    e.preventDefault();
    goal = {
        name: goalName.value,
        amount: Number(goalAmount.value)
    };
    updateUI();
}

function renderGoal() {
    if (!goal) return;

    const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
    const assumedIncome = 25000;
    const saved = Math.max(0, assumedIncome - totalSpent);
    const progress = Math.min(100, (saved / goal.amount) * 100);

    goalTracker.style.display = "block";
    goalTitle.textContent = goal.name;
    goalProgress.style.width = progress + "%";
    goalText.textContent = `${Math.round(progress)}% achieved`;
}

// ==========================
// ALERTS
// ==========================
function renderAlerts() {
    const totals = {};
    expenses.forEach(e => totals[e.category] = (totals[e.category] || 0) + e.amount);

    const alerts = Object.keys(totals).filter(c => totals[c] > budgets[c]);

    alertsContainer.innerHTML = alerts.length
        ? alerts.map(c => `<div class="expense-item">⚠️ ${c} budget exceeded</div>`).join("")
        : `<p class="empty-msg">Budgets healthy ✅</p>`;
}

// ==========================
// ADVICE
// ==========================
function renderAdvice() {
    const container = recommendationsContainer;

    if (expenses.length < 3) {
        container.innerHTML = `<p class="empty-msg">Add more data for ML insights</p>`;
        return;
    }

    const clusters = mlSpendingClusters();
    const prediction = mlPredictNextWeek();
    const anomalies = mlDetectAnomalies();

    let html = "";

    clusters.forEach(c => {
        if (c.level === "High Spend") {
            html += `<div class="expense-item">🔴 High spending detected in <strong>${c.category}</strong></div>`;
        }
    });

    if (prediction) {
        html += `<div class="expense-item">📈 Predicted next 7 days spending: <strong>₹${prediction}</strong></div>`;
    }

    if (anomalies.length) {
        html += `<div class="expense-item">⚠️ Unusual expense detected: ₹${anomalies[0].amount}</div>`;
    }

    html += `<div class="expense-item">🤖 ML Model: Pattern + Trend + Anomaly Analysis</div>`;

    container.innerHTML = html;
}


// ==========================
// CSV EXPORT
// ==========================
function exportCSV() {
    if (expenses.length === 0) return alert("No expenses to export");

    let csv = "Date,Category,Description,Amount\n";
    expenses.forEach(e => {
        csv += `${e.date},${e.category},"${e.description}",${e.amount}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "expenses.csv";
    a.click();
}
// ==========================
// ML ANALYSIS MODULE
// ==========================

// Feature extraction
function extractFeatures() {
    const features = {};
    expenses.forEach(e => {
        features[e.category] = (features[e.category] || 0) + e.amount;
    });
    return features;
}

// 1️⃣ CLUSTERING-LIKE ANALYSIS (High / Medium / Low spend)
function mlSpendingClusters() {
    const features = extractFeatures();
    const values = Object.values(features);
    if (values.length === 0) return [];

    const avg = values.reduce((a, b) => a + b, 0) / values.length;

    return Object.keys(features).map(cat => {
        const val = features[cat];
        return {
            category: cat,
            level:
                val > avg * 1.2 ? "High Spend" :
                    val < avg * 0.8 ? "Low Spend" :
                        "Normal"
        };
    });
}

// 2️⃣ SIMPLE LINEAR REGRESSION (Prediction)
function mlPredictNextWeek() {
    if (expenses.length < 3) return null;

    const daily = {};
    expenses.forEach(e => {
        daily[e.date] = (daily[e.date] || 0) + e.amount;
    });

    const y = Object.values(daily);
    const x = y.map((_, i) => i + 1);

    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((s, xi, i) => s + xi * y[i], 0);
    const sumX2 = x.reduce((s, xi) => s + xi * xi, 0);

    const m = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const c = (sumY - m * sumX) / n;

    const next7Days = Array.from({ length: 7 }, (_, i) =>
        Math.max(0, Math.round(m * (n + i + 1) + c))
    );

    return next7Days.reduce((a, b) => a + b, 0);
}

// 3️⃣ ANOMALY DETECTION (Outlier detection)
function mlDetectAnomalies() {
    if (expenses.length < 5) return [];

    const amounts = expenses.map(e => e.amount);
    const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const std = Math.sqrt(
        amounts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / amounts.length
    );

    return expenses.filter(e => e.amount > mean + 2 * std);
}
// ==========================
// ML PREDICTION VISUALIZATION
// ==========================
function renderPredictionChart() {
    const chart = document.getElementById("predictionChart");
    if (!chart) return;

    const prediction = mlPredictNextWeek();
    if (!prediction) {
        chart.innerHTML = `<p class="empty-msg">Not enough data for prediction</p>`;
        return;
    }

    // Break weekly prediction into daily values
    const dailyAvg = Math.round(prediction / 7);
    const days = ["D1", "D2", "D3", "D4", "D5", "D6", "D7"];

    const max = dailyAvg * 1.5;

    chart.innerHTML = days.map(day => `
        <div class="bar"
             data-label="${day}"
             style="height:${(dailyAvg / max) * 100}%;
                    background:linear-gradient(180deg,#22c55e,#4ade80)">
        </div>
    `).join("");
}
renderPredictionChart();

