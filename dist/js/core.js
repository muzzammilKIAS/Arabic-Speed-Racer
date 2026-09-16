'use strict';
/* Data adapter boundary. Replace LocalRepository with a remote repository later. */
ASR.LocalRepository=class {
 constructor(key='arabic-speed-racer.v1'){this.key=key;this.available=true;}
 defaults(){return {version:1,coins:600,xp:0,name:'Player 1',selectedCar:'falcon',upgrades:{},career:{},questionBankVersion:ASR.QuestionBankVersion,races:[],achievements:[],settings:{difficulty:'normal',sound:true,autoAccelerate:false,questionAssist:true,particles:true}};}
 load(){let d=this.defaults();try{let p=JSON.parse(localStorage.getItem(this.key)||'null');if(!p||p.version!==1)return d;if(p.questionBankVersion!==ASR.QuestionBankVersion){p.legacyCareer=p.career||{};p.career={};p.questionBankVersion=ASR.QuestionBankVersion;}return {...d,...p,coins:Math.max(0,Number(p.coins)||0),xp:Math.max(0,Number(p.xp)||0),settings:{...d.settings,...p.settings},upgrades:p.upgrades||{},career:p.career||{},races:Array.isArray(p.races)?p.races:[]};}catch(e){this.available=false;return d;}}
 save(profile){try{localStorage.setItem(this.key,JSON.stringify(profile));return true;}catch(e){this.available=false;return false;}}
};
ASR.PlayerState=class {
 constructor(id,name,car,controller,slot){Object.assign(this,{id,playerId:id,name,car:car.id,vehicle:car,controller,position:slot+1,speed:0,nitro:100,lap:1,checkpoint:0,distance:0,score:0,arabicScore:0,correctAnswers:0,wrongAnswers:0,coins:0,xp:0,finishTime:null,finished:false,dnf:false,x:((slot%3)-1)*.48,height:0,verticalSpeed:0,boostTime:0,collisionCooldown:0,drifting:false,usingNitro:false,airborne:false,question:null,nextQuestion:0,nextRamp:0,driftCharge:0,driftTime:0,nitroUses:0,jumps:0,collisions:0});}
};
/* Input controllers emit the same command shape. A future RemoteController can
   consume validated remote input without changing vehicle/race simulation. */
ASR.LocalController=class {
 constructor(input,settings){this.type='local';this.input=input;this.settings=settings;}
 sample(p,race){const k=this.input;const left=k.ArrowLeft||k.KeyA,right=k.ArrowRight||k.KeyD;let steer=Number(!!right)-Number(!!left);const assist=p.question&&this.settings.questionAssist;
 if(assist&&!left&&!right)steer=ASR.Util.clamp(-p.x*3+race.curve(p.distance)*.27,-1,1);
 return {throttle:!!(k.ArrowUp||k.KeyW||this.settings.autoAccelerate||assist),brake:!!(k.ArrowDown||k.KeyS),steer,nitro:!!k.Space,drift:!!(k.ShiftLeft||k.ShiftRight)};}
};
ASR.AIController=class {
 constructor(rng,difficulty){this.type='ai';this.rng=rng;this.difficulty=difficulty;let profiles={easy:[.72,.84,.58],normal:[.79,.94,.75],hard:[.89,1.01,.9]};let d=profiles[difficulty]||profiles.normal;this.cruise=rng.between(d[0],d[1]);this.accuracy=d[2];this.lane=rng.between(-.62,.62);this.decisionAt=0;this.nitroUntil=0;this.errorUntil=0;}
 sample(p,race){if(race.time>this.decisionAt){this.decisionAt=race.time+this.rng.between(1.3,3.5);this.lane=this.rng.between(-.64,.64);if(p.nitro>25&&this.rng.next()<.37)this.nitroUntil=race.time+this.rng.between(.8,2);if(this.rng.next()<.1)this.errorUntil=race.time+.9;}
 const c=race.curve(p.distance);let desired=p.vehicle.speed*this.cruise*(Math.abs(c)>.8?.87:1);let steer=ASR.Util.clamp((this.lane-p.x)*3+c*.27,-1,1);
 if(this.errorUntil>race.time)steer+=.6;
 return {throttle:p.speed<desired,brake:p.speed>desired+24||this.errorUntil>race.time,steer,nitro:race.time<this.nitroUntil&&Math.abs(c)<.9,drift:Math.abs(c)>.6&&p.speed>120};}
};
ASR.Scoring={
 answer(p,correct){if(correct){p.correctAnswers++;p.arabicScore+=100;p.score+=100;p.xp+=25;p.coins+=20;p.nitro=Math.min(100,p.nitro+28);p.boostTime=2.8;}else{p.wrongAnswers++;p.speed*=.87;}},
 result(p,count){const attempts=p.correctAnswers+p.wrongAnswers,accuracy=attempts?Math.round(p.correctAnswers/attempts*100):0,raceScore=p.dnf?0:Math.max(0,Math.round(100-(p.position-1)*40/Math.max(1,count-1)));return {raceScore,overall:Math.round((raceScore*.7+accuracy*.3)*10)/10,playerId:p.id,name:p.name,position:p.position,arabicScore:p.arabicScore,accuracy:attempts?Math.round(p.correctAnswers/attempts*100):0,correctAnswers:p.correctAnswers,wrongAnswers:p.wrongAnswers,finishTime:p.finishTime,coins:p.coins+Math.max(100,420-(p.position-1)*30),xp:p.xp+Math.max(50,180-(p.position-1)*12),score:p.score+Math.max(0,(count-p.position+1)*100),stars:1+(p.position<=Math.ceil(count/2)?1:0)+(attempts>0&&p.correctAnswers/attempts>=.7?1:0)};}
};
ASR.RaceState=class {
 constructor(config,profile,input,emit=()=>{},seed){this.config={...config,questionSet:ASR.QuestionSets.some(s=>s.id===config.questionSet)?config.questionSet:1};this.profile=profile;this.rng=new ASR.Random(seed);this.emit=emit;this.track=ASR.Tracks.find(t=>t.id===config.track)||ASR.Tracks[0];this.length=ASR.RaceRules.lapLength;this.laps=ASR.RaceRules.laps;this.totalDistance=this.length*this.laps;this.time=0;this.countdown=3.5;this.phase='countdown';this.paused=false;this.questionState={active:null};this.leaderboardState=[];this.checkpoints=[...ASR.RaceRules.checkpoints];this.questionsAt=[];this.rampsAt=[];this.answers=[];this.result=null;this.players=[];this.services=new Map();
 for(let l=0;l<this.laps;l++){this.checkpoints.forEach(f=>this.questionsAt.push((l+f)*this.length));this.rampsAt.push((l+.37)*this.length,(l+.91)*this.length);}
 for(let i=0;i<config.count;i++){let car={...ASR.Cars.find(c=>c.id===(i===0?profile.selectedCar:ASR.Cars[i%5].id))};if(i===0){let u=profile.upgrades[car.id]||{};car.speed+=(u.speed||0)*7;car.acceleration+=(u.acceleration||0)*6;car.handling+=(u.handling||0)*.07;car.nitro+=(u.nitro||0)*.1;}car.color=ASR.RacerColors[i];let ctl=i===0?new ASR.LocalController(input,profile.settings):new ASR.AIController(this.rng,profile.settings.difficulty);let p=new ASR.PlayerState(i+1,i===0?profile.name:ASR.BotNames[i-1],car,ctl,i);p.distance=-Math.floor(i/3)*38;this.players.push(p);this.services.set(p.id,new ASR.QuestionService(this.rng,this.config.questionSet));}this.updatePositions();}
 curve(d){return (Math.sin(d/980)*.7+Math.sin(d/1900)*.38)*this.track.curve;}
 update(dt){if(this.paused||this.phase==='complete')return;dt=Math.min(dt,.05);
 if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='racing';this.emit('go');}return;}
 this.time+=dt;
 for(const p of this.players){if(p.finished||p.dnf)continue;this.stepPlayer(p,dt);}
 this.collisions();this.updatePositions();
 if(this.players[0].finished&&!this.result){const p=this.players[0];this.result=ASR.Scoring.result(p,this.players.length);this.emit('finish',this.result);}
 if(this.players.every(p=>p.finished||p.dnf)||this.time>=ASR.RaceRules.timeout){for(const p of this.players)if(!p.finished)p.dnf=true;this.phase='complete';if(!this.result){this.emit('timeout');}else this.emit('classification');}
 }
 stepPlayer(p,dt){const c=p.controller.sample(p,this);const prev=p.distance;const wasNitro=p.usingNitro;const prevDrift=p.drifting;
 p.collisionCooldown=Math.max(0,p.collisionCooldown-dt);p.boostTime=Math.max(0,p.boostTime-dt);
 p.usingNitro=c.nitro&&p.nitro>0&&p.speed>35;
 if(p.usingNitro&&!wasNitro)p.nitroUses++;
 const boost=p.boostTime>0?20:0;const max=p.vehicle.speed+(p.usingNitro?80*p.vehicle.nitro:0)+boost;
 const drive=(c.throttle?p.vehicle.acceleration:-26)-(c.brake?175:0)+(p.usingNitro?95:0);
 p.speed=ASR.Util.clamp(p.speed+drive*dt,0,max+12);if(p.speed>max)p.speed=Math.max(max,p.speed-80*dt);
 const ratio=p.speed/p.vehicle.speed;const curve=this.curve(p.distance);
 p.drifting=c.drift&&Math.abs(c.steer)>.1&&p.speed>75&&!p.airborne;
 let lateral=c.steer*p.vehicle.handling*(p.drifting?1.26:1)*Math.min(1.4,ratio)*1.08;
 p.x+=(lateral-curve*ratio*ratio*.3)*dt*(p.airborne?.65:1);
 if(p.drifting){p.speed=Math.max(0,p.speed-13*dt);p.driftCharge+=dt;p.driftTime+=dt;p.nitro=Math.min(100,p.nitro+8*dt);}else if(prevDrift&&p.driftCharge>.7){p.nitro=Math.min(100,p.nitro+Math.min(12,p.driftCharge*4));p.driftCharge=0;if(p.id===1)this.emit('drift');}else p.driftCharge=0;
 if(Math.abs(p.x)>1){p.speed=Math.max(0,p.speed-85*dt);p.x=ASR.Util.clamp(p.x,-1.65,1.65);}if(Math.abs(p.x)>1.4){p.x*=1-dt*.8;}
 if(p.usingNitro)p.nitro=Math.max(0,p.nitro-23*dt/p.vehicle.nitro);else p.nitro=Math.min(100,p.nitro+2.4*dt);
 p.distance+=p.speed*dt;
 if(p.airborne){p.verticalSpeed-=25*dt;p.height+=p.verticalSpeed*dt;if(p.height<=0){p.height=0;p.airborne=false;p.verticalSpeed=0;p.speed*=.97;if(p.id===1)this.emit('landing');}}
 while(p.nextRamp<this.rampsAt.length&&p.distance>=this.rampsAt[p.nextRamp]){if(Math.abs(p.x)<.65&&p.speed>100&&!p.airborne){p.airborne=true;p.verticalSpeed=12+Math.min(5,p.speed/100);p.jumps++;if(p.id===1)this.emit('jump');}p.nextRamp++;}
 if(!p.question&&p.nextQuestion<this.questionsAt.length&&p.distance>=this.questionsAt[p.nextQuestion]){if(!p.question){let q=this.services.get(p.id).next(this.config.category);p.question={data:q,remaining:10,elapsed:0,answerAt:p.controller.type==='ai'?this.rng.between(1.4,5.5):null};if(p.id===1){this.questionState.active=p.question;this.emit('question',q);}}p.nextQuestion++;}
 if(p.question){p.question.remaining-=dt;p.question.elapsed+=dt;if(p.controller.type==='ai'&&p.question.elapsed>=p.question.answerAt){let correct=this.rng.next()<p.controller.accuracy;this.answer(p.id,correct?p.question.data.correctAnswer:(p.question.data.correctAnswer+1+Math.floor(this.rng.next()*3))%4);}else if(p.question.remaining<=0)this.answer(p.id,-1);}
 p.lap=Math.min(this.laps,Math.floor(Math.max(0,p.distance)/this.length)+1);p.checkpoint=this.checkpoints.filter(f=>Math.max(0,p.distance)%this.length>=f*this.length).length;
 if(p.distance>=this.totalDistance){p.finishTime=this.time-(p.distance-this.totalDistance)/Math.max(1,p.speed);p.finished=true;p.distance=this.totalDistance;p.speed=0;p.usingNitro=false;if(p.question)this.answer(p.id,-1);}
 }
 answer(id,index){const p=this.players.find(p=>p.id===id);if(!p||!p.question||this.paused)return false;if(!Number.isInteger(index)||index< -1||index>3)return false;const remaining=p.question.remaining,q=p.question.data;const correct=index===q.correctAnswer;ASR.Scoring.answer(p,correct);this.answers.push({playerId:id,questionId:q.id,index,correct,time:this.time});p.question=null;if(id===1){this.questionState.active=null;this.emit('answer',{correct,question:q,index,remaining});}return correct;}
 collisions(){for(let i=0;i<this.players.length;i++)for(let j=i+1;j<this.players.length;j++){let a=this.players[i],b=this.players[j];if(a.finished||b.finished||a.airborne||b.airborne||a.collisionCooldown||b.collisionCooldown)continue;if(Math.abs(a.distance-b.distance)<32&&Math.abs(a.x-b.x)<.2){a.speed*=.8;b.speed*=.86;let sign=a.x<=b.x?-1:1;a.x+=sign*.12;b.x-=sign*.12;a.collisionCooldown=b.collisionCooldown=1;a.collisions++;b.collisions++;if(a.id===1||b.id===1)this.emit('collision');}}}
 updatePositions(){const rank=[...this.players].sort((a,b)=>{if(a.finished&&b.finished)return a.finishTime-b.finishTime;if(a.finished!==b.finished)return a.finished?-1:1;if(a.dnf!==b.dnf)return a.dnf?1:-1;return b.lap-a.lap||b.checkpoint-a.checkpoint||b.distance-a.distance||a.id-b.id;});rank.forEach((p,i)=>p.position=i+1);this.leaderboardState=rank;}
 snapshot(){return {raceState:{phase:this.phase,time:this.time,track:this.track.id,laps:this.laps},players:this.players.map(p=>({playerId:p.id,name:p.name,car:p.car,color:p.vehicle.color,position:p.position,speed:p.speed,nitro:p.nitro,lap:p.lap,checkpoint:p.checkpoint,distance:p.distance,score:p.score,arabicScore:p.arabicScore,correctAnswers:p.correctAnswers,wrongAnswers:p.wrongAnswers,coins:p.coins,xp:p.xp,finishTime:p.finishTime,controller:p.controller.type})),questionState:this.questionState,leaderboardState:this.leaderboardState.map(p=>p.id)};}
};
ASR.GameState=class {constructor(repository){this.repository=repository;this.profile=repository.load();this.race=null;this.screen='menu';}save(){return this.repository.save(this.profile);}record(result,config){const r={...result,id:Date.now(),track:config.track,careerLevel:config.level||null};this.profile.coins+=result.coins;this.profile.xp+=result.xp;this.profile.races.unshift(r);this.profile.races=this.profile.races.slice(0,30);if(config.level)this.profile.career[config.level]=Math.max(this.profile.career[config.level]||0,result.stars);if(result.position===1&&!this.profile.achievements.includes('first-victory'))this.profile.achievements.push('first-victory');this.save();return r;}};
