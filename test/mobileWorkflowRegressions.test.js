const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');

test('goal actions use the shared selected swimmer, not a removed picker',()=>{
  const sw={id:'iris'},row={event:'50 Breast SCY'};
  const context={selectedSwimmer:()=>sw,appState:{swimmers:[sw]},document:{getElementById:id=>{assert.equal(id,'goals-course');return {value:'SCY'};}},verifiedStandardsData:{},LaneLineInsights:{strengths:(selected)=>{assert.equal(selected,sw);return [{row}];}}};
  vm.createContext(context);
  vm.runInContext(html.slice(html.indexOf('function personalGoalContext('),html.indexOf('function pinPersonalGoal('))+'\nresult=personalGoalContext(0);',context);
  assert.equal(context.result.sw,sw);assert.equal(context.result.row,row);
  context.selectedSwimmer=()=>null;
  vm.runInContext('result=personalGoalContext(0);',context);assert.equal(context.result.row,null);
});

test('growth tooltips clear their text and visibility when dismissed',()=>{
  const tooltip={style:{display:'block'},textContent:'50 Breast SCY'};
  const context={document:{getElementById:id=>{assert.equal(id,'growth-tooltip');return tooltip;}}};
  vm.runInNewContext(html.slice(html.indexOf('function hideGrowthTooltip('),html.indexOf('function moveGrowthTooltip('))+'\nhideGrowthTooltip();',context);
  assert.equal(tooltip.style.display,'none');assert.equal(tooltip.textContent,'');
  assert.match(html.slice(html.indexOf('function showPage('),html.indexOf('function showPage(')+500),/hideGrowthTooltip\(\)/);
  const interactions=html.slice(html.indexOf('function attachGrowthChartInteractions('),html.indexOf('function growthTooltip('));
  assert.match(interactions,/container.onpointerleave=hideGrowthTooltip/);
  assert.match(interactions,/addEventListener\('click', \(\) => \{\s*hideGrowthTooltip\(\)/);
});

test('selected swimmer goals save and remove under their own event key',()=>{
  const sw={id:'iris'},row={event:'50 Breast SCY',time:'41.12'},saved={};let renders=0;
  const context={selectedSwimmer:()=>sw,appState:{swimmers:[sw]},verifiedStandardsData:{},
    document:{getElementById:id=>({value:id==='goals-course'?'SCY':'target-a'})},
    LaneLineInsights:{strengths:()=>[{row}]},LaneLineStandards:{eventKey:()=> '50 breast scy',targets:()=>[{id:'target-a',available:true,met:false,reference:false,label:'Nat. A',edition:'2024-2028',cut:'37.00'}]},
    readPersonalGoals:()=>({...saved}),localStorage:{setItem:(key,value)=>{assert.equal(key,'laneline-personal-goals');for(const key of Object.keys(saved))delete saved[key];Object.assign(saved,JSON.parse(value));}},renderInsights:()=>renders++,alert:()=>assert.fail('storage should succeed')};
  vm.createContext(context);
  vm.runInContext(html.slice(html.indexOf('function personalGoalContext('),html.indexOf('function renderGrowthPickers()'))+'\npinPersonalGoal(0);',context);
  assert.equal(saved['iris|50 breast scy'].baseline,'41.12');assert.equal(saved['iris|50 breast scy'].cut,'37.00');
  vm.runInContext('removePersonalGoal(0);',context);assert.deepEqual(saved,{});assert.equal(renders,2);
});
