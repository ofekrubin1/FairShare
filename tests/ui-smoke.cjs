const {chromium}=require('playwright');
// UI smoke test. Needs: emulators running + `npm run dev` (port 5173). Run: node tests/ui-smoke.cjs
const S=require('os').tmpdir()+'/';
async function signIn(page,email,name){
  await page.evaluate(([e,n])=>localStorage.fsTestUser=JSON.stringify({email:e,name:n}),[email,name]);
  await page.click('.gbtn');
}
(async()=>{
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-fairshare/databases/(default)/documents',{method:'DELETE'});await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-fairshare/accounts',{method:'DELETE'});
  const b=await chromium.launch(); const errs=[];
  const a=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
  await a.goto('http://localhost:5173'); await signIn(a,'admin@x.test','Admin');
  await a.waitForSelector('[data-a=create]'); await a.click('[data-a=create]');
  await a.waitForTimeout(4000); await a.screenshot({path:S+'ui-a0.png'}); console.log(await a.evaluate(()=>document.body.className+' | '+document.querySelector('#app,main')?.innerText.slice(0,300)));
  await a.waitForTimeout(1500); await a.screenshot({path:S+'ui-a1.png'});
  await a.click('[data-a=tab][data-v=set]'); await a.waitForTimeout(800);
  const codes=await a.$$eval('.code',e=>e.map(x=>x.textContent)); console.log('codes',codes);
  await a.screenshot({path:S+'ui-a2.png',fullPage:true});
  const c=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
  c.on('pageerror',e=>errs.push('C '+e.message));
  await c.goto('http://localhost:5173'); await signIn(c,'fam@x.test','Fam');
  await c.waitForSelector('#j-code'); await c.fill('#j-code',codes[codes.length-1]);
  await c.click('#joinf button[type=submit]'); await c.waitForTimeout(3000);
  await c.screenshot({path:S+'ui-c1.png'});
  console.log('viewer edit-only visible:',await c.$$eval('.edit-only',e=>e.filter(x=>x.offsetParent).length));
  await a.waitForTimeout(1500); await a.screenshot({path:S+'ui-a3.png',fullPage:true});
  await a.selectOption('select[data-role]','edit'); await a.waitForTimeout(2500);
  console.log('after promotion, partner edit-only visible:',await c.$$eval('.edit-only',e=>e.filter(x=>x.offsetParent).length)>0);
  await a.setInputFiles('#imp',require('path').join(__dirname,'sample-import.json')); await a.waitForTimeout(3000);
  console.log('admin toast:',await a.$eval('#toast,.toast',e=>e.textContent).catch(()=>'?'));
  await a.click('[data-a=tab][data-v=list]').catch(()=>{}); 
  await c.waitForTimeout(2000); await c.screenshot({path:S+'ui-c2.png'});
  console.log('viewer rows:',await c.$$eval('.row',e=>e.length));
  console.log('errors',errs); await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
