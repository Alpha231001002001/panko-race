// Run with PLAYWRIGHT_CORE pointing to an installed playwright-core package.
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const {pathToFileURL} = require('url');
const path = require('path');
const assert = require('assert');
(async()=>{
 const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 });
 const context=await browser.newContext({viewport:{width:1440,height:900},offline:true});
 const page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await page.goto(pathToFileURL(path.resolve('index.html')).href+'#test');
 await page.waitForFunction(()=>!!window.PankoTest,{},{timeout:90000});
 await page.screenshot({path:'tests/garage.png'});
 assert.equal(await page.locator('#bikeName').textContent(),'Redsnap');
 await page.locator('#aboutBtn').click();
 assert.equal(await page.locator('#dialogTitle').textContent(),'Dipanko Misra');
 await page.locator('#dialogButtons button').first().click();
 let courses=await page.evaluate(()=>PankoTest.courses());
 console.log('courses',courses);assert.equal(courses.unique,5);assert(courses.noRepeats);
 await page.keyboard.press('KeyD');
 assert.equal(await page.locator('#bikeName').textContent(),'Mako');
 await page.locator('#prev').click();
 await page.keyboard.press('KeyM');
 assert.equal(await page.locator('#sound').textContent(),'SOUND OFF');
 await page.keyboard.press('KeyM');
 await page.locator('#testSaw').click();
 await page.locator('#start').click();
 assert.equal(await page.locator('#dialogTitle').textContent(),'Race setup');
 await page.locator('#lapInput').fill('4');
 await page.locator('#dialogButtons button').first().click();
 assert.equal((await page.evaluate(()=>PankoTest.state())).laps,4);
 await page.waitForFunction(()=>PankoTest.state().mode==='race',{},{timeout:90000});
 await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyD');await page.keyboard.down('Space');
 await page.waitForFunction(()=>PankoTest.state().lane<-.1,{},{timeout:90000});
 await page.keyboard.up('KeyD');await page.keyboard.up('ShiftLeft');await page.keyboard.up('Space');
 assert((await page.evaluate(()=>PankoTest.state())).lane<0);
 await page.keyboard.press('KeyX');await page.keyboard.press('KeyC');
 await page.screenshot({path:'tests/race.png'});
 await page.evaluate(()=>PankoTest.seek('tunnel'));
 await page.waitForTimeout(500);
 await page.screenshot({path:'tests/tunnel.png'});
 await page.evaluate(()=>PankoTest.seek('loop'));
 await page.waitForTimeout(500);
 await page.screenshot({path:'tests/loop.png'});
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#dialogTitle').textContent(),'Paused');
 await page.locator('#dialogButtons button').first().click();
 assert(await page.evaluate(()=>PankoTest.finish()));
 assert.equal(await page.locator('#dialogTitle').textContent(),'Race results');
 assert(await page.evaluate(()=>!!localStorage.getItem('panko-race-best-4')));
 await page.evaluate(()=>localStorage.removeItem('panko-race-best-4'));
 await page.keyboard.press('KeyG');
 await page.locator('#start').click();
 await page.locator('#lapInput').fill('2');
 await page.locator('#dialogButtons button').first().click();
 assert(await page.evaluate(()=>PankoTest.eliminate()));
 assert(await page.locator('.eliminationPhoto').isVisible());
 assert.equal(await page.locator('#dialogTitle').textContent(),'Eliminated');
 await page.screenshot({path:'tests/elimination.png'});
 await page.locator('#dialogButtons button').first().click();
 await page.keyboard.press('Escape');
 await page.locator('#dialogButtons button').last().click();
 assert.equal(await page.locator('#bikeName').textContent(),'Redsnap');
 const mechanics=await page.evaluate(()=>PankoTest.mechanics());
 console.log('mechanics',mechanics);
 assert(Object.values(mechanics).every(Boolean));
 if(process.env.FULL_RACES==='1'){
  const results=[];
  for(let i=0;i<6;i++)for(let driver of ['casual','skilled']){
   let r=await page.evaluate(([i,d])=>PankoTest.run(i,d),[i,driver]);
   results.push(r);console.log(JSON.stringify(r));
   assert.equal(r.route.length,3);assert.equal(new Set(r.route).size,3);
   if(!r.eliminated){assert.equal(r.jumps,9);assert.equal(r.loops,3);assert.equal(r.tunnels,3)}
  }
  require('fs').writeFileSync('tests/race-results.json',JSON.stringify(results,null,2));
 }
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true});
 const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(e.message));
 await mp.goto(pathToFileURL(path.resolve('index.html')).href+'#test');
 await mp.locator('#start').tap();
 await mp.locator('#dialogButtons button').first().tap();
 await mp.waitForFunction(()=>PankoTest.state().mode==='race',{},{timeout:90000});
 assert(await mp.locator('#touch').isVisible());
 const a=await mp.locator('[data-key="KeyD"]').boundingBox(),b=await mp.locator('[data-key="ShiftLeft"]').boundingBox();
 const cdp=await mobile.newCDPSession(mp);
 const point=(r,id)=>({x:r.x+r.width/2,y:r.y+r.height/2,id});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(a,1),point(b,2)]});
 await mp.waitForTimeout(300);
 assert(await mp.locator('[data-key="KeyD"]').evaluate(e=>e.classList.contains('active')));
 assert(await mp.locator('[data-key="ShiftLeft"]').evaluate(e=>e.classList.contains('active')));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await mp.screenshot({path:'tests/mobile.png'});
 console.log(JSON.stringify({errors,requests},null,2));
 await browser.close();
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
})().catch(e=>{console.error(e);process.exit(1)});
