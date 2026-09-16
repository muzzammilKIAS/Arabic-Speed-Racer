import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original geometry. The existing RaceState remains the source of all physics.
const emerald = 0x56edbc, gold = 0xd9bd7d;
const box = new T.BoxGeometry(1, 1, 1);
const material = (color, roughness = .45, metalness = .2) => new T.MeshStandardMaterial({ color, roughness, metalness });
const ink = material(0x090e14, .34, .5), chrome = material(0xbccbd0, .22, .85);
const lamp = new T.MeshBasicMaterial({ color: 0xd4fff5 });
const red = new T.MeshBasicMaterial({ color: 0xff465b });
function block(parent, mat, size, pos, rotation = 0) {
  const m = new T.Mesh(box, mat); m.scale.set(...size); m.position.set(...pos); m.rotation.y = rotation; parent.add(m); return m;
}
function mergeStatic(group) {
  group.updateMatrixWorld(true);const batches=new Map();
  group.traverse(o=>{if(!o.isMesh)return;const m=o.material,key=[m.type,m.color?.getHexString(),m.roughness,m.metalness,m.clearcoat,m.side,m.map?.uuid].join('/');if(!batches.has(key))batches.set(key,{material:m,geometries:[]});const g=o.geometry.clone().applyMatrix4(o.matrixWorld);g.deleteAttribute('uv');batches.get(key).geometries.push(g.index?g.toNonIndexed():g);});
  group.clear();for(const b of batches.values()){const merged=mergeGeometries(b.geometries);const mesh=new T.Mesh(merged,b.material);group.add(mesh);b.geometries.forEach(g=>g.dispose());}return group;
}
function bodyGeometry(sections) {
  const vertices = [], indices = [];
  sections.forEach(([z, width, low, high]) => vertices.push(-width, low, z, width, low, z, -width * .88, high, z, width * .88, high, z));
  for (let i = 0; i < sections.length - 1; i++) for (const [a, b] of [[0,1],[1,3],[3,2],[2,0]]) {
    const n = i * 4; indices.push(n+a,n+b,n+b+4,n+a,n+b+4,n+a+4);
  }
  indices.push(0,2,3,0,3,1); const n = (sections.length-1)*4; indices.push(n,n+1,n+3,n,n+3,n+2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(vertices,3)); g.setIndex(indices); g.computeVertexNormals(); return g;
}
function makeCar(color, variant = 0) {
  const group = new T.Group(), paint = new T.MeshPhysicalMaterial({color,metalness:.25,roughness:.42,envMapIntensity:.28,clearcoat:.5,clearcoatRoughness:.2,side:T.DoubleSide});
  // Five distinct silhouettes: wedge, track coupe, touring GT, rally hatch, hypercar.
  const shape=[{w:1.08,h:1.20,roof:.65,wing:1.24},{w:1.14,h:1.30,roof:.95,wing:1.48},{w:1.02,h:1.48,roof:1.30,wing:0},{w:1.00,h:1.65,roof:1.55,wing:1.55},{w:1.18,h:1.08,roof:.52,wing:1.35}][variant];
  const hull = new T.Mesh(bodyGeometry([[-2.65,.82,.29,.48],[-2.13,shape.w,.28,.70],[-1.05,shape.w,.30,.83],[.8,shape.w*.96,.30,.85],[2.05,shape.w,.30,.92],[2.5,shape.w*.92,.35,.72]]),paint);
  hull.castShadow = true; group.add(hull);
  const glass = new T.MeshPhysicalMaterial({color:0x08151b,metalness:.15,roughness:.32,clearcoat:.35,side:T.DoubleSide});
  group.add(new T.Mesh(bodyGeometry([[-1.18,.80,.76,.80],[-.40,.69,.80,shape.h],[shape.roof,.72,.80,shape.h],[1.85,.86,.80,.87]]),glass));
  block(group,paint,[1.28,.055,shape.roof+.40],[0,shape.h+.025,(shape.roof-.40)/2]);
  for (const side of [-1,1]) {
    block(group,paint,[.08,.05,1.0],[side*.70,shape.h,.10]);
    block(group,ink,[.16,.22,.72],[side*shape.w,.67,.85]);
    block(group,ink,[.13,.16,3.2],[side*1.07,.38,.1]);
    block(group,paint,[.23,.14,.4],[side*1.15,1.03,-.63]);
    block(group,lamp,[.64,.046,.04],[side*.66,.69,-2.48]);
    block(group,lamp,[.055,.12,.16],[side*.97,.67,-2.39]);
    block(group,red,[.85,.045,.04],[side*.53,.77,2.49]);
    block(group,ink,[.34,.13,.11],[side*.73,.48,-2.53]);
    block(group,ink,[.08,.2,.8],[side*.88,.81,1.76]);
    for (const z of [-1.58,1.64]) {
      const wheel = new T.Group(); wheel.position.set(side*1.055,.49,z);
      const tire = new T.Mesh(new T.CylinderGeometry(.47,.47,.29,24), material(0x07090a,.8,0)); tire.rotation.z=Math.PI/2;wheel.add(tire);
      const rim = new T.Mesh(new T.CylinderGeometry(.34,.34,.303,20),chrome);rim.rotation.z=Math.PI/2;wheel.add(rim);
      const hub = new T.Mesh(new T.CylinderGeometry(.25,.25,.312,20),ink);hub.rotation.z=Math.PI/2;wheel.add(hub);
      for(let i=0;i<5;i++){const spoke=block(wheel,chrome,[.322,.048,.59],[0,0,0]);spoke.rotation.x=i*Math.PI/5;}
      group.add(wheel);
    }
    const exhaust = new T.Mesh(new T.CylinderGeometry(.095,.12,.24,12),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*.7,.41,2.51);group.add(exhaust);
  }
  block(group,ink,[1.1,.17,.065],[0,.47,-2.58]);
  block(group,ink,[2.14,.075,.35],[0,.31,-2.48]);
  block(group,ink,[1.93,.14,.25],[0,.4,2.41]);
  block(group,chrome,[.22,.022,.25],[0,.836,-1.81]);
  if(shape.wing){for(const s of [-1,1])block(group,ink,[.08,shape.wing-.84,.13],[s*.73,(shape.wing+.84)/2,2.03]);block(group,paint,[shape.w*2.25,.075,.43],[0,shape.wing,2.04]);}
  for(const side of [-1,1]){block(group,ink,[.15,.035,1.1],[side*.30,.74,-1.66]);block(group,ink,[.06,.22,.38],[side*.35,.35,2.4]);}
  if(variant===3){block(group,lamp,[1.15,.11,.12],[0,shape.h+.08,-.32]);}
  if(variant===4){block(group,paint,[.09,.36,1.1],[0,1.03,1.15]);}
  mergeStatic(group);group.userData.paint=paint;group.userData.variant=variant; return group;
}
function replaceCar(parent,old,color,variant){
  const next=makeCar(color,variant);parent.remove(old);parent.add(next);
  old.children.filter(c=>c.isSprite).forEach(c=>next.add(c));
  old.traverse(o=>{if(o.isMesh)o.geometry.dispose();});old.userData.paint.dispose();
  return next;
}
function glowTexture() {
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),a=g.createRadialGradient(32,32,0,32,32,32);a.addColorStop(0,'#eafff6');a.addColorStop(.12,'#8effceaa');a.addColorStop(.4,'#57eeb43a');a.addColorStop(1,'#57eeb400');g.fillStyle=a;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
class World {
  constructor(canvas) {
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<800?1.25:1.6));
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
    this.scene=new T.Scene();this.scene.background=new T.Color(0x071a1c);this.scene.fog=new T.FogExp2(0x071a1c,.0055);
    this.camera=new T.PerspectiveCamera(40,1,.15,1700);this.time=0;this.orbit=.65;this.lastScreen='';this.lastColor='';this.meshes=[];
    const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(this.renderer);this.environment=pmrem.fromScene(env,.04);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.55;env.dispose();pmrem.dispose();
    this.ambient=new T.HemisphereLight(0xb2ffec,0x192827,2);this.scene.add(this.ambient);
    this.sun=new T.DirectionalLight(0xffdeae,4);this.sun.position.set(-20,45,-25);this.scene.add(this.sun);
    this.rim=new T.DirectionalLight(0x6affe1,2);this.rim.position.set(10,8,10);this.scene.add(this.rim);
    this.ground=block(this.scene,new T.MeshBasicMaterial({color:0x081916}),[6000,.12,6000],[0,-.18,1000]);
    this.stage=new T.Group();this.scene.add(this.stage);
    const disc=new T.Mesh(new T.CylinderGeometry(5.2,5.4,.08,96),new T.MeshBasicMaterial({color:0x102624}));this.stage.add(disc);
    for(const radius of [5.25,5.6,7.5]){const ring=new T.Mesh(new T.TorusGeometry(radius,.014,4,100),new T.MeshBasicMaterial({color:radius===7.5?0x255347:emerald}));ring.rotation.x=Math.PI/2;ring.position.y=.04;this.stage.add(ring);}
    this.hero=makeCar('#63d6b2');this.stage.add(this.hero);
    this.glow=glowTexture();this.heroLights=[];
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sg=shadowCanvas.getContext('2d'),gradient=sg.createRadialGradient(32,32,4,32,32,32);gradient.addColorStop(0,'#000b');gradient.addColorStop(1,'#0000');sg.fillStyle=gradient;sg.fillRect(0,0,64,64);const shadow=new T.Mesh(new T.PlaneGeometry(5.5,8),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.052;this.stage.add(shadow);
    for(const side of [-1,1]){const spill=new T.Mesh(new T.PlaneGeometry(1.6,5),new T.MeshBasicMaterial({map:this.glow,color:0x83d3aa,transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending}));spill.rotation.x=-Math.PI/2;spill.position.set(side*.68,.055,-4.5);this.stage.add(spill);}

    for(const s of [-1,1]){const light=new T.Sprite(new T.SpriteMaterial({map:this.glow,blending:T.AdditiveBlending,depthWrite:false}));light.position.set(s*.67,.7,-2.56);light.scale.set(.7,.36,1);this.hero.add(light);this.heroLights.push(light);}
    this.makeCity();this.makeRoad();this.makeProps();this.makeParticles();
    this.dunes=new T.InstancedMesh(new T.SphereGeometry(1,16,8),new T.MeshBasicMaterial({color:0x6f5740}),24);const dune=new T.Object3D();for(let i=0;i<24;i++){dune.position.set((i%2?1:-1)*(60+i%4*35),-8,-150+i*45);dune.scale.set(45+i%3*15,15+i%4*5,70);dune.updateMatrix();this.dunes.setMatrixAt(i,dune.matrix);}this.scene.add(this.dunes);
    this.bridge=new T.Group();const bridgeMat=material(0x33574a,.8,.1);block(this.bridge,bridgeMat,[37,.8,6],[0,10,0]);for(const side of [-1,1]){block(this.bridge,bridgeMat,[1.2,10,3.5],[side*13,5,0]);block(this.bridge,new T.MeshBasicMaterial({color:gold}),[37,.09,.09],[0,10.5,side*2.9]);}mergeStatic(this.bridge);this.scene.add(this.bridge);
    for(let i=0;i<10;i++){const car=makeCar(ASR.Cars[i%5].color,i%5);this.scene.add(car);this.meshes.push(car);}
    this.resize();window.addEventListener('resize',()=>this.resize());
  }
  resize(){this.renderer.setSize(innerWidth,innerHeight,false);this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();}
  path(z,curve=1){return (Math.sin(z/78)*14+Math.sin(z/152)*14)*curve;}
  tangent(z,c){return Math.atan2(this.path(z+1,c)-this.path(z-1,c),2);}
  makeCity(){
    this.city=new T.Group();this.scene.add(this.city);this.buildings=[];
    const facade=[material(0x16383a,.5,.5),material(0x193031,.35,.7),material(0x253938,.65,.4)];
    const win=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xbdae7c,transparent:true,opacity:.78}),4800),dummy=new T.Object3D();let wi=0;
    const trims=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0x53a794}),100);let ti=0;
    for(let i=0;i<64;i++){
      const side=i%2?1:-1,x=side*(27+(i*37%95)),z=70+(i*53%520),height=13+(i*31%61),width=7+(i*7%13),depth=8+(i*11%17);
      const b=block(this.city,facade[i%3],[width,height,depth],[x,height/2,z]);this.buildings.push(b);
      if(i%5===0){const spire=new T.Mesh(new T.ConeGeometry(width*.52,11,4),facade[1]);spire.position.set(x,height+5.5,z);this.city.add(spire);block(this.city,new T.MeshBasicMaterial({color:gold}),[.13,10,.13],[x,height+14,z]);}
      dummy.position.set(x-width/2+.1,height/2,z-depth/2-.02);dummy.scale.set(.07,height,.04);dummy.updateMatrix();trims.setMatrixAt(ti++,dummy.matrix);
      for(let y=3;y<height-2;y+=3.8)for(let a=1;a<width-1;a+=2.1){if(wi>=4700||((i+Math.floor(y)+Math.floor(a))%5===0))continue;dummy.position.set(x-width/2+a,y,z+depth/2+.03);dummy.scale.set(.65,1.1,.05);dummy.updateMatrix();win.setMatrixAt(wi++,dummy.matrix);dummy.position.z=z-depth/2-.03;dummy.updateMatrix();win.setMatrixAt(wi++,dummy.matrix);}
    }
    win.count=wi;trims.count=ti;this.city.add(win,trims);
    // A contemporary arch, echoing Arabic architectural proportions.
    this.arch=new T.Group();const archMat=material(0x927b53,.45,.6);
    for(const x of [-9,9])block(this.arch,archMat,[1,13,2],[x,6.5,0]);
    const crown=new T.Mesh(new T.TorusGeometry(9,.5,6,48,Math.PI),archMat);crown.position.y=13;this.arch.add(crown);
    const archLine=new T.Mesh(new T.TorusGeometry(8.5,.045,4,48,Math.PI),new T.MeshBasicMaterial({color:gold}));archLine.position.set(0,13,1.02);this.arch.add(archLine);this.arch.position.set(0,0,-55);this.scene.add(this.arch);
  }
  makeRoad(){
    this.road=new T.Group();this.scene.add(this.road);this.roadBase=null;this.roadInstances={};
    const mats={surface:new T.MeshBasicMaterial({color:0x18332e}),edge:new T.MeshBasicMaterial({color:0x6cae91}),barrier:material(0x263f35,.8,0),lane:new T.MeshBasicMaterial({color:0x8fafa0})};
    for(const [name,mat] of Object.entries(mats)){const inst=new T.InstancedMesh(box,mat,name==='surface'?90:180);inst.frustumCulled=false;this.road.add(inst);this.roadInstances[name]=inst;}
  }
  updateRoad(z,c){
    const base=Math.floor(z/16)*16;if(this.roadBase===base&&this.roadCurve===c)return;this.roadBase=base;this.roadCurve=c;
    const dummy=new T.Object3D(),local=new T.Vector3();
    for(let i=0;i<90;i++){const at=base+(i-9)*16,theta=this.tangent(at,c),x=this.path(at,c);
      const put=(name,index,dx,y,sx,sy,sz)=>{local.set(dx,y,0).applyAxisAngle(new T.Vector3(0,1,0),theta);dummy.position.set(x+local.x,y,at+local.z);dummy.rotation.y=theta;dummy.scale.set(sx,sy,sz);dummy.updateMatrix();this.roadInstances[name].setMatrixAt(index,dummy.matrix);};
      put('surface',i,0,0,15,.08,16.6);for(let side=0;side<2;side++){const sign=side?1:-1;put('edge',i*2+side,sign*7.15,.07,.09,.025,16.6);put('barrier',i*2+side,sign*7.7,.19,.28,.45,16.6);put('lane',i*2+side,sign*2.4,.08,.08,.025,5);}
    }
    Object.values(this.roadInstances).forEach(m=>m.instanceMatrix.needsUpdate=true);
  }
  signTexture(text,sub){const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.fillStyle='#092b2a';g.fillRect(0,0,512,160);g.strokeStyle='#66c7a4';g.lineWidth=5;g.strokeRect(8,8,496,144);g.fillStyle='#f2e7cb';g.textAlign='center';g.font='700 48px Amiri';g.direction='rtl';g.fillText(text,256,76);g.direction='ltr';g.font='19px sans-serif';g.fillStyle='#7ccbae';g.fillText(sub,256,120);return new T.CanvasTexture(c);}
  makeProps(){
    this.props=[];const poleMat=material(0x476760,.5,.8),lightMat=new T.MeshBasicMaterial({color:0xb3ffd8});
    for(let i=0;i<20;i++){
      const g=new T.Group();for(const s of [-1,1]){block(g,poleMat,[.12,9,.12],[s*9,4.5,0]);block(g,poleMat,[2.5,.12,.12],[s*7.8,8.95,0]);block(g,lightMat,[2.1,.08,.22],[s*7.8,8.84,0]);}
      mergeStatic(g);this.scene.add(g);this.props.push(g);
    }
    this.signs=[];[['تعلّم. تسابق. انتصر.','LEARN · RACE · WIN'],['المدينة العربية','ARABIC CITY'],['تحدي اللغة العربية','QUESTION CHECKPOINT']].forEach(([a,b])=>{const g=new T.Group();const tex=this.signTexture(a,b);const sign=new T.Mesh(new T.PlaneGeometry(8,2.5),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));sign.position.y=8.5;g.add(sign);g.userData.arabicLabel=a;g.userData.subtitle=b;for(const s of [-1,1])block(g,poleMat,[.16,8.5,.16],[s*4,4.25,0]);this.scene.add(g);this.signs.push(g);});
    // Canvas textures must be repainted after the actual font has loaded.
    this.arabicFontsReady=document.fonts.load('700 48px Amiri','المدينة العربية').then(()=>{
      for(const group of this.signs){const sign=group.children[0],old=sign.material.map;sign.material.map=this.signTexture(group.userData.arabicLabel,group.userData.subtitle);sign.material.needsUpdate=true;old.dispose();}
    });
    this.palms=[];
    for(let i=0;i<16;i++){const g=new T.Group();block(g,material(0x64573b),[.28,5,.28],[0,2.5,0]);for(let k=0;k<6;k++){const leaf=new T.Mesh(new T.ConeGeometry(.5,4,3),material(0x245e45,.8,0));leaf.position.set(Math.sin(k*Math.PI/3)*1.4,5,Math.cos(k*Math.PI/3)*1.4);leaf.rotation.set(Math.cos(k*Math.PI/3)*1.2,0,Math.sin(k*Math.PI/3)*1.2);g.add(leaf);}mergeStatic(g);this.scene.add(g);this.palms.push(g);}
    this.tunnel=new T.Group();for(let i=0;i<6;i++){const a=new T.Mesh(new T.TorusGeometry(9,.2,4,24,Math.PI),poleMat);a.position.set(0,1,-i*7);this.tunnel.add(a);const l=new T.Mesh(new T.TorusGeometry(8.75,.045,4,24,Math.PI),lightMat);l.position.set(0,1,-i*7);this.tunnel.add(l);}this.scene.add(this.tunnel);
    this.ramps=[];for(let i=0;i<4;i++){const m=block(this.scene,material(gold,.55,.5),[7,.25,7],[0,0,0]);m.rotation.x=-.15;this.ramps.push(m);}
    this.finish=new T.Group();for(const s of [-1,1])block(this.finish,poleMat,[.3,8,.3],[s*7.5,4,0]);
    for(let i=0;i<20;i++)for(let j=0;j<2;j++)block(this.finish,new T.MeshBasicMaterial({color:(i+j)%2?0x071b1b:0xf7ebd1}),[.75,.6,.18],[-7.125+i*.75,8+j*.6,0]);this.scene.add(this.finish);
    this.traffic=[];for(let i=0;i<5;i++){const car=makeCar(['#778b89','#baab82','#264b49'][i%3],2);car.scale.setScalar(.8);this.scene.add(car);this.traffic.push(car);}
  }
  makeParticles(){
    const positions=new Float32Array(180*3);for(let i=0;i<180;i++){positions[i*3]=(Math.random()-.5)*80;positions[i*3+1]=Math.random()*18;positions[i*3+2]=(Math.random()-.5)*90;}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));this.particles=new T.Points(g,new T.PointsMaterial({color:gold,size:.07,transparent:true,opacity:.6,depthWrite:false}));this.scene.add(this.particles);
    this.exhaust=[];for(let i=0;i<2;i++){const flame=new T.Mesh(new T.ConeGeometry(.13,1.5,7),new T.MeshBasicMaterial({color:0x73ffe0,transparent:true,opacity:.85}));flame.rotation.x=Math.PI/2;this.scene.add(flame);this.exhaust.push(flame);}
  }
  render(race,profile,dt,screen,shake){
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.time+=dt;const racing=!!race&&['race','results','host-race','player-race'].includes(screen),garage=screen==='garage';
    const focus=racing?(race.players.find(p=>p.id===race.viewPlayerId)||race.players[0]):null;
    const finished=focus?.finished, intro=racing&&race.phase==='countdown', z=racing?focus.distance*.08:0,c=racing?race.track.curve:1;
    const mode=racing?(race.config.weather||'sunset'):(garage?'night':'night');
    if(mode!==this.mode||this.trackId!==(racing?race.track.id:'menu')){this.mode=mode;this.trackId=racing?race.track.id:'menu';const colors={night:[0x071a1c,0x081713,.65,1.6],sunset:[0x51423c,0x191c15,1.3,2.1],day:[0x8db8b6,0x394c33,1.8,2.5]};const v=colors[mode]||colors.night;this.scene.background.set(v[0]);this.scene.fog.color.set(v[0]);this.ground.material.color.set(v[1]);this.ambient.intensity=v[2];this.sun.intensity=v[3];}
    this.stage.visible=!racing;this.road.visible=racing;const desert=racing&&race.track.landscape==='desert',campus=racing&&race.track.landscape==='university';this.city.visible=!garage&&!desert;this.city.scale.y=campus?.4:1;this.dunes.visible=desert;this.dunes.position.set(this.path(z,c),0,Math.floor(z/250)*250);this.bridge.visible=racing;const bridgeZ=Math.floor(z/700)*700+320;this.bridge.position.set(this.path(bridgeZ,c),0,bridgeZ);this.bridge.rotation.y=this.tangent(bridgeZ,c);this.props.forEach(g=>g.visible=!garage);this.palms.forEach(g=>g.visible=!garage);this.signs.forEach(g=>g.visible=!garage);this.traffic.forEach(g=>g.visible=!garage);this.ramps.forEach(a=>a.visible=racing);this.finish.visible=racing;this.exhaust.forEach(a=>a.visible=racing&&focus.usingNitro);this.meshes.forEach(a=>a.visible=false);
    const curveX=this.path(z,c);this.city.position.set(racing?curveX:0,0,racing?Math.floor(z/200)*200-80:15);this.arch.visible=!garage;
    this.arch.position.set(racing?this.path(z+220,c):0,0,racing?z+220:75);if(racing)this.arch.rotation.y=Math.PI;
    if(desert)this.ground.material.color.set(mode==='night'?0x241f18:mode==='sunset'?0x68503a:0x9f865f);else if(campus)this.ground.material.color.set(0x173e2c);this.particles.visible=profile.settings.particles;this.particles.position.set(racing?curveX:0,0,racing?z:0);this.particles.rotation.y=this.time*.013;
    this.props.forEach((g,i)=>{const at=racing?Math.floor(z/38)*38+(i-3)*38:35+i*20;g.position.set(racing?this.path(at,c):0,0,at);g.rotation.y=racing?this.tangent(at,c):0;});
    this.palms.forEach((g,i)=>{const at=racing?Math.floor(z/54)*54+(i-2)*54:48+i*21;g.position.set((racing?this.path(at,c):0)+(i%2?1:-1)*(13+i%3*3),0,at);});
    this.signs.forEach((g,i)=>{const at=racing?Math.floor(z/260)*260+140+i*130:45+i*60;g.position.set(racing?this.path(at,c):0,0,at);g.rotation.y=racing?Math.PI+this.tangent(at,c):0;});
    this.traffic.forEach((g,i)=>{const at=racing?Math.floor(z/180)*180+(i-1)*180+this.time*4%180:40+((this.time*3+i*35)%180);g.position.set((racing?this.path(at,c):0)+(i%2?18:-18),0,at);g.rotation.y=i%2?Math.PI:0;});
    this.tunnel.visible=racing;const tz=Math.floor(z/650)*650+470;this.tunnel.position.set(this.path(tz,c),0,tz);this.tunnel.rotation.y=this.tangent(tz,c);
    if(racing){
      this.updateRoad(z,c);
      race.players.forEach((p,i)=>{let m=this.meshes[i];if(!m)return;const variant=ASR.Cars.findIndex(c=>c.id===p.car);if(m.userData.variant!==variant)m=this.meshes[i]=replaceCar(this.scene,m,p.vehicle.color,variant);const at=p.distance*.08; m.visible=Math.abs(at-z)<550&&(!p.finished||p.id===focus.id)&&(intro||p.id===focus.id||p.distance-focus.distance> -15);m.scale.setScalar(.72);const theta=this.tangent(at,c);m.position.set(this.path(at,c)-p.x*5.9,.05+p.height*.16,at);m.rotation.set(0,Math.PI+theta+(p.drifting?-p.x*.22:0),p.drifting?-.025:0);if(m.userData.paint.color.getHexString()!==new T.Color(p.vehicle.color).getHexString())m.userData.paint.color.set(p.vehicle.color);});
      race.rampsAt.forEach((d,i)=>{const at=d*.08,m=this.ramps[i];m.position.set(this.path(at,c),.4,at);m.rotation.y=this.tangent(at,c);});
      this.finish.position.set(this.path(race.totalDistance*.08,c),0,race.totalDistance*.08);
      const x=curveX-focus.x*5.9,theta=this.tangent(z,c),speed=focus.speed/300;
      this.exhaust.forEach((m,i)=>{m.position.set(x+(i?-.7:.7),.46+focus.height*.16,z-3);m.scale.y=.7+Math.sin(this.time*40)*.3;});
      const targetFov=intro?48:finished?43:49+speed*6+(focus.usingNitro?8:0);this.camera.fov=T.MathUtils.lerp(this.camera.fov,targetFov,1-Math.exp(-dt*4));this.camera.updateProjectionMatrix();
      const pos=intro?new T.Vector3(curveX+12,14,z-20):finished?new T.Vector3(x+Math.sin(this.time*.4)*9,3.8,z+Math.cos(this.time*.4)*9):new T.Vector3(x-theta*5+ (focus.drifting?-focus.x*1.1:0),3.3+focus.height*.11,z-9.5-speed*1.1);
      if(this.lastScreen!==screen)this.camera.position.copy(pos);else this.camera.position.lerp(pos,1-Math.exp(-dt*7));
      if(profile.settings.particles&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const amount=focus.usingNitro?.018:shake*.003;this.camera.position.x+=Math.sin(this.time*61)*amount;this.camera.position.y+=Math.cos(this.time*47)*amount;}
      this.camera.lookAt(intro?curveX:x,intro?0:finished?.6:1+focus.height*.1,intro?z-3:finished?z:z+13);
    }else{
      const variant=ASR.Cars.findIndex(a=>a.id===profile.selectedCar),color=ASR.Cars[variant].color;if(this.hero.userData.variant!==variant)this.hero=replaceCar(this.stage,this.hero,color,variant);if(color!==this.lastColor){this.hero.userData.paint.color.set(color);this.lastColor=color;}
      this.hero.position.y=.08+Math.sin(this.time*21)*.002;this.hero.rotation.y=garage?this.orbit:Math.sin(this.time*.14)*.05;
      const portrait=innerWidth<650&&innerHeight>innerWidth;this.stage.position.set(0,0,0);
      this.camera.fov=garage?40:35;this.camera.updateProjectionMatrix();
      const a=garage?this.orbit+.5:.68;const dist=garage?13.8:15.7;
      this.camera.position.set(Math.sin(a)*dist,garage?4.4:3.4,-Math.cos(a)*dist);
      this.hero.rotation.y=0;this.camera.lookAt(garage?0:portrait?.65:2.4,garage?.55:portrait?1.6:2.2,0);
    }
    this.lastScreen=screen;this.renderer.render(this.scene,this.camera);
  }
}
ASR.PremiumRenderer=class extends ASR.Renderer {
  constructor(canvas){super(canvas);try{const layer=document.createElement('canvas');layer.id='world3d';layer.setAttribute('aria-label','Original 3D cars and Arabic city');canvas.after(layer);this.world=new World(layer);canvas.style.visibility='hidden';layer.addEventListener('webglcontextlost',e=>{e.preventDefault();this.world=null;layer.remove();canvas.style.visibility='visible';});}catch(error){document.getElementById('world3d')?.remove();console.warn('Using Canvas racing renderer:',error.message);}this.orbit=0;}
  render(r,p,dt,screen){if(document.hidden)return;const moving=['menu','garage','race','results','host-race','player-race'].includes(screen);if(!moving&&this.lastDrawScreen===screen)return;this.drawAccumulator=(this.drawAccumulator||0)+dt;const interval=screen==='player-race'||!moving||screen==='menu'||screen==='garage'?1/30:1/60;if(this.drawAccumulator<interval)return;const elapsed=this.drawAccumulator;this.drawAccumulator=0;this.lastDrawScreen=screen;if(this.world){this.shake*=.88;this.world.render(r,p,elapsed,screen,this.shake);}else {const focused=r?.remote&&r.viewPlayerId?Object.assign(Object.create(r),{players:[r.players.find(p=>p.id===r.viewPlayerId),...r.players.filter(p=>p.id!==r.viewPlayerId)]}):r;super.render(focused,p,dt,['host-race','player-race'].includes(screen)?'race':screen);}}
  rotate(amount){if(this.world)this.world.orbit+=amount;}
};
