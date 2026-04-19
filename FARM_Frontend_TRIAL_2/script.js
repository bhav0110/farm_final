/* ============================================================
   Smart Farm Monitoring Dashboard – script.js
   ============================================================ */

'use strict';

// ── Config ──────────────────────────────────────────────────
const API_BASE     = 'http://192.168.1.7:5000';
const POLL_INTERVAL = 3000;   // ms
const MAX_POINTS    = 20;

// ── State ────────────────────────────────────────────────────
let isOnline = false;

const history = {
  moisture:  [],
  airtemp:   [],
  humidity:  [],
  soiltemp:  [],
};

// ── Utility helpers ──────────────────────────────────────────
function pad(n) { return String(n).padStart(2, '0'); }

function updateClock() {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', { weekday:'short', year:'numeric', month:'short', day:'numeric' });
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  document.getElementById('datetime').textContent = `${dateStr}, ${timeStr}`;
}

function showToast(msg, type = 'success', duration = 4000) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.classList.remove('show'); }, duration);
}

function setOnlineStatus(online) {
  isOnline = online;
  const dot  = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  dot.className  = `status-dot ${online ? 'online' : 'offline'}`;
  text.textContent = online ? 'Online' : 'Offline (Demo Mode)';
}

// ── Simulated sensor data (fallback) ─────────────────────────
function simSensorData() {
  const prev = history.moisture.length
    ? {
        moisture : history.moisture .at(-1),
        airtemp  : history.airtemp  .at(-1),
        humidity : history.humidity .at(-1),
        soiltemp : history.soiltemp .at(-1),
      }
    : { moisture:45, airtemp:29, humidity:60, soiltemp:25 };

  function drift(val, min, max, step) {
    const next = val + (Math.random() * 2 - 1) * step;
    return +Math.min(max, Math.max(min, next)).toFixed(1);
  }

  return {
    soil_moisture   : drift(prev.moisture , 20, 90, 3),
    air_temperature : drift(prev.airtemp  , 18, 45, .8),
    humidity        : drift(prev.humidity , 30, 95, 2),
    soil_temperature: drift(prev.soiltemp , 15, 40, .6),
    light_level     : null,
  };
}

// ── DOM update helper ─────────────────────────────────────────
function displayCard(id, raw, min, max, unit) {
  const valEl = document.getElementById(`val-${id}`);
  const barEl = document.getElementById(`bar-${id}`);

  if (raw === null || raw === undefined) {
    valEl.textContent = 'N/A';
    valEl.classList.add('card-nc');
    return;
  }

  valEl.textContent = raw;
  valEl.classList.remove('card-nc');

  if (barEl) {
    const pct = Math.min(100, Math.max(0, ((raw - min) / (max - min)) * 100));
    barEl.style.width = pct + '%';
  }
}

// ── Chart factory ────────────────────────────────────────────
const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: true,
  animation: { duration: 600, easing: 'easeInOutQuart' },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#1B5E20',
      titleFont:  { family:'Inter', size:12, weight:'bold' },
      bodyFont:   { family:'Inter', size:13 },
      padding: 10,
      cornerRadius: 8,
    },
  },
  scales: {
    x: {
      grid: { color: 'rgba(0,0,0,.04)' },
      ticks: { font: { family:'Inter', size:10 }, color:'#5C7A5C', maxTicksLimit: 5 },
    },
    y: {
      grid: { color: 'rgba(0,0,0,.04)' },
      ticks: { font: { family:'Inter', size:11 }, color:'#5C7A5C' },
    },
  },
};

function makeChart(id, label, color, unit) {
  const ctx = document.getElementById(id).getContext('2d');

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 220);
  gradient.addColorStop(0, color + '55');
  gradient.addColorStop(1, color + '00');

  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label,
        data: [],
        borderColor: color,
        backgroundColor: gradient,
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: color,
        tension: 0.4,
        fill: true,
      }],
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: ctx => ` ${ctx.parsed.y} ${unit}`,
          },
        },
      },
      scales: {
        ...CHART_DEFAULTS.scales,
        y: {
          ...CHART_DEFAULTS.scales.y,
          ticks: { ...CHART_DEFAULTS.scales.y.ticks, callback: v => `${v}${unit}` },
        },
      },
    },
  });
}

// ── Init charts ───────────────────────────────────────────────
const charts = {
  moisture : makeChart('chartMoisture',  'Soil Moisture',    '#43A047', '%'),
  airtemp  : makeChart('chartAirtemp',   'Air Temperature',  '#F4511E', '°C'),
  humidity : makeChart('chartHumidity',  'Humidity',         '#0288D1', '%'),
  soiltemp : makeChart('chartSoiltemp',  'Soil Temperature', '#8D6E63', '°C'),
};

function updateChart(chart, histKey, value) {
  if (value === null || value === undefined) return;

  const now = new Date();
  const label = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  history[histKey].push(value);
  if (history[histKey].length > MAX_POINTS) history[histKey].shift();

  chart.data.labels = history[histKey].map((_, i) => {
    // Keep only first and last few labels to avoid clutter
    return i === 0 || i === history[histKey].length - 1 ? label : '';
  });
  // Rebuild labels properly
  chart.data.labels = (() => {
    // We store timestamps separately
    if (!chart._labels) chart._labels = [];
    chart._labels.push(label);
    if (chart._labels.length > MAX_POINTS) chart._labels.shift();
    return [...chart._labels];
  })();

  chart.data.datasets[0].data = [...history[histKey]];
  chart.update('active');
}

// ── Fetch / poll ──────────────────────────────────────────────
async function fetchSensorData() {
  let data;
  try {
    const res = await fetch(`${API_BASE}/api/sensors`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    setOnlineStatus(true);
  } catch {
    data = simSensorData();
    setOnlineStatus(false);
  }

  applyData(data);
}

function applyData(d) {
  // Cards
  displayCard('moisture',  d.soil_moisture,    0,   100,  '%');
  displayCard('airtemp',   d.air_temperature,  0,   60,   '°C');
  displayCard('humidity',  d.humidity,         0,   100,  '%');
  displayCard('soiltemp',  d.soil_temperature, 0,   50,   '°C');

  // Inactive sensors
  const lightEl = document.getElementById('val-light');
  lightEl.textContent = d.light_level !== null && d.light_level !== undefined ? d.light_level : 'Not Connected';

  // Charts
  if (d.soil_moisture    !== null) updateChart(charts.moisture,  'moisture',  d.soil_moisture);
  if (d.air_temperature  !== null) updateChart(charts.airtemp,   'airtemp',   d.air_temperature);
  if (d.humidity         !== null) updateChart(charts.humidity,  'humidity',  d.humidity);
  if (d.soil_temperature !== null) updateChart(charts.soiltemp,  'soiltemp',  d.soil_temperature);
}

// ── Report generation ─────────────────────────────────────────
async function generateReport() {
  const emailInput = document.getElementById('emailInput');
  const btn        = document.getElementById('reportBtn');
  const btnText    = document.getElementById('reportBtnText');
  const spinner    = document.getElementById('reportBtnSpinner');

  const email = emailInput.value.trim();

  if (!email) {
    showToast('⚠️ Please enter an email address.', 'error');
    emailInput.focus();
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showToast('⚠️ Please enter a valid email address.', 'error');
    emailInput.focus();
    return;
  }

  // Show loading state
  btn.disabled = true;
  btnText.textContent = 'Generating…';
  spinner.classList.remove('hidden');

  try {
    const res = await fetch(`${API_BASE}/api/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    showToast(`✅ Report generated and sent to ${email}!`, 'success', 5000);
    emailInput.value = '';
  } catch (err) {
    if (!isOnline) {
      // Backend not available – show demo feedback
      showToast(`📄 Demo Mode: Report would be sent to ${email}`, 'info', 5000);
      emailInput.value = '';
    } else {
      showToast('❌ Failed to send report. Please try again.', 'error');
    }
  } finally {
    btn.disabled = false;
    btnText.textContent = 'Generate & Send Report';
    spinner.classList.add('hidden');
  }
}

// ── Bootstrap ─────────────────────────────────────────────────
(function init() {
  // Clock
  updateClock();
  setInterval(updateClock, 1000);

  // Initial fetch then poll
  fetchSensorData();
  setInterval(fetchSensorData, POLL_INTERVAL);

  // Enter key on email input triggers report
  document.getElementById('emailInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') generateReport();
  });
})();
