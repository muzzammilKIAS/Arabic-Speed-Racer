const fs=require('fs'),vm=require('vm'),assert=require('assert');
const store={};const ctx={localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},Date,Math,console};ctx.window=ctx;vm.createContext(ctx);for(const f of ['data','questions','core']){if(f!=='data')ctx.ASR=ctx.window.ASR;vm.runInContext(fs.readFileSync(`dist/js/${f}.js`,'utf8'),ctx);}const A=ctx.ASR;
assert.equal(A.Questions.length,100);assert.equal(new Set(A.Questions.map(q=>q.id)).size,100);for(const cat of A.Categories)assert(A.Questions.some(q=>q.category===cat));for(const q of A.Questions){assert.equal(q.options.length,4);assert(q.correctAnswer>=0&&q.correctAnswer<4);assert.equal(new Set(q.options).size,4);}
const repo=new A.LocalRepository(),profile=repo.load();const game=new A.GameState(repo);assert.equal(profile.coins,600);repo.save({...profile,coins:345});assert.equal(repo.load().coins,345);
const results=[];
for(const count of [2,4,6,8,10])for(const difficulty of ['easy','normal','hard']){
 const p=repo.defaults();p.settings.difficulty=difficulty;const race=new A.RaceState({count,track:'city',category:null},p,{},()=>{},100+count);const local=race.players[0];local.controller={type:'local',sample:(p,r)=>({throttle:true,brake:false,steer:A.Util.clamp(-p.x*3+r.curve(p.distance)*.3,-1,1),nitro:p.nitro>20,drift:Math.abs(r.curve(p.distance))>.8})};
 let ticks=0;while(race.phase!=='complete'&&ticks++<23000){race.update(1/60);if(local.question)race.answer(1,local.question.data.correctAnswer);}
 assert.equal(race.players.length,count);assert.equal(new Set(race.players.map(p=>p.vehicle.color)).size,count);assert.equal(new Set(race.players.map(p=>p.name)).size,count);assert(local.finished);assert.equal(local.correctAnswers,10);assert.equal(local.wrongAnswers,0);assert.equal(local.arabicScore,1000);assert(race.result);assert(race.players.every(p=>p.finished));assert.equal(new Set(race.players.map(p=>p.position)).size,count);assert(local.jumps>0);assert(local.nitroUses>0);if(count===10)assert(race.players.slice(1).every(p=>p.nitroUses>0&&p.driftTime>0&&p.correctAnswers+p.wrongAnswers===10));
 const order=race.leaderboardState.map(p=>p.finishTime);assert(order.every((t,i)=>i===0||t>=order[i-1]));results.push({count,difficulty,position:local.position,time:+local.finishTime.toFixed(1),jumps:local.jumps});
}
const r=new A.RaceState({count:10,track:'night'},repo.defaults(),{},()=>{},99),p=r.players[0];r.phase='racing';p.question={data:A.Questions[0],remaining:10,elapsed:0};p.speed=180;p.nitro=20;r.answer(1,0);assert.equal(p.wrongAnswers,1);assert.equal(p.nitro,20);assert(p.speed<180);p.question={data:A.Questions[0],remaining:10,elapsed:0};r.answer(1,1);assert.equal(p.correctAnswers,1);assert.equal(p.nitro,48);assert.equal(p.xp,25);assert.equal(p.coins,20);
p.question={data:A.Questions[0],remaining:.01,elapsed:9.99};r.update(.02);assert.equal(p.wrongAnswers,2);assert.equal(p.question,null);
r.paused=true;const time=r.time,distance=p.distance;r.update(.05);assert.equal(r.time,time);assert.equal(p.distance,distance);
const before=game.profile.coins;game.record({coins:350,xp:200,stars:2,position:2},{level:1,track:'city'});assert.equal(game.profile.coins,before+350);assert.equal(game.profile.career[1],2);assert.equal(game.profile.races.length,1);
console.log(JSON.stringify({status:'PASS',questions:100,categories:4,completedRaces:results,scoring:'PASS',timeout:'PASS',pause:'PASS',persistence:'PASS'},null,2));
// The Arabic advantage is useful but not required for a skilled racing win.
const skilled=new A.RaceState({count:10,track:'desert'},repo.defaults(),{},()=>{},42);skilled.players[0].controller={type:'local',sample:(p,r)=>({throttle:true,brake:false,steer:A.Util.clamp(-p.x*3+r.curve(p.distance)*.3,-1,1),nitro:p.nitro>20,drift:Math.abs(r.curve(p.distance))>.7})};let steps=0;while(!skilled.result&&steps++<23000){skilled.update(1/60);const p=skilled.players[0];if(p.question)skilled.answer(1,(p.question.data.correctAnswer+1)%4);}assert(skilled.result&&skilled.result.position<=5);console.log('Racing skill with 0 correct answers:',skilled.result.position+'/10');
const collisionRace=new A.RaceState({count:2,track:'city'},repo.defaults(),{},()=>{},41);collisionRace.players.forEach(p=>{p.x=0;p.distance=500;p.speed=100;});collisionRace.collisions();assert(collisionRace.players.every(p=>p.speed<100&&p.collisions===1));
collisionRace.players.forEach(p=>{p.x=0;p.distance=500;p.speed=100;p.collisionCooldown=0;});collisionRace.players[0].finished=true;collisionRace.collisions();assert.equal(collisionRace.players[1].speed,100,'Finished cars do not obstruct racers still approaching the line');
const keys={},lc=new A.LocalController(keys,{autoAccelerate:false,questionAssist:true});const lp=collisionRace.players[0];assert.equal(lc.sample(lp,collisionRace).throttle,false);keys.KeyW=true;keys.KeyD=true;keys.Space=true;keys.ShiftLeft=true;let command=lc.sample(lp,collisionRace);assert(command.throttle&&command.steer===1&&command.nitro&&command.drift);delete keys.KeyW;keys.KeyS=true;assert(lc.sample(lp,collisionRace).brake);console.log('Collision and keyboard command routing: PASS');
for(const track of A.Tracks){const r=new A.RaceState({count:10,track:track.id},repo.defaults(),{},()=>{},321);r.players[0].controller={type:'local',sample:(p,r)=>({throttle:true,brake:false,steer:A.Util.clamp(-p.x*3+r.curve(p.distance)*.3,-1,1),nitro:p.nitro>20,drift:Math.abs(r.curve(p.distance))>.8})};let steps=0;while(r.phase!=='complete'&&steps++<23000){r.update(1/60);if(r.players[0].question)r.answer(1,r.players[0].question.data.correctAnswer);}assert(r.players.every(p=>p.finished));assert(r.players.every(p=>Number.isFinite(p.finishTime)));console.log(track.name+': 10/10 finished, valid times.');}

for(let set=1;set<=10;set++){const service=new A.QuestionService(new A.Random(1),set);for(let n=1;n<=10;n++){const q=service.next();assert.equal(q.game,set);assert.equal(q.number,n);}}
console.log('10 ordered question sets and unique racer colors: PASS');

// Check the active reviewed wording and preserve the supplied answer-key positions.
const source=fs.readFileSync('content/question-bank-reviewed.txt','utf8');
const records=[...source.matchAll(/^(\d+)\. (.+)\r?\nA\. (.+)\r?\nB\. (.+)\r?\nC\. (.+)\r?\nD\. (.+)\r?\nJAWAPAN: ([ABCD])/gm)];
assert.equal(records.length,100);records.forEach((m,i)=>{const q=A.Questions[i];assert.equal(q.question,m[2]);assert.equal(JSON.stringify(q.options),JSON.stringify(m.slice(3,7)));assert.equal(q.correctAnswer,'ABCD'.indexOf(m[7]));});
const originalKeys=[...fs.readFileSync('content/question-bank-source.txt','utf8').matchAll(/^JAWAPAN: ([ABCD])/gm)].map(m=>'ABCD'.indexOf(m[1]));assert.equal(JSON.stringify(A.Questions.map(q=>q.correctAnswer)),JSON.stringify(originalKeys));
console.log('100 questions match reviewed text; all original answer-key positions preserved: PASS');
for(const q of A.Questions){
 assert(q.question.endsWith('؟')||q.question.endsWith('.'),'Every reviewed prompt has Arabic punctuation');
 assert(!/كَمْ عَدَدُ|أَيُّ الْآتِي|مَاذَا نَسْتَقْبِلُ|بَعْدَ الْجَنَابَةِ|وَالْـمَاذَا/.test(q.question),'Rejected awkward Arabic construction returned in question '+q.id);
}
console.log('Arabic grammar regression checks: PASS');
