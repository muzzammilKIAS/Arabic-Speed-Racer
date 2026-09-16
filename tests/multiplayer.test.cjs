const assert=require('node:assert/strict');
const {WebSocket}=require('ws');
const {createServer}=require('../server.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function client(url){const ws=new WebSocket(url),messages=[];ws.on('message',raw=>messages.push(JSON.parse(raw)));await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});return {ws,messages,send:data=>ws.send(JSON.stringify(data)),async take(type,predicate=()=>true){for(let tries=0;tries<250;tries++){const i=messages.findIndex(m=>m.type===type&&predicate(m));if(i>=0)return messages.splice(i,1)[0];await pause(10);}throw new Error('Timed out: '+type);}};}
(async()=>{const app=createServer({port:0,host:'127.0.0.1'});await app.start();const url='ws://127.0.0.1:'+app.server.address().port+'/ws',clients=[];try{
  const host=await client(url);clients.push(host);host.send({type:'create',questionSet:7,track:'city',weather:'night'});const welcome=await host.take('welcome');assert.equal(welcome.role,'host');assert.equal(welcome.code.length,6);
  const room=app.rooms.get(welcome.code),players=[];
  for(let i=0;i<10;i++){const c=await client(url);clients.push(c);c.send({type:'join',code:welcome.code,name:'Pelumba '+(i+1),car:app.A.Cars[i%5].id});const w=await c.take('welcome');players.push({...c,auth:w});}
  assert.equal(room.players.length,10);const full=await client(url);clients.push(full);full.send({type:'join',code:welcome.code,name:'Eleven'});assert.equal((await full.take('error')).code,'ROOM_FULL');
  players[1].send({type:'start'});assert.equal((await players[1].take('error')).code,'HOST_ONLY');
  host.send({type:'start'});const initial=await host.take('snapshot');assert.equal(initial.players.length,10);assert.equal(initial.questionSet,7);assert.equal(initial.questionsAt.length,10);assert.equal(new Set(initial.players.map(p=>p.color)).size,10);for(const p of room.race.players)assert.equal(room.race.services.get(p.id).next().game,7);assert.equal(initial.phase,'countdown');assert.equal(initial.question,null);assert(room.race.players.every(p=>p.controller.type==='remote'));
  room.race.countdown=.01;await pause(80);assert.equal(room.race.phase,'racing');
  players[2].send({type:'input',left:true,nitro:true});await pause(60);assert.equal(room.players[2].input.left,true);
  const p=room.race.players[2],q=app.A.Questions[0];p.speed=150;p.nitro=10;p.question={data:q,remaining:10,elapsed:0};
  const own=await players[2].take('snapshot',m=>m.question?.id===q.id);assert(!Object.hasOwn(own.question,'correctAnswer'));
  players[2].send({type:'answer',questionId:q.id,index:q.correctAnswer});const answer=await players[2].take('snapshot',m=>m.feedback?.correct);assert.equal(answer.players.find(a=>a.id===p.id).correctAnswers,1);assert(p.nitro>20);assert(!Object.hasOwn(answer.feedback,'answer'),'No early answer reveal in immediate snapshots');
  players[2].send({type:'answer',questionId:q.id,index:q.correctAnswer});assert.equal((await players[2].take('error')).code,'ANSWER_CLOSED');assert.equal(p.correctAnswers,1);
  // Wrong answers and timeouts reveal the solution only after the question window.
  p.question={data:q,remaining:.4,elapsed:9.6};players[2].send({type:'answer',questionId:q.id,index:(q.correctAnswer+1)%4});const wrong=await players[2].take('snapshot',m=>m.feedback&&!m.feedback.correct);assert(!Object.hasOwn(wrong.feedback,'answer'));const reveal=await players[2].take('snapshot',m=>m.feedback?.answer);assert.equal(reveal.feedback.answer,q.options[q.correctAnswer]);
  p.question={data:q,remaining:.01,elapsed:9.99};await pause(90);assert.equal(p.wrongAnswers,2);assert(room.players[2].feedback.timeout);
  // A reconnect reuses the same player, score, question clock and car.
  const savedDistance=p.distance,auth=players[2].auth;p.question={data:q,remaining:8,elapsed:2};players[2].ws.terminate();await pause(30);assert.equal(room.players[2].socket,null);
  const rejoined=await client(url);clients.push(rejoined);rejoined.send({type:'resume',code:auth.code,token:auth.token});const resumed=await rejoined.take('welcome');assert.equal(resumed.id,p.id);assert.equal(room.players.find(m=>m.id===p.id).color,p.vehicle.color);assert.equal(room.players.length,10);const resumedSnapshot=await rejoined.take('snapshot');assert.equal(resumedSnapshot.players.find(a=>a.id===p.id).correctAnswers,1);assert(p.distance>=savedDistance);assert(resumedSnapshot.question.remaining<=8);
  // Host reconnect also preserves the active race.
  host.ws.terminate();const host2=await client(url);clients.push(host2);host2.send({type:'resume',code:welcome.code,token:welcome.token});assert.equal((await host2.take('welcome')).role,'host');assert.equal((await host2.take('snapshot')).phase,'racing');
  // Crossing first must not finish the rest of the classroom.
  const first=room.race.players[0];first.distance=room.race.totalDistance-.1;first.speed=200;first.nextQuestion=10;await pause(80);assert(first.finished);assert.equal(room.race.phase,'racing');assert(room.race.players.slice(1).some(p=>!p.finished));const fixedPosition=first.position;
  for(const p of room.race.players.slice(1)){p.distance=room.race.totalDistance-.1;p.speed=200;p.nextQuestion=10;}
  await pause(100);assert.equal(room.race.phase,'complete');assert.equal(first.position,fixedPosition);assert(room.race.players.every(p=>p.finished));const completed=await host2.take('snapshot',m=>m.phase==='complete');assert(completed.players.every(p=>Number.isFinite(p.result.overall)));assert(completed.players.every(p=>p.result.overall===Math.round((p.result.raceScore*.7+p.result.accuracy*.3)*10)/10));
  host2.send({type:'rematch'});await host2.take('lobby',m=>m.room.phase==='lobby');assert.equal(room.race,null);assert.equal(room.players.length,10);
  const qr=await fetch('http://127.0.0.1:'+app.server.address().port+'/api/qr?room='+welcome.code);assert.equal(qr.status,200);assert((await qr.text()).includes('<svg'));
  // Tokens are never exposed to other clients in a lobby.
  const lobby=await host2.take('lobby');assert(!JSON.stringify(lobby).includes(auth.token));
  console.log('PASS: 10 mobile clients, room full, host-only start, per-player questions, scoring, delayed answers, timeout, player and host reconnect, independent finish, final scores, rematch, QR.');
}finally{for(const c of clients)c.ws.terminate();await app.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
