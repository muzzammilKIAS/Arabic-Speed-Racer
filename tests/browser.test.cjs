const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {WebSocket}=require('ws');
const {createServer}=require('../server.cjs');
const artifacts=path.join(__dirname,'artifacts');fs.mkdirSync(artifacts,{recursive:true});
const until=async(fn,label)=>{for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,50));}throw new Error('Timed out: '+label);};
(async()=>{
  const app=createServer({port:0,host:'127.0.0.1'});await app.start();const port=app.server.address().port,url='http://127.0.0.1:'+port;
  const executable=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser=await chromium.launch({...(fs.existsSync(executable)?{executablePath:executable}:{}),headless:true,args:process.env.ASR_SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
  const errors=[],bots=[];let pages=[];
  const page=async(viewport,touch=false)=>{const context=await browser.newContext({viewport,hasTouch:touch,deviceScaleFactor:1});const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));pages.push(p);return p;};
  const shot=async(p,name)=>{await p.waitForFunction(()=>document.getElementById('loadingScreen').classList.contains('hidden'));await p.waitForTimeout(850);await p.screenshot({path:path.join(artifacts,name+'.png')});};
  try{
    const desktop=await page({width:1440,height:900});await desktop.goto(url);await desktop.waitForSelector('#loadingScreen.hidden',{state:'attached'});assert(await desktop.evaluate(()=>!!ASR.App.renderer.world));await shot(desktop,'menu-desktop');
    assert.equal(await desktop.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await desktop.locator('.main-nav [data-screen="garage"]').click();await desktop.waitForTimeout(400);const orbit=await desktop.evaluate(()=>ASR.App.renderer.world.orbit);await desktop.locator('#rotateRight').click();assert(await desktop.evaluate(()=>ASR.App.renderer.world.orbit)>orbit);
    await desktop.locator('[data-upgrade="speed"]').click();assert.equal(await desktop.evaluate(()=>ASR.App.state.profile.coins),350);assert.equal(await desktop.evaluate(()=>ASR.App.state.profile.upgrades.falcon.speed),1);await shot(desktop,'garage-desktop');
    await desktop.locator('#garage [data-screen="menu"]').click();await desktop.locator('.main-nav [data-screen="career"]').click();assert.equal(await desktop.locator('.level-card').count(),10);assert(await desktop.locator('.level-card').nth(1).isDisabled());
    await desktop.locator('#career [data-screen="menu"]').click();await desktop.locator('.main-nav [data-screen="bank"]').click();assert.equal(await desktop.locator('.question-card').count(),100);await desktop.locator('#questionSearch').fill('الوضوء');assert(await desktop.locator('.question-card').count()>0);await desktop.locator('[data-reveal]').first().click();assert.equal(await desktop.locator('.answer-reveal').count(),1);await shot(desktop,'question-bank');
    await desktop.locator('#bank [data-screen="menu"]').click();await desktop.locator('.main-nav [data-screen="leaderboard"]').click();assert(await desktop.locator('#firstHistoryRace').isVisible());await desktop.locator('#firstHistoryRace').click();await desktop.locator('#weatherSelect').selectOption('night');await desktop.locator('#questionSetSelect').selectOption('7');
    await desktop.locator('#startRace').click();await desktop.evaluate(()=>{const app=ASR.App;app.state.profile.settings.autoAccelerate=true;const r=app.state.race;r.countdown=.01;r.players[0].distance=900;r.players.slice(1).forEach((p,i)=>p.distance=950+i*70);r.players.forEach(p=>p.speed=160);});await desktop.waitForTimeout(1300);await shot(desktop,'race-desktop');

    // Steering must move to the corresponding side of the rendered road, not just the physics axis.
    const directions=await desktop.evaluate(()=>{
      const a=ASR.App,r=a.state.race,w=a.renderer.world,p=r.players[0],out=[];r.paused=true;
      for(const key of ['ArrowLeft','ArrowRight']){p.x=0;p.speed=180;p.distance=1000;
        a.input[key]=true;const cmd=p.controller.sample(p,r);delete a.input[key];
        p.x=cmd.steer*.4;w.lastScreen='';w.render(r,a.state.profile,1/60,'race',0);
        const m=w.meshes[0],center=m.position.clone();center.x=w.path(m.position.z,r.track.curve);
        out.push(m.position.clone().project(w.camera).x-center.project(w.camera).x);
      }r.paused=false;p.x=0;return out;
    });assert(directions[0]<0&&directions[1]>0,'Left/right match visible road direction');
    assert.equal(await desktop.evaluate(()=>new Set(ASR.App.state.race.players.map(p=>p.vehicle.color)).size),10);
    await desktop.evaluate(()=>{const r=ASR.App.state.race;r.players[0].distance=r.questionsAt[0]-1;r.players[0].speed=180;});await desktop.waitForSelector('#questionOverlay:not(.hidden)');await desktop.waitForTimeout(800);await shot(desktop,'question-desktop');
    assert.equal(await desktop.evaluate(()=>ASR.App.state.race.players[0].question.data.game),7);
    const correct=await desktop.evaluate(()=>ASR.App.state.race.players[0].question.data.correctAnswer);await desktop.locator(`[data-answer="${correct}"]`).click();assert.equal(await desktop.evaluate(()=>ASR.App.state.race.players[0].correctAnswers),1);
    await desktop.locator('#pauseButton').click();const paused=await desktop.evaluate(()=>ASR.App.state.race.time);await desktop.waitForTimeout(150);assert.equal(await desktop.evaluate(()=>ASR.App.state.race.time),paused);await desktop.locator('#quitRace').click();
    // Real host UI with two touch browser clients and eight WebSocket clients.
    await desktop.locator('.main-nav [data-screen="setup"]').click();await desktop.locator('#hostMode').click();await desktop.waitForSelector('#roomLobby:not(.hidden)');const code=await desktop.locator('#roomCode').textContent();const room=app.rooms.get(code);assert(room);await shot(desktop,'host-lobby');
    const phone=await page({width:844,height:390},true);await phone.goto(url+'/?join='+code);await phone.waitForSelector('#loadingScreen.hidden',{state:'attached'});await phone.locator('#joinName').fill('Ahmad');await phone.locator('#joinRoom').click();await phone.waitForSelector('#roomLobby:not(.hidden)');
    const portrait=await page({width:390,height:844},true);await portrait.goto(url+'/?join='+code);await portrait.waitForSelector('#loadingScreen.hidden',{state:'attached'});await portrait.locator('#joinName').fill('Fatimah');await portrait.locator('#joinRoom').click();await portrait.waitForSelector('#roomLobby:not(.hidden)');
    for(let i=0;i<8;i++){const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws');bots.push(ws);await new Promise(r=>ws.once('open',r));ws.send(JSON.stringify({type:'join',code,name:'Grid '+(i+3),car:app.A.Cars[i%5].id}));}
    await until(()=>room.players.length===10,'ten joined');await desktop.waitForFunction(()=>document.getElementById('roomCount').textContent==='10 / 10');await shot(desktop,'host-lobby-full');await desktop.locator('#hostStart').click();await phone.waitForSelector('#player-race:not(.hidden)');await portrait.waitForSelector('#player-race:not(.hidden)');
    room.race.countdown=.01;await until(()=>room.race.phase==='racing','racing');await phone.waitForTimeout(800);await shot(phone,'phone-landscape');await shot(portrait,'phone-portrait');await shot(desktop,'host-race');
    assert.equal(new Set(room.race.players.map(p=>p.vehicle.color)).size,10);assert.equal(await phone.evaluate(()=>new Set(ASR.App.state.race.players.map(p=>p.vehicle.color)).size),10);
    for(const direction of ['left','right']){const button=phone.locator('[data-remote="'+direction+'"]');const box=await button.boundingBox();await phone.mouse.move(box.x+box.width/2,box.y+box.height/2);await phone.mouse.down();await until(()=>room.players[0].input[direction],direction+' input');assert.equal(Math.sign(room.race.players[0].controller.sample(room.race.players[0],room.race).steer),direction==='left'?-1:1);await phone.mouse.up();await until(()=>!room.players[0].input[direction],direction+' released');}
    // Pointer press and cancellation reach the authoritative controller.
    const nitroBox=await phone.locator('[data-remote="nitro"]').boundingBox();await phone.mouse.move(nitroBox.x+nitroBox.width/2,nitroBox.y+nitroBox.height/2);await phone.mouse.down();await until(()=>room.players[0].input.nitro,'nitro input');await phone.locator('[data-remote="nitro"]').dispatchEvent('pointercancel',{pointerId:1});await until(()=>!room.players[0].input.nitro,'input released');await phone.mouse.up();
    const racer=room.race.players[0],q=app.A.Questions[0];racer.question={data:q,remaining:10,elapsed:0};await phone.waitForSelector('#phoneQuestion:not(.hidden)');await shot(phone,'phone-question');await phone.locator(`[data-phone-answer="${q.correctAnswer}"]`).click();await until(()=>racer.correctAnswers===1,'remote answer');assert.equal(racer.arabicScore,100);
    room.players[0].socket.terminate();await until(()=>room.players[0].socket?.readyState===WebSocket.OPEN,'reconnect');assert.equal(room.players.length,10);assert.equal(racer.correctAnswers,1);
    await phone.reload({waitUntil:'domcontentloaded'});await phone.waitForSelector('#player-race:not(.hidden)');assert.equal(room.players.length,10);
    await desktop.reload({waitUntil:'domcontentloaded'});await desktop.waitForSelector('#host-race:not(.hidden)');assert.equal(room.race.phase,'racing');
    racer.distance=room.race.totalDistance-.1;racer.speed=200;racer.nextQuestion=10;await phone.waitForSelector('#phoneResult:not(.hidden)');assert.equal(room.race.phase,'racing');await shot(phone,'phone-result');
    const coins=await phone.evaluate(()=>ASR.App.state.profile.coins);await phone.reload({waitUntil:'domcontentloaded'});await phone.waitForSelector('#phoneResult:not(.hidden)');assert.equal(await phone.evaluate(()=>ASR.App.state.profile.coins),coins,'No duplicate reward after reconnect');
    for(const p of room.race.players.slice(1)){p.distance=room.race.totalDistance-.1;p.speed=200;p.nextQuestion=10;}
    await desktop.waitForSelector('#hostFinal:not(.hidden)');await shot(desktop,'host-final');assert.equal(await desktop.locator('#hostFinal .final-row').count(),10);assert.equal(room.race.phase,'complete');
    await desktop.locator('#finalRematch').click();await desktop.waitForSelector('#classroom:not(.hidden)');await phone.waitForSelector('#classroom:not(.hidden)');assert.equal(room.race,null);
    // Responsive main-menu and setup with actual touch viewport.
    await portrait.locator('#leaveRoom').click();await portrait.evaluate(()=>ASR.App.show('menu'));await shot(portrait,'menu-phone');assert.equal(await portrait.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await portrait.locator('.main-nav [data-screen="setup"]').click();await shot(portrait,'setup-phone');assert.equal(await portrait.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[],'No browser exceptions');
    console.log('PASS: real Chrome 3D menu, rotation, upgrades, career, bank, solo race, Arabic answers, pause, host lobby, 10-player classroom, touch controls, reconnect/reload, independent finish, reward deduplication, podium, rematch, responsive layouts.');
  }finally{bots.forEach(ws=>ws.terminate());await browser.close();await app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
