const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
  const executable=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser=await chromium.launch({...(fs.existsSync(executable)?{executablePath:executable}:{}),headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:900},offline:true}),page=await context.newPage(),errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
    await page.goto(pathToFileURL(path.resolve('Arabic-Speed-Racer.html')).href);await page.waitForFunction(()=>ASR.App&&document.getElementById('loadingScreen').classList.contains('hidden'));
    assert(await page.evaluate(()=>!!ASR.App.renderer.world));assert(await page.evaluate(()=>document.fonts.check('700 24px "Amiri"')));
    for(const [track,weather] of [['desert','sunset'],['university','day'],['night','night']]){
      await page.evaluate(()=>ASR.App.show('setup'));await page.locator(`[data-track="${track}"]`).click();assert.equal(await page.locator('#weatherSelect').inputValue(),weather);await page.locator('#startRace').click();
      await page.evaluate(()=>{const r=ASR.App.state.race;r.countdown=.01;ASR.App.state.profile.settings.autoAccelerate=true;r.players.forEach((p,i)=>{p.distance=1750+i*170;p.speed=170;});});
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(()=>ASR.App.renderer.world.mode),weather);
      assert.equal(await page.evaluate(()=>ASR.App.renderer.world.dunes.visible),track==='desert');
      if(track==='university')assert.equal(await page.evaluate(()=>ASR.App.renderer.world.city.scale.y),.4);
      fs.mkdirSync('tests/artifacts',{recursive:true});await page.screenshot({path:`tests/artifacts/track-${track}.png`});
    }
    await page.evaluate(()=>{const r=ASR.App.state.race;r.players.forEach((p,i)=>{p.distance=r.totalDistance-.1;p.speed=200;p.nextQuestion=10;});});
    await page.waitForSelector('#results:not(.hidden)');await page.waitForTimeout(1100);assert.equal(await page.locator('#podium .podium-place').count(),3);assert.equal(await page.locator('#finalLeaderboard .final-row').count(),10);await page.screenshot({path:'tests/artifacts/solo-results.png',fullPage:true});
    assert.deepEqual(errors,[]);assert.deepEqual(network,[],'No external asset requests in the standalone build');
    console.log('PASS: standalone file offline, embedded fonts, WebGL, distinct desert/campus/city environments, weather, solo finish/podium/leaderboard, zero external requests.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
