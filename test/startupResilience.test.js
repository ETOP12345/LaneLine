const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('optional favorite refresh failure does not stop app startup',()=>{
  const html=fs.readFileSync('index.html','utf8');
  const start=html.indexOf('const favoriteTimeChecks=');
  const end=html.indexOf('\nloadState();',start);
  let notice='';
  const context=vm.createContext({window:{},alert:value=>{notice=value;}});
  vm.runInContext(html.slice(start,end),context);
  vm.runInContext('favoriteTimeChecks.resume();favoriteTimeChecks.remove("a");favoriteTimeChecks.reconcile("a");favoriteTimeChecks.request("a");',context);
  assert.equal(vm.runInContext('favoriteTimeChecks.status("a")',context),null);
  assert.match(notice,/unavailable/);
});
