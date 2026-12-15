import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYERS } from '../src/data/iplData.js';
import {
  aggregatePlayerStats,
  ballsToOversNotation,
  computeCohortSummary,
  oversToBalls,
  queryPlayers,
} from '../src/utils/analytics.js';

test('overs and balls conversion round-trips cricket overs notation', () => {
  assert.equal(oversToBalls(53.2), 320);
  assert.equal(ballsToOversNotation(320), 53.2);
  assert.equal(oversToBalls(0), 0);
  assert.equal(ballsToOversNotation(0), 0);
});

test('aggregatePlayerStats computes accurate batting and bowling metrics', () => {
  const kohli = PLAYERS.find((p) => p.id === 'virat-kohli');
  const agg2024 = aggregatePlayerStats(kohli, { season: 2024 });
  assert.equal(agg2024.runs, 741);
  assert.equal(agg2024.battingAverage, 61.75);
  assert.equal(agg2024.strikeRate, 154.7);

  const bumrah = PLAYERS.find((p) => p.id === 'jasprit-bumrah');
  const bumrah2024 = aggregatePlayerStats(bumrah, { season: 2024 });
  assert.equal(bumrah2024.wickets, 20);
  assert.equal(bumrah2024.overs, 51.5);
  assert.ok(bumrah2024.economy > 6 && bumrah2024.economy < 7);
});

test('queryPlayers filters by role, team, and search query', () => {
  const keepers = queryPlayers(PLAYERS, { role: 'Wicketkeeper' });
  assert.ok(keepers.length >= 3);
  assert.ok(keepers.every((p) => p.role === 'Wicketkeeper'));

  const rcb = queryPlayers(PLAYERS, { team: 'RCB', season: 2024 });
  assert.equal(rcb.length, 1);
  assert.equal(rcb[0].id, 'virat-kohli');

  const search = queryPlayers(PLAYERS, { search: 'bumrah' });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'jasprit-bumrah');
});

test('computeCohortSummary handles populated and empty cohorts', () => {
  const empty = computeCohortSummary([]);
  assert.equal(empty.totalPlayers, 0);
  assert.equal(empty.topScorer, null);

  const all = queryPlayers(PLAYERS);
  const summary = computeCohortSummary(all);
  assert.equal(summary.totalPlayers, PLAYERS.length);
  assert.ok(summary.totalRuns > 10000);
  assert.ok(summary.totalWickets > 400);
  assert.ok(summary.topScorer);
  assert.ok(summary.topWicketTaker);
});
