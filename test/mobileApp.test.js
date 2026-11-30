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

test('dark-mode contrast overrides cover light panels and dark-surface labels',()=>{
  const css=read('mobile-app.css');
  assert.match(css,/:is\(\.signature-event,\.peer-lane,\.arcade-console\).*color:#173b59/);
  for(const selector of ['.growth-scoreboard strong','.rank-pair strong','.profile-name','.imx-ranks span','.video-heading>span','.log-change[data-direction=add]'])assert.ok(css.includes(selector),selector);
  assert.match(css,/\.imx-program button\[aria-pressed=true\]\{background:#1268ad;color:white\}/);
});

test('theme foreground pairs meet normal-text AA contrast',()=>{
  const lum=hex=>{const values=hex.match(/\w\w/g).map(n=>{const v=parseInt(n,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return values[0]*.2126+values[1]*.7152+values[2]*.0722;};
  const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  for(const bg of ['edf6ff','eaf7f2','eef8f5','f4f1f8','fbf6eb','f2f7fc','fff0b9'])assert.ok(ratio('173b59',bg)>=4.5,bg);
  for(const fg of ['9cd7ff','ffb4bf','bcd6e9'])for(const bg of ['192c3c','20384a'])assert.ok(ratio(fg,bg)>=4.5,fg+' on '+bg);
  assert.ok(ratio('ffffff','1268ad')>=4.5);
  for(const color of ['8bcfff','ffafbd'])assert.ok(ratio(color,'192c3c')>=3,'growth line '+color);
  assert.ok(ratio('d2e5f3','20384a')>=4.5,'growth legend text');
  assert.match(read('mobile-app.css'),/growth-chart,\.growth-detail \.growth-legend\)\{--green:#8bcfff;--red:#ffafbd\}/);
});
