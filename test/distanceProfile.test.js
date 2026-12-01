const test=require('node:test');
const assert=require('node:assert/strict');
const I=require('../insights-engine');
const rated=(event,ratio)=>({row:{event,time:'1:00.00'},ratio});

test('exactly two bands; all 200s and 400 IM are long distance',()=>{
  const result=I.distanceProfile(['200 Free','200 Back','200 Breast','200 Fly','200 IM','400 IM','500 Free','1500 Free','1650 Free'].map(e=>rated(e,.9)));
  assert.equal(result.groups.length,2);
  assert.equal(result.groups[0].count,0);
  assert.equal(result.groups[1].count,9);
  assert.equal(result.label,'Long distance results only');
});
test('labels compare indices, with a three percent balanced tolerance',()=>{
  assert.equal(I.distanceProfile([rated('50 Free',1),rated('200 Free',.8)]).label,'Sprint-leaning');
  assert.equal(I.distanceProfile([rated('100 Free',.8),rated('400 IM',1)]).label,'Long-distance leaning');
  assert.equal(I.distanceProfile([rated('100 Free',1),rated('200 Free',.98)]).label,'Sprint / long-distance balance');
});
test('pie shares emphasize relative ability, not race count',()=>{
  const rows=[rated('50 Free',.9),rated('100 Free',.8),rated('200 Free',.8),rated('500 Free',.9)];
  const profile=I.distanceProfile(rows);
  assert.equal(profile.groups[0].share,.5);
  assert.equal(profile.groups[1].share,.5);
  assert.deepEqual(I.distanceProfile([...rows,rated('200 Fly',.2)]).groups.map(g=>g.share),[.5,.5]);
});
test('deduplicates events, ignores invalid ratings and leaves inputs alone',()=>{
  const rows=[rated('100 Freestyle SCY',.9),rated('100 Free SCY',.95),rated('50 Free SCY',.85),rated('100 Back SCY',.4),rated('25 Free SCY',1.5),rated('200 Free SCY',NaN),rated('500 Free SCY',0)];
  const before=JSON.stringify(rows),result=I.distanceProfile(rows);
  assert.equal(result.groups[0].count,3);
  assert.ok(Math.abs(result.groups[0].index-.9)<1e-10);
  assert.equal(result.groups[0].evidence.length,2);
  assert.equal(result.provisional,true);
  assert.equal(JSON.stringify(rows),before);
  assert.ok(I.distanceProfile([]).groups.every(g=>g.share===0));
});
test('combined type joins distance and stroke and handles dual or missing strengths',()=>{
  assert.equal(I.swimmerType([rated('50 Free',1),rated('200 Free',.8)]),'Sprint freestyler');
  assert.equal(I.swimmerType([rated('50 Breast',.8),rated('200 Breast',1)]),'Long-distance breaststroker');
  assert.equal(I.swimmerType([rated('50 Breast',1),rated('100 Back',.99)]),'Sprint breaststroker / backstroker');
  assert.equal(I.swimmerType([]),'Not enough rated times');
});
test('yearly distance and combined type use only that years races and selected course',()=>{
  const data=require('../time-standards.json');
  const race=(event,time,date)=>({event,time,date,meet:'Test'});
  const history=[race('50 Free SCY','25.00','2025-10-01'),race('200 Breast SCY','2:10.00','2026-10-01'),race('50 Free LCM','24.00','2026-10-01')];
  const swimmer={id:'test',division:'boys',ageGroup:'12',timeHistory:history,bestTimes:history};
  const years=I.yearlyArchetypes(swimmer,'SCY',data);
  assert.deepEqual(years.map(y=>y.year),[2026,2025]);
  assert.equal(years[0].combinedLabel,'Long-distance breaststroker');
  assert.equal(years[1].combinedLabel,'Sprint freestyler');
  assert.equal(years[0].distance.groups[0].count,0);
  assert.equal(years[1].distance.groups[1].count,0);
  assert.ok(years.every(y=>y.distance.provisional));
});
