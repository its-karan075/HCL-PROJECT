/**
 * Pure analytics helpers for aggregating and scoring IPL player statistics.
 */

/**
 * Converts cricket overs notation (e.g. 53.2 = 53 overs + 2 balls) to exact decimal overs.
 */
export function oversToDecimal(overs) {
  if (!overs || overs <= 0) return 0;
  const whole = Math.floor(overs);
  const balls = Math.round((overs - whole) * 10);
  return whole + balls / 6;
}

/**
 * Converts total balls bowled back into cricket overs notation (e.g. 320 balls -> 53.2).
 */
export function ballsToOversNotation(totalBalls) {
  if (!totalBalls || totalBalls <= 0) return 0;
  const whole = Math.floor(totalBalls / 6);
  const rem = totalBalls % 6;
  return Number(`${whole}.${rem}`);
}

export function oversToBalls(overs) {
  if (!overs || overs <= 0) return 0;
  const whole = Math.floor(overs);
  const balls = Math.round((overs - whole) * 10);
  return whole * 6 + balls;
}

/**
 * Aggregates a player's season rows filtered by season and team.
 */
export function aggregatePlayerStats(player, filters = {}) {
  const { season = 'ALL', team = 'ALL' } = filters;

  const matchingRows = player.seasons.filter((row) => {
    const seasonMatch = season === 'ALL' || row.season === Number(season);
    const teamMatch = team === 'ALL' || row.team === team;
    return seasonMatch && teamMatch;
  });

  if (matchingRows.length === 0) {
    return null;
  }

  const totals = matchingRows.reduce(
    (acc, row) => {
      acc.matches += row.matches;
      acc.innings += row.innings;
      acc.notOuts += row.notOuts;
      acc.runs += row.runs;
      acc.balls += row.balls;
      acc.fours += row.fours;
      acc.sixes += row.sixes;
      acc.fifties += row.fifties;
      acc.hundreds += row.hundreds;
      acc.ballsBowled += oversToBalls(row.overs);
      acc.runsConceded += row.runsConceded;
      acc.wickets += row.wickets;
      acc.dots += row.dots;
      acc.catches += row.catches;
      acc.latestTeam = row.team;
      return acc;
    },
    {
      matches: 0,
      innings: 0,
      notOuts: 0,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      fifties: 0,
      hundreds: 0,
      ballsBowled: 0,
      runsConceded: 0,
      wickets: 0,
      dots: 0,
      catches: 0,
      latestTeam: player.team,
    }
  );

  const dismissals = totals.innings - totals.notOuts;
  const battingAverage = dismissals > 0 ? totals.runs / dismissals : totals.runs;
  const strikeRate = totals.balls > 0 ? (totals.runs / totals.balls) * 100 : 0;
  const boundaryRuns = totals.fours * 4 + totals.sixes * 6;
  const boundaryPct = totals.runs > 0 ? (boundaryRuns / totals.runs) * 100 : 0;

  const decimalOvers = totals.ballsBowled / 6;
  const oversNotation = ballsToOversNotation(totals.ballsBowled);
  const economy = decimalOvers > 0 ? totals.runsConceded / decimalOvers : 0;
  const bowlingAverage = totals.wickets > 0 ? totals.runsConceded / totals.wickets : 0;
  const bowlingStrikeRate = totals.wickets > 0 ? totals.ballsBowled / totals.wickets : 0;
  const dotBallPct = totals.ballsBowled > 0 ? (totals.dots / totals.ballsBowled) * 100 : 0;

  // Highest score across matching seasons
  const highestScore = matchingRows.reduce((best, row) => {
    const val = parseInt(String(row.highest).replace('*', ''), 10) || 0;
    const bestVal = parseInt(String(best).replace('*', ''), 10) || 0;
    if (val > bestVal) return row.highest;
    if (val === bestVal && String(row.highest).includes('*')) return row.highest;
    return best;
  }, '0');

  // Composite Impact Score (normalized per match so single-season and multi-season are comparable)
  const battingImpact =
    totals.runs * 0.08 +
    totals.sixes * 0.45 +
    totals.fours * 0.2 +
    (strikeRate > 135 ? (strikeRate - 135) * 0.15 : 0);
  const bowlingImpact =
    totals.wickets * 2.8 +
    totals.dots * 0.08 +
    (decimalOvers >= 8 && economy > 0 && economy < 8.0 ? (8.0 - economy) * 2.2 : 0);
  const fieldingImpact = totals.catches * 0.4;
  const impactScore =
    totals.matches > 0
      ? Number(((battingImpact + bowlingImpact + fieldingImpact) / totals.matches * 10).toFixed(1))
      : 0;

  return {
    id: player.id,
    name: player.name,
    team: team === 'ALL' ? totals.latestTeam : team,
    role: player.role,
    battingStyle: player.battingStyle,
    bowlingStyle: player.bowlingStyle,
    nationality: player.nationality,
    jersey: player.jersey,
    phases: player.phases,
    splitVs: player.splitVs,
    recentForm: player.recentForm,
    seasonRows: matchingRows,
    ...totals,
    overs: oversNotation,
    highest: highestScore,
    battingAverage: Number(battingAverage.toFixed(2)),
    strikeRate: Number(strikeRate.toFixed(1)),
    boundaryPct: Number(boundaryPct.toFixed(1)),
    economy: Number(economy.toFixed(2)),
    bowlingAverage: Number(bowlingAverage.toFixed(2)),
    bowlingStrikeRate: Number(bowlingStrikeRate.toFixed(1)),
    dotBallPct: Number(dotBallPct.toFixed(1)),
    impactScore,
  };
}

/**
 * Filters, aggregates, and sorts the player list.
 */
export function queryPlayers(players, filters = {}) {
  const { season = 'ALL', team = 'ALL', role = 'ALL', search = '', sortBy = 'impactScore', sortDir = 'desc' } = filters;
  const normalizedSearch = search.trim().toLowerCase();

  const aggregated = players
    .filter((p) => role === 'ALL' || p.role === role)
    .filter((p) => !normalizedSearch || p.name.toLowerCase().includes(normalizedSearch) || p.team.toLowerCase().includes(normalizedSearch))
    .map((p) => aggregatePlayerStats(p, { season, team }))
    .filter(Boolean);

  aggregated.sort((a, b) => {
    const valA = a[sortBy] ?? 0;
    const valB = b[sortBy] ?? 0;
    if (typeof valA === 'string' && typeof valB === 'string') {
      return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    }
    return sortDir === 'asc' ? valA - valB : valB - valA;
  });

  return aggregated;
}

/**
 * Computes headline KPIs across the currently filtered player cohort.
 */
export function computeCohortSummary(aggregatedPlayers) {
  if (!aggregatedPlayers.length) {
    return {
      totalPlayers: 0,
      totalRuns: 0,
      totalWickets: 0,
      totalSixes: 0,
      avgStrikeRate: 0,
      avgEconomy: 0,
      topScorer: null,
      topWicketTaker: null,
      topImpact: null,
    };
  }

  let totalRuns = 0;
  let totalBalls = 0;
  let totalWickets = 0;
  let totalSixes = 0;
  let totalRunsConceded = 0;
  let totalBallsBowled = 0;

  let topScorer = aggregatedPlayers[0];
  let topWicketTaker = aggregatedPlayers[0];
  let topImpact = aggregatedPlayers[0];

  for (const p of aggregatedPlayers) {
    totalRuns += p.runs;
    totalBalls += p.balls;
    totalWickets += p.wickets;
    totalSixes += p.sixes;
    totalRunsConceded += p.runsConceded;
    totalBallsBowled += p.ballsBowled;

    if (p.runs > topScorer.runs) topScorer = p;
    if (p.wickets > topWicketTaker.wickets) topWicketTaker = p;
    if (p.impactScore > topImpact.impactScore) topImpact = p;
  }

  const avgStrikeRate = totalBalls > 0 ? Number(((totalRuns / totalBalls) * 100).toFixed(1)) : 0;
  const avgEconomy = totalBallsBowled > 0 ? Number((totalRunsConceded / (totalBallsBowled / 6)).toFixed(2)) : 0;

  return {
    totalPlayers: aggregatedPlayers.length,
    totalRuns,
    totalWickets,
    totalSixes,
    avgStrikeRate,
    avgEconomy,
    topScorer,
    topWicketTaker,
    topImpact,
  };
}
