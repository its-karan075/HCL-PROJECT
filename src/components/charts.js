import { TEAMS } from '../data/iplData.js';

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Horizontal bar chart of top players by Impact Score.
 */
export function renderTopImpactBarChart(players) {
  const top = [...players].sort((a, b) => b.impactScore - a.impactScore).slice(0, 8);
  if (!top.length) {
    return '<div class="empty-state">No players match the active filters.</div>';
  }

  const width = 560;
  const rowH = 34;
  const padTop = 14;
  const padLeft = 148;
  const padRight = 56;
  const height = padTop + top.length * rowH + 18;
  const barAreaW = width - padLeft - padRight;
  const maxVal = Math.max(...top.map((p) => p.impactScore), 1);

  const bars = top
    .map((p, idx) => {
      const y = padTop + idx * rowH;
      const barW = Math.max(6, (p.impactScore / maxVal) * barAreaW);
      const color = TEAMS[p.team]?.accent || 'var(--chart-1)';
      const tip = `${p.name} (${p.team}) | Impact: ${p.impactScore} | Runs: ${p.runs} | Wkts: ${p.wickets}`;

      return `
        <g class="chart-item" data-tip="${escapeAttr(tip)}">
          <text x="${padLeft - 10}" y="${y + 18}" text-anchor="end" fill="var(--text-primary)" font-size="12" font-weight="600">${escapeAttr(p.name)}</text>
          <rect x="${padLeft}" y="${y + 5}" width="${barAreaW}" height="18" rx="6" fill="var(--bg-surface-muted)" />
          <rect x="${padLeft}" y="${y + 5}" width="${barW.toFixed(1)}" height="18" rx="6" fill="${color}" opacity="0.92" />
          <text x="${padLeft + barW + 8}" y="${y + 18}" fill="var(--text-secondary)" font-size="12" font-weight="700">${p.impactScore}</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Top players by impact score">${bars}</svg>`;
}

/**
 * Scatter quadrant plot: Batting Strike Rate vs Batting Average (for batters/all-rounders/WK).
 */
export function renderBattingQuadrantChart(players) {
  const batters = players.filter((p) => p.balls >= 30);
  if (!batters.length) {
    return '<div class="empty-state">No batting sample (30+ balls) in current filter.</div>';
  }

  const width = 560;
  const height = 300;
  const pad = { top: 24, right: 26, bottom: 42, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const avgVals = batters.map((b) => b.battingAverage);
  const srVals = batters.map((b) => b.strikeRate);

  const minAvg = Math.max(0, Math.floor(Math.min(...avgVals) - 5));
  const maxAvg = Math.ceil(Math.max(...avgVals) + 6);
  const minSr = Math.max(80, Math.floor(Math.min(...srVals) - 10));
  const maxSr = Math.ceil(Math.max(...srVals) + 12);

  const xScale = (v) => pad.left + ((v - minAvg) / Math.max(1, maxAvg - minAvg)) * plotW;
  const yScale = (v) => pad.top + plotH - ((v - minSr) / Math.max(1, maxSr - minSr)) * plotH;

  const midAvg = (minAvg + maxAvg) / 2;
  const midSr = (minSr + maxSr) / 2;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const y = pad.top + t * plotH;
      const srLabel = Math.round(maxSr - t * (maxSr - minSr));
      return `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--chart-grid)" stroke-dasharray="3 3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="10">${srLabel}</text>
      `;
    })
    .join('');

  const xTicks = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const x = pad.left + t * plotW;
      const avgLabel = Math.round(minAvg + t * (maxAvg - minAvg));
      return `<text x="${x}" y="${height - 18}" text-anchor="middle" fill="var(--text-muted)" font-size="10">${avgLabel}</text>`;
    })
    .join('');

  const points = batters
    .map((p) => {
      const cx = xScale(p.battingAverage);
      const cy = yScale(p.strikeRate);
      const r = Math.min(13, Math.max(5.5, Math.sqrt(p.runs) * 0.23));
      const color = TEAMS[p.team]?.accent || 'var(--chart-1)';
      const tip = `${p.name} (${p.team}) | Avg: ${p.battingAverage} | SR: ${p.strikeRate} | Runs: ${p.runs}`;
      return `
        <g class="chart-item" data-tip="${escapeAttr(tip)}">
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity="0.82" stroke="#ffffff" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="${(cy - r - 4).toFixed(1)}" text-anchor="middle" fill="var(--text-secondary)" font-size="9.5" font-weight="600">${escapeAttr(p.name.split(' ').slice(-1)[0])}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Strike rate versus batting average scatter chart">
      ${gridLines}
      ${xTicks}
      <line x1="${xScale(midAvg)}" y1="${pad.top}" x2="${xScale(midAvg)}" y2="${pad.top + plotH}" stroke="var(--border-strong)" stroke-dasharray="5 4" />
      <line x1="${pad.left}" y1="${yScale(midSr)}" x2="${width - pad.right}" y2="${yScale(midSr)}" stroke="var(--border-strong)" stroke-dasharray="5 4" />
      <text x="${width / 2}" y="${height - 3}" text-anchor="middle" fill="var(--text-muted)" font-size="10.5" font-weight="600">Batting Average</text>
      <text x="14" y="${height / 2}" text-anchor="middle" fill="var(--text-muted)" font-size="10.5" font-weight="600" transform="rotate(-90 14 ${height / 2})">Strike Rate</text>
      ${points}
    </svg>
  `;
}

/**
 * Season-by-season trajectory bar chart for a single player.
 */
export function renderSeasonTrendChart(player) {
  const rows = [...player.seasonRows].sort((a, b) => a.season - b.season);
  if (!rows.length) {
    return '<div class="empty-state">No season records available.</div>';
  }

  const isPureBowler = player.role === 'Bowler';
  const metricKey = isPureBowler ? 'wickets' : 'runs';
  const metricLabel = isPureBowler ? 'Wickets' : 'Runs';

  const width = 560;
  const height = 270;
  const pad = { top: 26, right: 24, bottom: 38, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(...rows.map((r) => r[metricKey]), 10);
  const slotW = plotW / rows.length;
  const barW = Math.min(46, slotW * 0.56);
  const color = TEAMS[player.team]?.accent || 'var(--chart-1)';

  const grid = [0, 0.5, 1]
    .map((t) => {
      const y = pad.top + t * plotH;
      const val = Math.round(maxVal * (1 - t));
      return `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--chart-grid)" stroke-dasharray="3 3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="10">${val}</text>
      `;
    })
    .join('');

  const bars = rows
    .map((r, i) => {
      const val = r[metricKey];
      const h = (val / maxVal) * plotH;
      const x = pad.left + i * slotW + (slotW - barW) / 2;
      const y = pad.top + plotH - h;
      const subMetric = isPureBowler
        ? `Econ: ${r.overs > 0 ? (r.runsConceded / (Math.floor(r.overs) + (r.overs % 1) * (10 / 6))).toFixed(2) : '0.00'}`
        : `SR: ${r.balls > 0 ? ((r.runs / r.balls) * 100).toFixed(1) : '0.0'}`;
      const tip = `${r.season} (${r.team}) | ${metricLabel}: ${val} | ${subMetric} | Matches: ${r.matches}`;

      return `
        <g class="chart-item" data-tip="${escapeAttr(tip)}">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="6" fill="${color}" />
          <text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(14, y - 6).toFixed(1)}" text-anchor="middle" fill="var(--text-primary)" font-size="11" font-weight="700">${val}</text>
          <text x="${(x + barW / 2).toFixed(1)}" y="${height - 14}" text-anchor="middle" fill="var(--text-secondary)" font-size="11" font-weight="600">${r.season}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Season by season ${metricLabel} trend">
      ${grid}
      ${bars}
    </svg>
  `;
}

/**
 * Phase breakdown chart across Powerplay (1-6), Middle (7-15), and Death (16-20).
 */
export function renderPhaseBreakdownChart(player) {
  const phases = [
    { key: 'powerplay', label: 'Powerplay (1–6)' },
    { key: 'middle', label: 'Middle (7–15)' },
    { key: 'death', label: 'Death (16–20)' },
  ];

  const isBowler = player.role === 'Bowler';
  const rows = phases.map((ph) => {
    const data = player.phases[ph.key] || { runs: 0, balls: 0, wickets: 0, econ: 0 };
    if (isBowler) {
      return { label: ph.label, primary: data.wickets, secondary: data.econ, unit: 'wkts', subLabel: `Econ ${data.econ}` };
    }
    const sr = data.balls > 0 ? Number(((data.runs / data.balls) * 100).toFixed(1)) : 0;
    return { label: ph.label, primary: sr, secondary: data.runs, unit: 'SR', subLabel: `${data.runs} runs` };
  });

  const maxVal = Math.max(...rows.map((r) => r.primary), 1);

  return `
    <div class="split-bars">
      ${rows
        .map((r) => {
          const pct = Math.min(100, Math.round((r.primary / maxVal) * 100));
          return `
            <div class="split-row">
              <div class="split-label-line">
                <span>${r.label}</span>
                <span><strong>${r.primary} ${r.unit}</strong> &middot; ${r.subLabel}</span>
              </div>
              <div class="split-track">
                <div class="split-fill" style="width: ${pct}%; background: ${TEAMS[player.team]?.accent || 'var(--chart-1)'};"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
