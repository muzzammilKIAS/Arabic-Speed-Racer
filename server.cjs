'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),crypto=require('node:crypto');
const {WebSocketServer,WebSocket}=require('ws'),QRCode=require('qrcode');
function createServer({port=Number(process.env.PORT)||3000,host='0.0.0.0'}={}){
  const publicUrl=process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||process.env.VERCEL_URL||null;
  const context={console,Math,Date,localStorage:{getItem:()=>null,setItem:()=>{}}};context.window=context;vm.createContext(context);
  for(const f of ['data','questions','core'])vm.runInContext(fs.readFileSync(path.join(__dirname,'dist/js',f+'.js'),'utf8'),context);
  const A=context.ASR,rooms=new Map(),root=path.join(__dirname,'dist');
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml'};
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
      if(url.pathname==='/api/info'){res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify({classroom:true,addresses:addresses(),maxPlayers:10}));}
      if(url.pathname==='/api/qr'){
        const code=url.searchParams.get('room');if(!rooms.has(code)){res.writeHead(404);return res.end('Room not found');}
        const requested=url.searchParams.get('address'),base=publicUrl||addresses().find(a=>a===requested)||addresses()[0];
        const svg=await QRCode.toString(base+'/?join='+code,{type:'svg',margin:1,color:{dark:'#082c20',light:'#f1f5db'},errorCorrectionLevel:'M'});
        res.setHeader('Content-Type','image/svg+xml');res.setHeader('Cache-Control','no-store');return res.end(svg);
      }
      let relative=decodeURIComponent(url.pathname);if(relative==='/'||relative==='/index.html')relative='/index.html';
      const filename=path.resolve(root,'.'+relative);if(!filename.startsWith(root+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);return res.end('Not found');}
      res.setHeader('Content-Type',mime[path.extname(filename)]||'application/octet-stream');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-cache');
      if(req.method==='HEAD')return res.end();fs.createReadStream(filename).pipe(res);
    }catch(error){res.writeHead(400);res.end('Invalid request');}
  });
  function addresses(){const actual=server.address()?.port||port;const external=Object.values(os.networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')).map(x=>'http://'+x.address+':'+actual);const local=[...external,'http://localhost:'+actual];return publicUrl?[publicUrl,...local]:local;}
  const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{try{const origin=req.headers.origin;if(new URL(req.url,'http://localhost').pathname!=='/ws'||(origin&&new URL(origin).host!==req.headers.host)){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));}catch{socket.destroy();}});
  const send=(ws,msg)=>{if(ws?.readyState===WebSocket.OPEN&&ws.bufferedAmount<150000)ws.send(JSON.stringify(msg));};
  const token=()=>crypto.randomBytes(24).toString('hex');
  function error(ws,code,message){send(ws,{type:'error',code,message});}
  function roomInfo(r){return {code:r.code,phase:r.race?.phase||'lobby',track:r.config.track,weather:r.config.weather,questionSet:r.config.questionSet,hostConnected:r.host.socket?.readyState===WebSocket.OPEN,players:r.players.map(p=>({id:p.id,name:p.name,car:p.car,color:p.color||p.vehicle?.color,connected:p.socket?.readyState===WebSocket.OPEN}))};}
  function broadcastLobby(r){const msg={type:'lobby',room:roomInfo(r)};send(r.host.socket,msg);r.players.forEach(p=>send(p.socket,msg));}
  function publicPlayer(p,count){return {id:p.id,name:p.name,car:p.car,color:p.color||p.vehicle?.color,x:p.x,height:p.height,distance:p.distance,speed:p.speed,nitro:p.nitro,lap:p.lap,position:p.position,checkpoint:p.checkpoint,usingNitro:p.usingNitro,drifting:p.drifting,airborne:p.airborne,finished:p.finished,dnf:p.dnf,finishTime:p.finishTime,arabicScore:p.arabicScore,correctAnswers:p.correctAnswers,wrongAnswers:p.wrongAnswers,nextQuestion:p.nextQuestion,result:p.finished||p.dnf?{...A.Scoring.result(p,count),coins:p.dnf?0:A.Scoring.result(p,count).coins,xp:p.dnf?0:A.Scoring.result(p,count).xp}:null};}
  function snapshot(r,member){const race=r.race;if(!race)return;const p=race.players.find(p=>p.id===member.id);const question=p?.question?{id:p.question.data.id,question:p.question.data.question,options:p.question.data.options,category:p.question.data.category,remaining:p.question.remaining}:null;return {type:'snapshot',raceId:r.raceId,phase:race.phase,time:race.time,countdown:race.countdown,track:race.track.id,weather:r.config.weather,questionSet:r.config.questionSet,totalDistance:race.totalDistance,length:race.length,checkpoints:race.checkpoints,questionsAt:race.questionsAt,rampsAt:race.rampsAt,laps:race.laps,players:race.players.map(p=>publicPlayer(p,race.players.length)),ranking:race.leaderboardState.map(p=>p.id),question,feedback:member.feedback?Object.fromEntries(Object.entries(member.feedback).filter(([key])=>key!=='answer'||race.time>=member.feedback.revealAt)):null};}
  function makeController(member){return {type:'remote',sample(p,race){const fresh=Date.now()-member.lastInput<1100&&member.socket?.readyState===WebSocket.OPEN,cmd=fresh?member.input:{};let steer=(cmd.right?1:0)-(cmd.left?1:0);if(!fresh||p.question&&!steer)steer=A.Util.clamp(-p.x*3+race.curve(p.distance)*.27,-1,1);return {throttle:true,brake:!!cmd.brake,steer,nitro:!!cmd.nitro,drift:!!cmd.drift};}};}
  function startRace(r){
    const profile=new A.LocalRepository().defaults();profile.settings.autoAccelerate=true;
    r.race=new A.RaceState({count:r.players.length,...r.config},profile,{},()=>{});r.race.countdown=5.5;r.raceId=crypto.randomUUID();r.finishAnnounced=new Set();
    r.players.forEach((member,i)=>{const p=r.race.players[i];p.name=member.name;p.id=p.playerId=member.id;p.car=member.car;p.vehicle={...A.Cars.find(c=>c.id===member.car),color:member.color};p.controller=makeController(member);member.feedback=null;member.input={};member.lastInput=Date.now();});
    r.race.services=new Map(r.race.players.map(p=>[p.id,new A.QuestionService(r.race.rng,r.config.questionSet)]));r.race.updatePositions();broadcastLobby(r);
  }
  wss.on('connection',ws=>{
    ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.rate={at:Date.now(),count:0};
    ws.on('message',raw=>{try{
      const now=Date.now();if(now-ws.rate.at>1000)ws.rate={at:now,count:0};if(++ws.rate.count>60)return error(ws,'RATE_LIMIT','Terlalu banyak input.');
      let msg;try{msg=JSON.parse(raw);}catch{return error(ws,'INVALID','Mesej tidak sah.');}if(!msg||typeof msg!=='object')return;
      if(msg.type==='ping'){send(ws,{type:'pong',at:msg.at});return;}
      if(['create','join','resume'].includes(msg.type)&&ws.member)return error(ws,'ALREADY_JOINED','Tinggalkan bilik semasa dahulu.');
      if(msg.type==='create'){
        if(rooms.size>=64)return error(ws,'SERVER_FULL','Pelayan penuh. Cuba sebentar lagi.');let code;do{code=crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase();}while(rooms.has(code));
        const config={questionSet:A.QuestionSets.some(s=>s.id===msg.questionSet)?msg.questionSet:1,track:A.Tracks.some(t=>t.id===msg.track)?msg.track:'city',weather:['day','sunset','night'].includes(msg.weather)?msg.weather:'sunset'};
        const member={role:'host',token:token(),socket:ws},r={code,host:member,players:[],config,race:null,lastActive:now};rooms.set(code,r);ws.member=member;ws.room=r;
        send(ws,{type:'welcome',role:'host',code,token:member.token,addresses:addresses()});broadcastLobby(r);return;
      }
      if(msg.type==='join'){
        const r=rooms.get(String(msg.code||'').toUpperCase());if(!r)return error(ws,'ROOM_NOT_FOUND','Room tidak ditemui. Semak kod 6 aksara.');
        if(r.players.length>=10)return error(ws,'ROOM_FULL','ROOM FULL · 10 / 10 PLAYERS');if(r.race)return error(ws,'RACE_STARTED','Race sudah bermula. Tunggu race seterusnya.');
        const name=String(msg.name||'').trim().replace(/[\u0000-\u001f]/g,'').slice(0,18);if(!name)return error(ws,'NAME_REQUIRED','Masukkan nama pelumba.');
        if(r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return error(ws,'NAME_TAKEN','Nama ini sudah digunakan. Pilih nama lain.');
        const member={role:'player',color:A.RacerColors.find(color=>!r.players.some(p=>p.color===color)),id:Math.max(0,...r.players.map(p=>p.id))+1,name,car:A.Cars.some(c=>c.id===msg.car)?msg.car:'falcon',token:token(),socket:ws,input:{},lastInput:now,feedback:null};
        r.players.push(member);r.lastActive=now;ws.room=r;ws.member=member;send(ws,{type:'welcome',role:'player',code:r.code,token:member.token,id:member.id,addresses:addresses()});broadcastLobby(r);return;
      }
      if(msg.type==='resume'){
        const r=rooms.get(String(msg.code||'')),member=r&&[r.host,...r.players].find(m=>m.token===msg.token);
        if(!member)return error(ws,'SESSION_EXPIRED','Sesi tamat. Sertai bilik semula.');
        const old=member.socket;member.socket=ws;member.input={};member.lastInput=now;r.lastActive=now;ws.room=r;ws.member=member;if(old&&old!==ws)old.close(4001,'Reconnected elsewhere');
        send(ws,{type:'welcome',role:member.role,code:r.code,token:member.token,id:member.id,addresses:addresses()});broadcastLobby(r);if(r.race)send(ws,snapshot(r,member));return;
      }
      const r=ws.room,m=ws.member;if(!r||!m||m.socket!==ws)return error(ws,'NOT_JOINED','Sertai bilik dahulu.');r.lastActive=now;
      if(msg.type==='leave'){
        m.socket=null;m.input={};if(m.role==='player'&&!r.race)r.players=r.players.filter(p=>p!==m);ws.room=null;ws.member=null;send(ws,{type:'left'});broadcastLobby(r);return;
      }
      if(msg.type==='remove'){
        if(m.role!=='host')return error(ws,'HOST_ONLY','Hanya hos boleh mengurus grid.');
        if(r.race)return error(ws,'RACE_STARTED','Grid dikunci semasa race.');
        const target=r.players.find(p=>p.id===msg.id);if(!target||target.socket?.readyState===WebSocket.OPEN)return error(ws,'PLAYER_CONNECTED','Hanya slot terputus boleh dibuang.');
        r.players=r.players.filter(p=>p!==target);broadcastLobby(r);return;
      }
      if(msg.type==='start'){
        if(m.role!=='host')return error(ws,'HOST_ONLY','Hanya hos boleh memulakan race.');
        if(r.race)return error(ws,'RACE_STARTED','Race sudah bermula.');
        if(r.players.length<2||r.players.some(p=>p.socket?.readyState!==WebSocket.OPEN))return error(ws,'NOT_READY','Perlu sekurang-kurangnya 2 pelumba dan semua telefon bersambung.');
        startRace(r);return;
      }
      if(msg.type==='rematch'){
        if(m.role!=='host')return error(ws,'HOST_ONLY','Hanya hos boleh memulakan race baharu.');
        if(r.race&&r.race.phase!=='complete')return error(ws,'STILL_RACING','Tunggu semua pelumba selesai.');
        r.race=null;r.players.forEach(p=>{p.feedback=null;p.input={};});broadcastLobby(r);return;
      }
      if(msg.type==='input'&&m.role==='player'){m.input={left:msg.left===true,right:msg.right===true,nitro:msg.nitro===true,drift:msg.drift===true,brake:msg.brake===true};m.lastInput=now;return;}
      if(msg.type==='answer'&&m.role==='player'&&r.race?.phase==='racing'){
        const p=r.race.players.find(p=>p.id===m.id);if(!p?.question||p.question.data.id!==msg.questionId||!Number.isInteger(msg.index)||msg.index<0||msg.index>3)return error(ws,'ANSWER_CLOSED','Jawapan sudah dihantar atau masa tamat.');
        const q=p.question.data,remaining=p.question.remaining;const correct=r.race.answer(m.id,msg.index);
        m.feedback={id:crypto.randomUUID(),correct,revealAt:r.race.time+remaining,answer:q.options[q.correctAnswer],remaining,at:r.race.time};send(ws,snapshot(r,m));return;
      }
    }catch(error){console.error('Classroom message:',error.message);errorMessage(ws);}});
    ws.on('close',()=>{const r=ws.room,m=ws.member;if(r&&m&&m.socket===ws){m.socket=null;m.input={};r.lastActive=Date.now();broadcastLobby(r);}});
    ws.on('error',()=>{});
  });
  function errorMessage(ws){error(ws,'INVALID','Permintaan tidak dapat diproses.');}
  let previous=performance.now(),accumulator=0,networkTime=0;
  const loop=setInterval(()=>{const now=performance.now(),delta=Math.min((now-previous)/1000,.25);previous=now;accumulator+=delta;networkTime+=delta;
    while(accumulator>=1/60){for(const r of rooms.values())if(r.race&&r.race.phase!=='complete'){
      const pending=r.players.map(m=>{const p=r.race.players.find(p=>p.id===m.id);return p?.question?{m,q:p.question.data,wrong:p.wrongAnswers}:null;}).filter(Boolean);
      r.race.update(1/60);
      for(const item of pending){const p=r.race.players.find(p=>p.id===item.m.id);if(!p.question&&p.wrongAnswers>item.wrong)item.m.feedback={id:crypto.randomUUID(),correct:false,timeout:true,revealAt:r.race.time,answer:item.q.options[item.q.correctAnswer],at:r.race.time};}
    }accumulator-=1/60;}
    if(networkTime>=1/12){networkTime=0;for(const r of rooms.values())if(r.race){for(const m of [r.host,...r.players]){const msg=snapshot(r,m);if(msg.feedback&&r.race.time<msg.feedback.revealAt){msg.feedback={...msg.feedback};delete msg.feedback.answer;}send(m.socket,msg);}}}
  },1000/60);
  const maintenance=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;ws.ping();}for(const [code,r]of rooms){const connected=[r.host,...r.players].some(m=>m.socket?.readyState===WebSocket.OPEN);if(!connected&&Date.now()-r.lastActive>30*60*1000)rooms.delete(code);}},10000);
  return {server,wss,rooms,A,addresses,start:()=>new Promise(resolve=>server.listen(port,host,resolve)),close:()=>new Promise(resolve=>{clearInterval(loop);clearInterval(maintenance);for(const ws of wss.clients)ws.terminate();wss.close();server.close(resolve);})};
}
if(require.main===module){const app=createServer();app.start().then(()=>{console.log('\nARABIC SPEED RACER — CLASSROOM EDITION\n');for(const address of app.addresses())console.log('  '+address);console.log('\nOpen a URL above → Play → Host a classroom.\nPhones must use the same Wi-Fi. No database required.\n');});}
module.exports={createServer};
