'use strict';
window.ASR = window.ASR || {};
ASR.Cars = [
 {id:'falcon',name:'Falcon X',color:'#63d6b2',speed:252,acceleration:88,handling:1.04,nitro:1,tag:'THE ALL-ROUNDER'},
 {id:'thunder',name:'Thunder GT',color:'#a194ff',speed:266,acceleration:75,handling:.92,nitro:1.04,tag:'PURE TOP SPEED'},
 {id:'desert',name:'Desert R',color:'#f3ce68',speed:242,acceleration:91,handling:1.2,nitro:.94,tag:'BUILT FOR CORNERS'},
 {id:'lightning',name:'Lightning Z',color:'#51dcff',speed:248,acceleration:103,handling:1.02,nitro:1.1,tag:'INSTANT ACCELERATION'},
 {id:'arabic',name:'Arabic Racer',color:'#77efbb',speed:256,acceleration:84,handling:1.08,nitro:1.18,tag:'THE NITRO SPECIALIST'}
];
ASR.Tracks = [
 {id:'city',name:'Arabic City',arabic:'المدينة العربية',tag:'GOLDEN HOUR · FLOWING CORNERS',sky:['#141e39','#a55f50'],ground:'#695547',road:'#353943',accent:'#56edbc',curve:1,seed:2,landscape:'city'},
 {id:'desert',name:'Desert Highway',arabic:'طريق الصحراء',tag:'OPEN DESERT · FAST STRAIGHTS',sky:['#302a4f','#efa879'],ground:'#bc865a',road:'#48414a',accent:'#ffd079',curve:.65,seed:4,landscape:'desert'},
 {id:'university',name:'University Road',arabic:'طريق الجامعة',tag:'CAMPUS RUN · TECHNICAL TURNS',sky:['#13324a','#80a6ac'],ground:'#345b4b',road:'#354047',accent:'#74eabd',curve:1.35,seed:7,landscape:'university'},
 {id:'night',name:'Night City',arabic:'المدينة ليلاً',tag:'AFTER DARK · NEON SPRINT',sky:['#080d21','#302c57'],ground:'#181f37',road:'#252b41',accent:'#56edbc',curve:1.15,seed:9,landscape:'night'}
];
ASR.QuestionBankVersion='islamic-foundations-100-v1';
ASR.Categories=['الإيمان','الوضوء','الغسل','الصلاة'];
ASR.QuestionSets=Array.from({length:10},(_,i)=>({id:i+1,name:'Permainan '+(i+1),count:10}));
ASR.RaceRules={lapLength:24000,laps:2,timeout:360,checkpoints:[.10,.28,.46,.64,.82]};
ASR.RacerColors=['#29d391','#fa354b','#347dff','#ffc52f','#a26bff','#ff8424','#fa5fbd','#21d6e3','#ecf2ff','#afd935'];
ASR.RacerColorNames=['EMERALD','RED','BLUE','GOLD','VIOLET','ORANGE','PINK','CYAN','WHITE','LIME'];
ASR.Levels=ASR.QuestionSets.map((set,i)=>({id:set.id,title:'اللعبة '+String(set.id),description:set.name+' · 10 soalan',track:['city','desert','university','night'][i%4],category:null,questionSet:set.id}));
ASR.BotNames=['Zayd','Maryam','Omar','Aisha','Hamza','Noor','Yusuf','Salma','Rayan'];
ASR.Util={clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,formatTime:s=>s==null?'—':`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}.${Math.floor((s%1)*10)}`,escape:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
ASR.Random=class {constructor(seed=Date.now()){this.seed=seed>>>0;} next(){this.seed=(this.seed*1664525+1013904223)>>>0;return this.seed/4294967296;} between(a,b){return a+(b-a)*this.next();}};
