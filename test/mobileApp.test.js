const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('PWA manifest and assets support GitHub project subpaths',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
  for(const icon of manifest.icons){const bytes=fs.readFileSync(path.join(__dirname,'..',icon.src.split('?')[0]));assert.equal(bytes.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
  assert.match(read('index.html'),/manifest.webmanifest/);
  for(const file of ['manifest.webmanifest','app-sw.js','mobile-app.js','mobile-app.css']){assert.ok(read('server.js').includes('"/'+file+'"'));assert.ok(read('.github/workflows/deploy-laneline.yml').includes(file));}
});
test('mobile controls preserve page switching and user layout preference',()=>{
  const client=read('mobile-app.js');assert.match(client,/laneline-layout/);assert.match(client,/window.showPage\(page\)/);assert.match(client,/aria-current/);assert.match(client,/beforeinstallprompt/);assert.match(client,/appinstalled/);
  assert.match(read('index.html'),/laneline:page/);assert.match(read('mobile-app.css'),/safe-area-inset-bottom/);
});
test('service worker excludes swimmer datasets and backend requests',()=>{
  const sw=read('app-sw.js');assert.match(sw,/allowed.has\(e.request.url\)/);assert.doesNotMatch(sw,/['"](?:datahub-history.json|swimmer-roster.json|\/api\/)/);assert.match(sw,/fetch\(e.request\)/);
});
test('appearance supports saved overrides and iPhone system changes',()=>{
 const client=read('mobile-app.js');assert.match(client,/laneline-appearance/);assert.match(client,/prefers-color-scheme:dark/);assert.match(client,/systemAppearance.addEventListener\('change'/);assert.match(client,/visibilitychange/);assert.match(read('mobile-app.css'),/html\[data-theme=dark\]/);
 assert.match(read('index.html'),/visibilitychange.*refreshSeededSwimmersFromDataHubCache/);
});

test('phone refinement preserves touch targets, scroll lock and reduced motion',()=>{
  const client=read('mobile-app.js'),css=read('mobile-app.css');
  assert.match(client,/classList.add\('phone-sheet-open'\)/);
  assert.match(client,/classList.remove\('phone-sheet-open'\)/);
  assert.match(css,/width:44px;height:44px/);
  assert.match(css,/phone-sheet-enter/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\).*phone-more\[open\]\{animation:none\}/);
  assert.match(read('index.html'),/data-phone-label="Rank"/);
});

test('light suggestion cards keep dark readable text and links in dark mode',()=>{
  const css=read('mobile-app.css');
  assert.match(css,/html\[data-theme=dark\] \.main \.suggestion-card :is\(h3,p,small,strong,\.section-label\)\{color:#173b59!important/);
  assert.match(css,/html\[data-theme=dark\] \.main \.suggestion-card a\{color:#075ba3!important/);
});
