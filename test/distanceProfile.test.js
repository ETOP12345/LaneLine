const test = require('node:test');
const assert = require('node:assert/strict');
const {distanceProfile} = require('../insights-engine');
const rated = (event, ratio) => ({row: {event, time: '1:00.00'}, ratio});

test('distance profile compares standards indices rather than raw race times', () => {
  for (const [event, label] of [['100 Free SCY', 'Sprint-leaning'], ['200 Fly SCY', 'Middle-distance leaning'], ['1650 Free SCY', 'Distance-leaning']]) {
    const result = distanceProfile([rated('50 Free SCY', .7), rated('200 Free SCY', .7), rated('500 Free SCY', .7), rated(event, .95)]);
    assert.equal(result.label, label);
  }
});

test('distance profile recognizes balanced categories within three percent', () => {
  assert.equal(distanceProfile([rated('50 Free', 1), rated('200 Free', .98), rated('500 Free', .97)]).label, 'Versatile across distances');
  assert.equal(distanceProfile([rated('50 Free', 1), rated('200 Free', .98), rated('500 Free', .8)]).label, 'Sprint / middle-distance balance');
  assert.equal(distanceProfile([rated('50 Free', .8), rated('200 Free', 1), rated('500 Free', .98)]).label, 'Middle / long-distance balance');
});

test('400 IM is middle distance while long freestyle belongs to distance', () => {
  const result = distanceProfile(['400 IM LCM', '400 Freestyle LCM', '500 Free SCY', '1500 Free LCM', '1650 Free SCY'].map(event => rated(event, .8)));
  assert.equal(result.groups[1].count, 1);
  assert.equal(result.groups[2].count, 4);
});

test('uses two strongest distinct events and ignores invalid ratings', () => {
  const rows = [rated('100 Freestyle SCY', .9), rated('100 Free SCY', .95), rated('50 Free SCY', .85), rated('100 Back SCY', .4), rated('25 Free SCY', 1.5), rated('200 Free SCY', NaN), rated('500 Free SCY', 0)];
  const before = JSON.stringify(rows);
  const result = distanceProfile(rows);
  assert.equal(result.groups[0].count, 3);
  assert.ok(Math.abs(result.groups[0].index - .9) < 1e-10);
  assert.equal(result.groups[0].evidence.length, 2);
  assert.equal(result.label, 'Sprint results only');
  assert.equal(JSON.stringify(rows), before);
});

test('missing or sparse coverage remains provisional', () => {
  assert.equal(distanceProfile([]).label, 'Not enough rated times');
  assert.equal(distanceProfile([rated('100 Free', .9), rated('500 Free', .8)]).provisional, true);
  const complete = ['50 Free', '100 Free', '200 Free', '200 Back', '500 Free', '1650 Free'].map(event => rated(event, .9));
  assert.equal(distanceProfile(complete).provisional, false);
});
