import { PLAYERS, ROLES, SEASONS, TEAMS } from './data/iplData.js';
import { aggregatePlayerStats, computeCohortSummary, queryPlayers } from './utils/analytics.js';
import {
  renderBattingQuadrantChart,
  renderPhaseBreakdownChart,
  renderSeasonTrendChart,
  renderTopImpactBarChart,
} from './components/charts.js';

const state = {
  view: 'overview',
  season: 'ALL',
  team: 'ALL',
  role: 'ALL',
  search: '',
  sortBy: 'impactScore',
  sortDir: 'desc',
  selectedPlayerId: PLAYERS[0].id,
  compareAId: 'virat-kohli',
  compareBId: 'shubman-gill',
};

const els = {
  seasonFilter: document.getElementById('seasonFilter'),
  teamFilter: document.getElementById('teamFilter'),
  roleFilter: document.getElementById('roleFilter'),
  searchInput: document.getElementById('searchInput'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  mainContent: document.getElementById('mainContent'),
  footerSummary: document.getElementById('footerSummary'),
  tooltip: document.getElementById('chartTooltip'),
  tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
};

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function teamPill(teamCode) {
  const info = TEAMS[teamCode] || { code: teamCode, accent: '#64748b' };
  return `<span class="team-pill"><span class="team-dot" style="background:${info.accent}"></span>${esc(info.code)}</span>`;
}

function populateFilters() {
  for (const yr of [...SEASONS].reverse()) {
    const opt = document.createElement('option');
    opt.value = String(yr);
    opt.textContent = `IPL ${yr}`;
    els.seasonFilter.appendChild(opt);
  }

  for (const code of Object.keys(TEAMS)) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = `${code} — ${TEAMS[code].name}`;
    els.teamFilter.appendChild(opt);
  }

  for (const role of ROLES) {
    const opt = document.createElement('option');
    opt.value = role;
    opt.textContent = role;
    els.roleFilter.appendChild(opt);
  }
}

function sortIndicator(col) {
  if (state.sortBy !== col) return '';
  return state.sortDir === 'asc' ? ' ▲' : ' ▼';
}

function renderOverviewView(filteredPlayers, summary) {
  const kpis = `
    <section class="kpi-grid" aria-label="Key Metrics">
      <article class="kpi-card">
        <span class="kpi-label">Active Cohort</span>
        <strong class="kpi-value">${summary.totalPlayers} Players</strong>
        <span class="kpi-meta">Avg Strike Rate: ${summary.avgStrikeRate}</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Aggregate Runs</span>
        <strong class="kpi-value">${summary.totalRuns.toLocaleString()}</strong>
        <span class="kpi-meta">${summary.topScorer ? `Leader: ${esc(summary.topScorer.name)} (${summary.topScorer.runs})` : '—'}</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Aggregate Wickets</span>
        <strong class="kpi-value">${summary.totalWickets.toLocaleString()}</strong>
        <span class="kpi-meta">${summary.topWicketTaker ? `Leader: ${esc(summary.topWicketTaker.name)} (${summary.topWicketTaker.wickets})` : '—'}</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Sixes &amp; Economy</span>
        <strong class="kpi-value">${summary.totalSixes.toLocaleString()} 6s</strong>
        <span class="kpi-meta">Cohort Economy: ${summary.avgEconomy}</span>
      </article>
    </section>
  `;

  const charts = `
    <section class="charts-grid">
      <article class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Impact Index Leaders</h2>
          <p class="panel-subtitle">Composite per-match batting, bowling &amp; fielding rating</p>
        </div>
        <div class="chart-wrap">${renderTopImpactBarChart(filteredPlayers)}</div>
      </article>

      <article class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Batting Efficiency Matrix</h2>
          <p class="panel-subtitle">Strike Rate vs Batting Average (bubble size = total runs)</p>
        </div>
        <div class="chart-wrap">${renderBattingQuadrantChart(filteredPlayers)}</div>
      </article>
    </section>
  `;

  const rowsHtml = filteredPlayers.length
    ? filteredPlayers
        .map(
          (p) => `
        <tr data-player-id="${esc(p.id)}">
          <td class="player-name-cell">${esc(p.name)}</td>
          <td>${teamPill(p.team)}</td>
          <td><span class="role-pill">${esc(p.role)}</span></td>
          <td class="num">${p.matches}</td>
          <td class="num"><strong>${p.runs}</strong></td>
          <td class="num">${p.battingAverage}</td>
          <td class="num">${p.strikeRate}</td>
          <td class="num">${p.sixes}</td>
          <td class="num"><strong>${p.wickets}</strong></td>
          <td class="num">${p.overs > 0 ? p.economy : '—'}</td>
          <td class="num"><span class="impact-badge">${p.impactScore}</span></td>
        </tr>
      `
        )
        .join('')
    : `<tr><td colspan="11" class="empty-state">No players matched your filter criteria.</td></tr>`;

  const leaderboard = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Player Performance Leaderboard</h2>
        <p class="panel-subtitle">Click column headers to sort &middot; Click any player row for deep-dive</p>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th data-sort="name">Player${sortIndicator('name')}</th>
              <th data-sort="team">Team${sortIndicator('team')}</th>
              <th data-sort="role">Role${sortIndicator('role')}</th>
              <th class="num" data-sort="matches">Mat${sortIndicator('matches')}</th>
              <th class="num" data-sort="runs">Runs${sortIndicator('runs')}</th>
              <th class="num" data-sort="battingAverage">Avg${sortIndicator('battingAverage')}</th>
              <th class="num" data-sort="strikeRate">SR${sortIndicator('strikeRate')}</th>
              <th class="num" data-sort="sixes">6s${sortIndicator('sixes')}</th>
              <th class="num" data-sort="wickets">Wkts${sortIndicator('wickets')}</th>
              <th class="num" data-sort="economy">Econ${sortIndicator('economy')}</th>
              <th class="num" data-sort="impactScore">Impact${sortIndicator('impactScore')}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </section>
  `;

  return kpis + charts + leaderboard;
}

function renderPlayerDeepDiveView(filteredPlayers) {
  const pool = filteredPlayers.length ? filteredPlayers : queryPlayers(PLAYERS);
  const current = pool.find((p) => p.id === state.selectedPlayerId) || pool[0];
  state.selectedPlayerId = current.id;

  const teamColor = TEAMS[current.team]?.accent || '#2563eb';
  const options = PLAYERS.map(
    (p) => `<option value="${esc(p.id)}" ${p.id === current.id ? 'selected' : ''}>${esc(p.name)} (${p.team} &middot; ${p.role})</option>`
  ).join('');

  const fullAggregate = aggregatePlayerStats(
    PLAYERS.find((p) => p.id === current.id),
    { season: state.season, team: state.team }
  ) || aggregatePlayerStats(PLAYERS.find((p) => p.id === current.id));

  const seasonRowsHtml = fullAggregate.seasonRows
    .map(
      (r) => `
      <tr>
        <td><strong>${r.season}</strong></td>
        <td>${teamPill(r.team)}</td>
        <td class="num">${r.matches}</td>
        <td class="num">${r.runs}</td>
        <td class="num">${r.highest}</td>
        <td class="num">${r.balls > 0 ? ((r.runs / r.balls) * 100).toFixed(1) : '—'}</td>
        <td class="num">${r.fours}/${r.sixes}</td>
        <td class="num">${r.overs > 0 ? r.wickets : '—'}</td>
        <td class="num">${r.overs > 0 ? r.overs : '—'}</td>
      </tr>
    `
    )
    .join('');

  return `
    <section class="panel selector-row">
      <label for="deepDivePlayerSelect"><strong>Inspect Player:</strong></label>
      <select id="deepDivePlayerSelect">${options}</select>
    </section>

    <section class="panel profile-hero">
      <div class="profile-meta">
        <div class="jersey-badge" style="background:${teamColor}">#${fullAggregate.jersey}</div>
        <div>
          <h2 class="profile-name">${esc(fullAggregate.name)}</h2>
          <div class="profile-tags">
            ${teamPill(fullAggregate.team)}
            <span class="role-pill">${esc(fullAggregate.role)}</span>
            <span>${esc(fullAggregate.battingStyle)}</span>
            <span>&middot;</span>
            <span>${esc(fullAggregate.bowlingStyle)}</span>
            <span>&middot;</span>
            <span>${esc(fullAggregate.nationality)}</span>
          </div>
        </div>
      </div>
      <div>
        <div class="kpi-label" style="margin-bottom:6px;">Recent Form</div>
        <div class="form-pills">
          ${fullAggregate.recentForm.map((item) => `<span class="form-pill">${esc(item)}</span>`).join('')}
        </div>
      </div>
    </section>

    <section class="kpi-grid">
      <article class="kpi-card">
        <span class="kpi-label">Matches / Runs</span>
        <strong class="kpi-value">${fullAggregate.runs.toLocaleString()}</strong>
        <span class="kpi-meta">${fullAggregate.matches} matches &middot; HS ${esc(fullAggregate.highest)}</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Average / Strike Rate</span>
        <strong class="kpi-value">${fullAggregate.battingAverage} / ${fullAggregate.strikeRate}</strong>
        <span class="kpi-meta">Boundary %: ${fullAggregate.boundaryPct}%</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Wickets / Economy</span>
        <strong class="kpi-value">${fullAggregate.wickets} / ${fullAggregate.overs > 0 ? fullAggregate.economy : '—'}</strong>
        <span class="kpi-meta">${fullAggregate.overs > 0 ? `Dot Ball %: ${fullAggregate.dotBallPct}%` : 'Primary batter'}</span>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Impact Score</span>
        <strong class="kpi-value">${fullAggregate.impactScore}</strong>
        <span class="kpi-meta">${fullAggregate.fifties}x50s &middot; ${fullAggregate.hundreds}x100s &middot; ${fullAggregate.catches} catches</span>
      </article>
    </section>

    <section class="charts-grid">
      <article class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Season-by-Season Output</h3>
          <p class="panel-subtitle">Hover bars for season strike rate / economy</p>
        </div>
        <div class="chart-wrap">${renderSeasonTrendChart(fullAggregate)}</div>
      </article>

      <article class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Match Phase Breakdown</h3>
          <p class="panel-subtitle">Powerplay, Middle &amp; Death overs impact</p>
        </div>
        ${renderPhaseBreakdownChart(fullAggregate)}
      </article>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h3 class="panel-title">Season Log</h3>
        <p class="panel-subtitle">Year-by-year breakdown matching active filters</p>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Season</th>
              <th>Team</th>
              <th class="num">Matches</th>
              <th class="num">Runs</th>
              <th class="num">Highest</th>
              <th class="num">SR</th>
              <th class="num">4s / 6s</th>
              <th class="num">Wickets</th>
              <th class="num">Overs</th>
            </tr>
          </thead>
          <tbody>${seasonRowsHtml}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderCompareView() {
  const playerOptions = (selectedId) =>
    PLAYERS.map(
      (p) => `<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${esc(p.name)} (${p.team})</option>`
    ).join('');

  const rawA = PLAYERS.find((p) => p.id === state.compareAId) || PLAYERS[0];
  const rawB = PLAYERS.find((p) => p.id === state.compareBId) || PLAYERS[1];
  const a = aggregatePlayerStats(rawA, { season: state.season }) || aggregatePlayerStats(rawA);
  const b = aggregatePlayerStats(rawB, { season: state.season }) || aggregatePlayerStats(rawB);

  const metrics = [
    { label: 'Impact Score', valA: a.impactScore, valB: b.impactScore, higherBetter: true },
    { label: 'Total Runs', valA: a.runs, valB: b.runs, higherBetter: true },
    { label: 'Batting Avg', valA: a.battingAverage, valB: b.battingAverage, higherBetter: true },
    { label: 'Strike Rate', valA: a.strikeRate, valB: b.strikeRate, higherBetter: true },
    { label: 'Sixes Hit', valA: a.sixes, valB: b.sixes, higherBetter: true },
    { label: 'Wickets', valA: a.wickets, valB: b.wickets, higherBetter: true },
    { label: 'Economy', valA: a.economy, valB: b.economy, higherBetter: false },
  ];

  const colorA = TEAMS[a.team]?.accent || '#2563eb';
  const colorB = TEAMS[b.team]?.accent || '#10b981';

  const metricRows = metrics
    .map((m) => {
      const max = Math.max(m.valA, m.valB, 1);
      const pctA = Math.round((m.valA / max) * 100);
      const pctB = Math.round((m.valB / max) * 100);
      const aWins = m.higherBetter ? m.valA > m.valB : m.valA > 0 && (m.valB === 0 || m.valA < m.valB);
      const bWins = m.higherBetter ? m.valB > m.valA : m.valB > 0 && (m.valA === 0 || m.valB < m.valA);

      return `
        <div class="metric-compare-row">
          <span class="compare-val left ${aWins ? 'winner' : ''}">${m.valA}</span>
          <div class="compare-bar-track reverse">
            <div class="compare-bar-fill" style="width:${pctA}%; background:${colorA}"></div>
          </div>
          <span class="metric-compare-label">${m.label}</span>
          <div class="compare-bar-track">
            <div class="compare-bar-fill" style="width:${pctB}%; background:${colorB}"></div>
          </div>
          <span class="compare-val ${bWins ? 'winner' : ''}">${m.valB}</span>
        </div>
      `;
    })
    .join('');

  return `
    <section class="panel selector-row">
      <div>
        <label for="compareASelect"><strong>Player A:</strong></label>
        <select id="compareASelect">${playerOptions(a.id)}</select>
      </div>
      <div>
        <label for="compareBSelect"><strong>Player B:</strong></label>
        <select id="compareBSelect">${playerOptions(b.id)}</select>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">${esc(a.name)} vs ${esc(b.name)}</h2>
        <p class="panel-subtitle">Season scope: ${state.season === 'ALL' ? '2020–2025 Combined' : `IPL ${state.season}`}</p>
      </div>
      <div class="metric-compare-list">${metricRows}</div>
    </section>

    <section class="compare-grid">
      <article class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${esc(a.name)} ${teamPill(a.team)}</h3>
          <p class="panel-subtitle">Season trajectory</p>
        </div>
        <div class="chart-wrap">${renderSeasonTrendChart(a)}</div>
      </article>
      <article class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${esc(b.name)} ${teamPill(b.team)}</h3>
          <p class="panel-subtitle">Season trajectory</p>
        </div>
        <div class="chart-wrap">${renderSeasonTrendChart(b)}</div>
      </article>
    </section>
  `;
}

function render() {
  const filteredPlayers = queryPlayers(PLAYERS, {
    season: state.season,
    team: state.team,
    role: state.role,
    search: state.search,
    sortBy: state.sortBy,
    sortDir: state.sortDir,
  });

  const summary = computeCohortSummary(filteredPlayers);

  els.tabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });

  if (state.view === 'overview') {
    els.mainContent.innerHTML = renderOverviewView(filteredPlayers, summary);
  } else if (state.view === 'player') {
    els.mainContent.innerHTML = renderPlayerDeepDiveView(filteredPlayers);
  } else {
    els.mainContent.innerHTML = renderCompareView();
  }

  els.footerSummary.textContent = `Showing ${filteredPlayers.length} of ${PLAYERS.length} players | ${summary.totalRuns.toLocaleString()} runs | ${summary.totalWickets.toLocaleString()} wickets`;
}

function bindEvents() {
  els.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      render();
    });
  });

  els.seasonFilter.addEventListener('change', (e) => {
    state.season = e.target.value;
    render();
  });

  els.teamFilter.addEventListener('change', (e) => {
    state.team = e.target.value;
    render();
  });

  els.roleFilter.addEventListener('change', (e) => {
    state.role = e.target.value;
    render();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    render();
  });

  els.resetFiltersBtn.addEventListener('click', () => {
    state.season = 'ALL';
    state.team = 'ALL';
    state.role = 'ALL';
    state.search = '';
    els.seasonFilter.value = 'ALL';
    els.teamFilter.value = 'ALL';
    els.roleFilter.value = 'ALL';
    els.searchInput.value = '';
    render();
  });

  els.mainContent.addEventListener('click', (e) => {
    const sortTh = e.target.closest('th[data-sort]');
    if (sortTh) {
      const col = sortTh.dataset.sort;
      if (state.sortBy === col) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortBy = col;
        state.sortDir = col === 'economy' || col === 'name' ? 'asc' : 'desc';
      }
      render();
      return;
    }

    const row = e.target.closest('tr[data-player-id]');
    if (row) {
      state.selectedPlayerId = row.dataset.playerId;
      state.view = 'player';
      render();
    }
  });

  els.mainContent.addEventListener('change', (e) => {
    if (e.target.id === 'deepDivePlayerSelect') {
      state.selectedPlayerId = e.target.value;
      render();
    } else if (e.target.id === 'compareASelect') {
      state.compareAId = e.target.value;
      render();
    } else if (e.target.id === 'compareBSelect') {
      state.compareBId = e.target.value;
      render();
    }
  });

  els.mainContent.addEventListener('mouseover', (e) => {
    const item = e.target.closest('[data-tip]');
    if (!item) return;
    els.tooltip.textContent = item.getAttribute('data-tip');
    els.tooltip.hidden = false;
  });

  els.mainContent.addEventListener('mousemove', (e) => {
    if (els.tooltip.hidden) return;
    els.tooltip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
    els.tooltip.style.top = `${e.clientY + 14}px`;
  });

  els.mainContent.addEventListener('mouseout', (e) => {
    if (!e.target.closest('[data-tip]')) return;
    els.tooltip.hidden = true;
  });
}

populateFilters();
bindEvents();
render();
