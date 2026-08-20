(() => {
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', {alpha:false});
ctx.imageSmoothingEnabled = false;

const W = 540, H = 960;

const ui = {
  menu:document.getElementById('menu'),
  select:document.getElementById('select'),
  tiltSetup:document.getElementById('tiltSetup'),
  gameScreen:document.getElementById('gameScreen'),
  gameOver:document.getElementById('gameOver'),
  cards:document.getElementById('characterCards'),
  hudName:document.getElementById('hudName'),
  hudHearts:document.getElementById('hudHearts'),
  hudHeight:document.getElementById('hudHeight'),
  hudCollect:document.getElementById('hudCollect'),
  hudControl:document.getElementById('hudControl'),
  hudBest:document.getElementById('hudBest'),
  touchHint:document.getElementById('touchHint'),
  touchHintMain:document.getElementById('touchHintMain'),
  touchHintSub:document.getElementById('touchHintSub'),
  message:document.getElementById('messageBox'),
  pause:document.getElementById('pauseOverlay'),
  gameOverTitle:document.getElementById('gameOverTitle'),
  gameOverCopy:document.getElementById('gameOverCopy')
};

const CHARACTERS = {
  kat:{
    name:'KAT',
    positive:'Quick, sharp, funny and impossible to miss.',
    item:'EARRINGS',
    bounce:12.1, boost:18.3, steer:.35,
    skin:'#f1c2a4', hair:'#28201f', shirt:'#b8669f', trousers:'#273149', accent:'#e6a4d0'
  },
  sasha:{
    name:'SASHA',
    positive:'Fast, chaotic, funny and always up for it.',
    item:'ORANGES',
    bounce:11.8, boost:18.0, steer:.38,
    skin:'#aa6b49', hair:'#4a2f23', shirt:'#e2984d', trousers:'#2c3950', accent:'#f2a143'
  },
  james:{
    name:'JAMES',
    positive:'Loyal, creative, competitive and a bit too invested.',
    item:'FOOTBALLS',
    bounce:12.2, boost:18.6, steer:.36,
    skin:'#edc1a0', hair:'#94764f', shirt:'#718fa5', trousers:'#25313d', accent:'#d8c27f'
  }
};

const S = {
  screen:'menu',
  key:null,ch:null,p:null,
  platforms:[],items:[],particles:[],bosses:[],
  cameraY:0,generatedUntil:-1300,
  score:0,collected:0,best:0,height:0,
  difficulty:0,lastTime:0,paused:false,
  shake:0,
  audio:null,messageTimer:0,
  drag:false,targetX:W/2,
  tiltEnabled:false,tiltAvailable:false,
  tiltGamma:0,tiltCenter:0,tiltSensitivity:1.0,
  controlMode:'TOUCH',
  nextBossHeight:120,
  bossSpawnCount:0
};

const keys={left:false,right:false};

function showScreen(name){
  document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));
  ui[name].classList.add('active');
  S.screen=name;
}

function setupCards(){
  ui.cards.innerHTML='';
  Object.entries(CHARACTERS).forEach(([key,ch])=>{
    const card=document.createElement('button');
    card.className='char-card';
    card.innerHTML=`
      <canvas width="120" height="120"></canvas>
      <div>
        <div class="char-name">${ch.name}</div>
        <div class="char-positive">${ch.positive}</div>
        <div class="char-item">BOOST ITEM: ${ch.item}</div>
      </div>`;
    card.onclick=()=>chooseCharacter(key);
    ui.cards.appendChild(card);
    drawPortrait(card.querySelector('canvas'),key);
  });
}

function drawPortrait(c,key){
  const cc=c.getContext('2d');cc.imageSmoothingEnabled=false;
  cc.fillStyle='#85c9ef';cc.fillRect(0,0,120,120);
  cc.fillStyle='#aadbf3';cc.fillRect(0,0,120,44);
  cc.fillStyle='#6c8e72';poly2(cc,[[0,92],[35,50],[70,92]]);
  cc.fillStyle='#7aa57d';poly2(cc,[[42,92],[86,58],[120,92]]);
  cc.fillStyle='#6f9655';cc.fillRect(0,92,120,28);
  drawCharacter(cc,key,48,50,0,true,false);
}

function chooseCharacter(key){
  S.key=key;
  S.ch=CHARACTERS[key];
  const coarse=matchMedia('(pointer: coarse)').matches;
  if(coarse) showScreen('tiltSetup');
  else { S.tiltEnabled=false; S.controlMode='KEYBOARD'; startRun(); }
}

async function requestTilt(){
  try{
    if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function'){
      const res=await DeviceOrientationEvent.requestPermission();
      if(res!=='granted') throw new Error('denied');
    }
    window.addEventListener('deviceorientation',onOrientation,true);
    S.tiltAvailable=true;
    S.tiltEnabled=true;
    S.controlMode='TILT';
    S.tiltCenter=S.tiltGamma||0;
    startRun();
  }catch(e){
    S.tiltEnabled=false;
    S.controlMode='TOUCH';
    startRun();
    popup('TILT UNAVAILABLE — USING TOUCH',100);
  }
}

function onOrientation(e){
  if(typeof e.gamma==='number'){
    S.tiltGamma=e.gamma;
    if(!S.tiltAvailable){
      S.tiltAvailable=true;
      S.tiltCenter=e.gamma;
    }
  }
}

function recalibrate(){
  S.tiltCenter=S.tiltGamma||0;
  popup('TILT RECALIBRATED',70);
}

function startRun(){
  S.score=0;S.collected=0;S.cameraY=0;S.generatedUntil=-1400;S.height=0;S.difficulty=0;
  S.platforms=[];S.items=[];S.particles=[];S.bosses=[];S.shake=0;
  S.nextBossHeight=120;S.bossSpawnCount=0;
  S.best=Number(localStorage.getItem(`farmhouseBest-${S.key}`)||0);

  S.p={
    x:W/2-22,y:700,w:S.key==='james'?34:32,h:S.key==='james'?58:52,
    vx:0,vy:-S.ch.bounce,facing:1,hearts:3,invuln:0,anim:0
  };

  S.platforms.push({x:W/2-90,y:780,w:180,h:18,type:'start',baseX:W/2-90,phase:0});
  let y=690;
  for(let i=0;i<15;i++){
    const w=110+Math.random()*80;
    const x=25+Math.random()*(W-w-50);
    S.platforms.push({x,y,w,h:16,type:'normal',baseX:x,phase:Math.random()*6});
    if(i%2===1) addItem(x,w,y);
    y-=88+Math.random()*34;
  }
  S.generatedUntil=y;
  updateHud();

  if(S.controlMode==='TILT'){
    ui.touchHintMain.textContent='TILT TO STEER';
    ui.touchHintSub.textContent='Drag anywhere as backup';
  } else if(S.controlMode==='TOUCH'){
    ui.touchHintMain.textContent='DRAG TO STEER';
    ui.touchHintSub.textContent='Your character bounces automatically';
  } else {
    ui.touchHintMain.textContent='A/D OR ←/→';
    ui.touchHintSub.textContent='Your character bounces automatically';
  }
  ui.touchHint.style.opacity='.92';

  showScreen('gameScreen');
  S.paused=false;ui.pause.classList.add('hidden');
  S.lastTime=performance.now();
  requestAnimationFrame(loop);
}

function addItem(x,w,y){
  S.items.push({
    x:x+w*(.25+Math.random()*.5),
    y:y-55-Math.random()*18,
    hit:false,phase:Math.random()*6
  });
}

function loop(t){
  if(S.screen!=='gameScreen') return;
  const dt=Math.min(1.6,(t-(S.lastTime||t))/16.6667);
  S.lastTime=t;
  if(!S.paused){ update(dt); draw(); }
  requestAnimationFrame(loop);
}

function update(dt){
  const p=S.p;
  if(p.invuln>0)p.invuln-=dt;
  if(S.shake>0)S.shake-=dt;
  if(S.messageTimer>0){
    S.messageTimer-=dt;
    if(S.messageTimer<=0) ui.message.classList.remove('show');
  }

  let steer=0;
  if(keys.left)steer-=1;
  if(keys.right)steer+=1;

  if(S.tiltEnabled && S.tiltAvailable){
    const raw=S.tiltGamma-S.tiltCenter;
    const dead=3.2;
    const adjusted=Math.abs(raw)<dead?0:raw-Math.sign(raw)*dead;
    steer=clamp(adjusted/18,-1,1)*S.tiltSensitivity;
  } else if(S.drag){
    steer=clamp((S.targetX-(p.x+p.w/2))/90,-1,1);
  }

  p.vx+=steer*S.ch.steer*dt;
  p.vx*=Math.pow(.925,dt);
  p.vx=clamp(p.vx,-6.8,6.8);
  if(Math.abs(steer)>.05)p.facing=Math.sign(steer);

  p.x+=p.vx*dt;
  if(p.x+p.w<0)p.x=W;
  if(p.x>W)p.x=-p.w;

  const oldY=p.y;
  p.vy+=.46*dt;
  p.vy=Math.min(p.vy,14);
  p.y+=p.vy*dt;
  p.anim+=Math.abs(p.vx)*.055*dt+.018*dt;

  for(const pl of S.platforms){
    if(pl.type==='moving'){
      const amp = 52 + S.difficulty*42;
      pl.x=clamp(pl.baseX+Math.sin(performance.now()*.0018+pl.phase)*amp,10,W-pl.w-10);
    }
  }

  if(p.vy>0){
    for(const pl of S.platforms){
      if(oldY+p.h<=pl.y+6 && p.y+p.h>=pl.y &&
         p.x+p.w>pl.x && p.x<pl.x+pl.w){
        p.y=pl.y-p.h;
        p.vy=-S.ch.bounce;
        bounceSound();
        dust(p.x+p.w/2,pl.y);
        break;
      }
    }
  }

  for(const it of S.items){
    if(it.hit)continue;
    const iy=it.y+Math.sin(performance.now()*.004+it.phase)*4;
    if(dist(p.x+p.w/2,p.y+p.h/2,it.x,iy)<32){
      it.hit=true;
      S.collected++;
      S.score+=400;
      p.vy=-S.ch.boost;
      burst(it.x,iy,S.ch.accent,22);
      itemSound();
      popup(S.key==='kat'?'EARRING BOOST!':S.key==='sasha'?'ORANGE BOOST!':'FOOTBALL BOOST!',70);
    }
  }

  const screenY=p.y-S.cameraY;
  if(screenY<385) S.cameraY+=(screenY-385)*.17*dt;

  S.height=Math.max(S.height,Math.floor((-p.y+700)/12));
  // Difficulty never caps completely; use a soft curve.
  S.difficulty = Math.log10(1 + S.height/180);

  generateWorld();
  maybeSpawnBosses();
  updateBosses(dt);

  // Only remove content that is far BELOW the camera. Never delete future content above.
  const cleanupY=S.cameraY+1500;
  S.platforms=S.platforms.filter(pl=>pl.y<cleanupY);
  S.items=S.items.filter(it=>!it.hit&&it.y<cleanupY);

  if(p.y-S.cameraY>1080){
    loseLife('fall');
    if(S.screen!=='gameScreen')return;
    p.y=S.cameraY+720;p.x=W/2-20;p.vx=0;p.vy=-S.ch.boost*.8;
  }

  if(S.height>S.best){
    S.best=S.height;
    localStorage.setItem(`farmhouseBest-${S.key}`,String(S.best));
  }

  updateParticles(dt);
  updateHud();
}

function generateWorld(){
  // TRUE ENDLESS GENERATION:
  // Maintain a large reserve of platforms above the PLAYER, not just above the camera.
  // World Y becomes more negative as the player climbs, so this target keeps moving forever.
  const targetY=S.p.y-3600;
  let safety=0;

  while(S.generatedUntil>targetY && safety<220){
    safety++;
    const d=S.difficulty;

    const gapBase=clamp(82+d*22,82,150);
    const gapRand=clamp(32+d*16,32,72);
    const gap=gapBase+Math.random()*gapRand;
    S.generatedUntil-=gap;

    const minW=clamp(136-d*20,66,136);
    const extraW=clamp(74-d*9,26,74);
    const w=minW+Math.random()*extraW;
    const x=18+Math.random()*(W-w-36);

    const moveChance=clamp(.07+d*.075,.07,.36);
    const moving=Math.random()<moveChance;

    S.platforms.push({
      x,y:S.generatedUntil,w,h:16,
      type:moving?'moving':'normal',
      baseX:x,phase:Math.random()*6
    });

    // Boost items remain present forever, although they slowly become less common.
    if(Math.random()<clamp(.50-d*.04,.24,.50)) addItem(x,w,S.generatedUntil);

    // Helper platforms become rare, never impossible.
    if(Math.random()<clamp(.22-d*.05,.025,.22)){
      const w2=w*.62;
      S.platforms.push({
        x:clamp(x+(Math.random()-.5)*180,12,W-w2-12),
        y:S.generatedUntil-gap*.47,w:w2,h:14,
        type:'normal',baseX:x,phase:0
      });
    }
  }

  // Extra failsafe: always keep at least 25 platforms physically above the player.
  let ahead=S.platforms.filter(pl=>pl.y<S.p.y).length;
  while(ahead<25 && safety<280){
    safety++;
    const gap=90+Math.random()*70;
    S.generatedUntil-=gap;
    const w=75+Math.random()*100;
    const x=18+Math.random()*(W-w-36);
    S.platforms.push({x,y:S.generatedUntil,w,h:16,type:'normal',baseX:x,phase:Math.random()*6});
    if(Math.random()<.32)addItem(x,w,S.generatedUntil);
    ahead++;
  }
}

function maybeSpawnBosses(){
  while(S.height>=S.nextBossHeight){
    spawnBoss();
    S.bossSpawnCount++;

    // They come more often as the run continues, but never spam every second.
    const interval = clamp(165 - S.difficulty*14, 80, 165);
    S.nextBossHeight += interval + Math.random()*55;
  }
}

function spawnBoss(){
  const margin=75;
  const fromTop=Math.random()<.72;
  const speed=clamp(5.0+S.difficulty*.85,5.0,9.2);

  S.bosses.push({
    x:margin+Math.random()*(W-margin*2),
    screenY:fromTop?-100:H+100,
    vy:fromTop?speed:-speed*.92,
    w:S.key==='kat'?82:S.key==='sasha'?70:90,
    h:S.key==='kat'?58:S.key==='sasha'?66:78,
    track:clamp(.035+S.difficulty*.009,.035,.078),
    hit:false
  });

  if(S.key==='kat') popup('IBIZA INCOMING',65);
  if(S.key==='sasha') popup('DOG INCOMING',65);
  if(S.key==='james') popup('THOUGHTS INCOMING',65);
}

function updateBosses(dt){
  const p=S.p;
  const px=p.x+p.w/2;
  const py=p.y-S.cameraY+p.h/2;

  for(const b of S.bosses){
    b.screenY+=b.vy*dt;

    // The boss travels vertically but also tries to line itself up with the player.
    const dx=px-b.x;
    b.x+=clamp(dx,-1,1)*b.track*28*dt;

    const bx=b.x-b.w/2;
    const by=b.screenY-b.h/2;

    if(!b.hit&&p.invuln<=0&&rectsOverlap(p.x,py-p.h/2,p.w,p.h,bx,by,b.w,b.h)){
      b.hit=true;
      loseLife('boss');
      if(S.screen!=='gameScreen')return;
      p.vy=-S.ch.boost*.72;
      p.vx+=(px<b.x?-4.5:4.5);
    }
  }

  // Bosses can recur forever; remove each one only once it has passed off-screen or hit.
  S.bosses=S.bosses.filter(b=>!b.hit&&b.screenY>-190&&b.screenY<H+190);
}

function loseLife(reason){
  const p=S.p;
  if(p.invuln>0 && reason==='boss')return;

  p.hearts--;
  p.invuln=110;
  S.shake=18;
  burst(p.x+p.w/2,p.y+p.h/2,'#ff747d',24);

  if(reason==='boss'){
    bossHitSound();
    popup(S.key==='kat'?'HIT BY THE IBIZA!':S.key==='sasha'?'THE DOG GOT YOU!':'THOUGHTS GOT YOU!',90);
  }else{
    failSound();
    popup('MISSED THE PLATFORM!',80);
  }

  if(p.hearts<=0){
    endRun();
  }
}

function endRun(){
  const copy=S.key==='kat'?'The Ibiza got the final hit.':
             S.key==='sasha'?'The dog got the final hit.':
             'The thoughts got the final hit.';
  ui.gameOverTitle.textContent=`${S.height}m`;
  ui.gameOverCopy.innerHTML=`${copy}<br><br>${S.collected} ${S.ch.item.toLowerCase()} collected · Best ${S.best}m`;
  showScreen('gameOver');
}

function updateHud(){
  ui.hudName.textContent=S.ch.name;
  ui.hudHearts.textContent='♥'.repeat(Math.max(0,S.p.hearts))+'♡'.repeat(Math.max(0,3-S.p.hearts));
  ui.hudHeight.textContent=`${S.height}m`;
  ui.hudCollect.textContent=`${S.collected} ${S.ch.item}`;
  ui.hudControl.textContent=S.controlMode;
  ui.hudBest.textContent=`BEST ${S.best}m`;
}

function draw(){
  const sx=S.shake>0?(Math.random()-.5)*7:0;
  const sy=S.shake>0?(Math.random()-.5)*7:0;
  ctx.save();ctx.translate(sx,sy);
  drawBackdrop();
  ctx.save();ctx.translate(0,-Math.floor(S.cameraY));
  drawPlatforms();
  drawItems();
  drawParticles();
  drawCharacter(ctx,S.key,S.p.x,S.p.y,S.p.anim,false,S.p.invuln>0);
  ctx.restore();
  drawBosses();
  drawForeground();
  ctx.restore();
}

function drawBackdrop(){
  const altitude=S.height;
  ctx.fillStyle='#6bb6e4';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#7ec4ea';ctx.fillRect(0,0,W,260);
  ctx.fillStyle='#a2d8f1';ctx.fillRect(0,0,W,120);

  if(altitude>400){
    ctx.fillStyle='rgba(49,65,118,.12)';ctx.fillRect(0,0,W,H);
  }
  if(altitude>800){
    ctx.fillStyle='rgba(28,33,70,.22)';ctx.fillRect(0,0,W,H);
  }

  drawMountainLayer(.06,760,'#6f8f7f',170,170);
  drawMountainLayer(.11,820,'#5f7f70',210,145);
  drawMountainLayer(.17,880,'#4f6e60',260,120);

  const valleyY=780-S.cameraY*.10;
  if(valleyY>-250&&valleyY<1150){
    ctx.fillStyle='#7ea65a';ctx.fillRect(0,valleyY,W,H-valleyY);
    ctx.fillStyle='#8db467';
    for(let i=0;i<8;i++){
      ctx.fillRect(i*78-((S.cameraY*.03)%78),valleyY+22+(i%2)*34,58,10);
    }
    drawDetailedFarmhouse(54,valleyY+82,1.25);
    drawDetailedBarn(355,valleyY+102,1.1);
    drawStoneWall(0,valleyY+145);
    drawTreeCluster(240,valleyY+95,1.2);
  }

  for(let i=0;i<10;i++){
    const x=(i*97 + 34)%W;
    const y=((i*163 - S.cameraY*.22)%1100+1100)%1100-90;
    drawCloud(x,y,.8+(i%3)*.28);
  }

  if(altitude<650){
    for(let i=0;i<7;i++){
      const x=(i*83 + 22)%W;
      const y=((i*141 - S.cameraY*.14)%700+700)%700+80;
      drawBird(x,y,performance.now()*.005+i);
    }
  } else {
    for(let i=0;i<48;i++){
      const x=(i*113)%W;
      const y=((i*191 + Math.floor(-S.cameraY*.15))%H+H)%H;
      ctx.fillStyle=i%5===0?'#f5db8c':'#e8eef6';
      ctx.fillRect(x,y,i%7===0?2:1,i%7===0?2:1);
    }
  }
}

function drawMountainLayer(parallax,baseY,color,spacing,peak){
  const off=(S.cameraY*parallax)%spacing;
  for(let i=-2;i<6;i++){
    const x=i*spacing-off;
    ctx.fillStyle=color;
    poly([[x,baseY],[x+spacing*.5,baseY-peak-(i%2)*35],[x+spacing,baseY]]);
    ctx.fillStyle='rgba(255,255,255,.10)';
    poly([[x+spacing*.5,baseY-peak-(i%2)*35],[x+spacing*.64,baseY-peak*.58],[x+spacing*.50,baseY-peak*.68]]);
  }
}

function drawDetailedFarmhouse(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='#eadfc6';ctx.fillRect(0,-104,104,72);
  ctx.fillStyle='#795043';poly([[-12,-104],[52,-145],[118,-104]]);
  ctx.fillStyle='#5c4037';ctx.fillRect(12,-78,20,46);
  ctx.fillStyle='#92bfd4';ctx.fillRect(58,-81,22,20);
  ctx.fillStyle='#f3d770';ctx.fillRect(63,-76,12,10);
  ctx.fillStyle='#b8b0a0';
  for(let yy=-96;yy<-38;yy+=12)for(let xx=8;xx<95;xx+=18)ctx.fillRect(xx,yy,8,3);
  ctx.fillStyle='#6f8f50';ctx.fillRect(-12,-32,128,32);
  ctx.fillStyle='#4f6d42';
  for(let i=0;i<9;i++)ctx.fillRect(-6+i*14,-28-(i%2)*4,9,9);
  ctx.restore();
}

function drawDetailedBarn(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='#9b5045';ctx.fillRect(0,-84,98,58);
  ctx.fillStyle='#6c3e37';poly([[-10,-84],[49,-123],[108,-84]]);
  ctx.fillStyle='#4b2d29';ctx.fillRect(35,-65,28,39);
  ctx.strokeStyle='#c98c80';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(35,-65);ctx.lineTo(63,-26);ctx.moveTo(63,-65);ctx.lineTo(35,-26);ctx.stroke();
  ctx.fillStyle='#cda37b';ctx.fillRect(8,-73,14,14);
  ctx.restore();
}

function drawStoneWall(x,y){
  ctx.fillStyle='#8b8c82';ctx.fillRect(x,y,W,18);
  ctx.fillStyle='#6f7068';
  for(let xx=4;xx<W;xx+=28)ctx.fillRect(xx,y+7,18,4);
}

function drawTreeCluster(x,y,s){
  drawTree(x-55,y+18,s*.9);
  drawTree(x,y,s*1.2);
  drawTree(x+52,y+14,s*.85);
}

function drawTree(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='#604733';ctx.fillRect(-6,-68,12,54);
  ctx.fillStyle='#4e7b48';ctx.fillRect(-28,-104,56,40);
  ctx.fillStyle='#5c8b53';ctx.fillRect(-42,-86,34,36);ctx.fillRect(10,-88,38,38);
  ctx.fillStyle='#709a63';ctx.fillRect(-20,-116,40,28);
  ctx.restore();
}

function drawCloud(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='rgba(244,251,255,.88)';
  ctx.fillRect(-28,0,64,16);ctx.fillRect(-14,-13,32,30);ctx.fillRect(14,-7,27,23);
  ctx.fillStyle='rgba(210,230,242,.45)';ctx.fillRect(-16,12,45,4);
  ctx.restore();
}

function drawBird(x,y,phase){
  const flap=Math.sin(phase)>0?0:4;
  ctx.fillStyle='#32434e';
  ctx.fillRect(x-8,y+flap,7,2);ctx.fillRect(x+1,y+flap,7,2);ctx.fillRect(x,y,2,2);
}

function drawPlatforms(){
  for(const pl of S.platforms){
    if(pl.y<S.cameraY-100||pl.y>S.cameraY+1100)continue;
    if(pl.type==='moving'){
      ctx.fillStyle='#536985';ctx.fillRect(pl.x,pl.y,pl.w,pl.h);
      ctx.fillStyle='#8ca6bc';ctx.fillRect(pl.x+3,pl.y+2,pl.w-6,3);
      ctx.fillStyle='#3c4c60';ctx.fillRect(pl.x+12,pl.y+pl.h,5,7);ctx.fillRect(pl.x+pl.w-17,pl.y+pl.h,5,7);
    }else{
      ctx.fillStyle='#6d8d50';ctx.fillRect(pl.x,pl.y,pl.w,pl.h);
      ctx.fillStyle='#91ae68';ctx.fillRect(pl.x,pl.y,pl.w,5);
      ctx.fillStyle='#566f42';
      for(let xx=pl.x+6;xx<pl.x+pl.w-4;xx+=18)ctx.fillRect(xx,pl.y+8,8,3);
      ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(pl.x+4,pl.y+2,pl.w-8,1);
    }
  }
}

function drawItems(){
  for(const it of S.items){
    const y=it.y+Math.sin(performance.now()*.004+it.phase)*4;
    if(S.key==='kat')drawEarring(it.x,y);
    if(S.key==='sasha')drawOrange(it.x,y);
    if(S.key==='james')drawFootball(it.x,y);
  }
}

function drawBosses(){
  for(const b of S.bosses){
    if(S.key==='kat')drawCar(b.x,b.screenY);
    else if(S.key==='sasha')drawDog(b.x,b.screenY);
    else drawThoughts(b.x,b.screenY,400);
  }
}

function drawCar(x,y){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle='#1d55a4';ctx.fillRect(-38,-22,76,24);ctx.fillRect(-19,-39,38,19);
  ctx.fillStyle='#9fd0ef';ctx.fillRect(-14,-34,13,11);ctx.fillRect(5,-34,11,11);
  ctx.fillStyle='#171d25';ctx.fillRect(-27,-2,15,13);ctx.fillRect(15,-2,15,13);
  ctx.fillStyle='#f3e5a2';ctx.fillRect(30,-16,6,5);
  ctx.restore();
}

function drawDog(x,y){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle='#805039';ctx.fillRect(-24,-24,42,22);ctx.fillRect(12,-39,23,25);
  ctx.fillRect(-16,-3,8,14);ctx.fillRect(10,-3,8,14);
  ctx.fillStyle='#523225';ctx.fillRect(17,-47,7,12);ctx.fillRect(31,-44,6,10);
  ctx.fillStyle='#fff';ctx.fillRect(26,-31,3,3);
  ctx.fillStyle='#161616';ctx.fillRect(27,-31,1,1);ctx.fillRect(34,-24,3,3);
  ctx.restore();
}

function drawThoughts(x,y,gap){
  const size=66;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle='rgba(63,63,88,.95)';
  ctx.fillRect(-size/2,-28,size,48);ctx.fillRect(-size/2+10,-42,size-20,72);
  ctx.fillStyle='#ececf5';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('THOUGHTS',0,-5);
  ctx.fillStyle='#51516a';ctx.fillRect(18,30,7,7);ctx.fillRect(27,42,5,5);
  ctx.restore();
}

function drawCharacter(c,key,x,y,anim,portrait=false,blink=false){
  const ch=CHARACTERS[key];
  c.save();c.translate(Math.round(x),Math.round(y));
  const scale=portrait?2.55:1.0;
  c.scale(scale,scale);
  if(blink&&((performance.now()/75)|0)%2===0)c.globalAlpha=.42;

  const bodyScale=2;
  c.scale(bodyScale,bodyScale);
  const step=Math.sin(anim*5)*1.5;

  c.fillStyle=ch.trousers;
  c.fillRect(3,21+step,4,8);c.fillRect(9,21-step,4,8);
  c.fillStyle='#242328';
  c.fillRect(2,28+step,6,2);c.fillRect(9,28-step,6,2);

  c.fillStyle=ch.shirt;
  c.fillRect(3,10,10,12);c.fillRect(1,12,3,8);c.fillRect(12,12,3,8);

  c.fillStyle=ch.skin;
  c.fillRect(4,2,9,9);

  c.fillStyle=ch.hair;
  if(key==='kat'){
    c.fillRect(3,0,11,4);c.fillRect(1,2,4,8);c.fillRect(12,2,4,8);
    c.fillRect(0,5,3,4);c.fillRect(14,5,3,4);c.fillRect(4,-1,4,2);c.fillRect(10,-1,4,2);
  }else if(key==='sasha'){
    c.fillRect(3,0,11,4);c.fillRect(2,2,3,13);c.fillRect(12,2,3,13);c.fillRect(5,-1,8,2);
  }else{
    c.fillRect(3,0,11,4);c.fillRect(10,2,5,4);c.fillRect(11,5,5,6);c.fillRect(4,-1,7,2);
  }

  c.fillStyle='#222';c.fillRect(6,5,1,1);c.fillRect(10,5,1,1);

  if(key==='kat'){ c.fillStyle='#f2d875';c.fillRect(2,7,1,2);c.fillRect(14,7,1,2); }
  if(key==='sasha'){ c.fillStyle='#f39a36';c.fillRect(14,13,2,2); }
  if(key==='james'){ c.fillStyle='#e9e9e9';c.fillRect(0,13,2,2); }

  c.restore();
}

function drawEarring(x,y){
  ctx.fillStyle='#f4d975';ctx.fillRect(x-2,y-10,4,4);ctx.fillRect(x-6,y-6,12,3);
  ctx.fillStyle='#f2ebf4';ctx.fillRect(x-5,y-1,10,10);
  ctx.fillStyle='#c7a9ce';ctx.fillRect(x-2,y+2,5,5);
}
function drawOrange(x,y){
  ctx.fillStyle='#ef8d2e';ctx.fillRect(x-9,y-8,18,16);ctx.fillRect(x-7,y-11,14,22);
  ctx.fillStyle='#568849';ctx.fillRect(x+1,y-15,7,4);
}
function drawFootball(x,y){
  ctx.fillStyle='#f4f4ef';ctx.fillRect(x-9,y-8,18,16);ctx.fillRect(x-7,y-11,14,22);
  ctx.fillStyle='#242424';ctx.fillRect(x-2,y-2,5,5);ctx.fillRect(x-7,y-7,3,3);ctx.fillRect(x+5,y-6,3,3);ctx.fillRect(x-6,y+5,3,3);ctx.fillRect(x+5,y+4,3,3);
}

function drawParticles(){
  for(const p of S.particles){
    ctx.globalAlpha=Math.max(0,p.life/p.max);
    ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);ctx.globalAlpha=1;
  }
}
function updateParticles(dt){
  for(const p of S.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.05*dt;p.life-=dt;}
  S.particles=S.particles.filter(p=>p.life>0);
}
function burst(x,y,color,count){
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,s=1+Math.random()*3;
    S.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:28+Math.random()*20,max:48,size:2+(Math.random()*3|0),color});
  }
}
function dust(x,y){
  for(let i=0;i<8;i++)S.particles.push({x:x+Math.random()*18-9,y:y-3,vx:Math.random()*1.6-.8,vy:-Math.random()*1.2,life:18,max:18,size:2,color:'#ded6ba'});
}

function drawForeground(){
  ctx.fillStyle='rgba(8,11,18,.08)';ctx.fillRect(0,0,8,H);ctx.fillRect(W-8,0,8,H);
}

function popup(text,duration=90){
  ui.message.textContent=text;ui.message.classList.add('show');S.messageTimer=duration;
}

function audioCtx(){
  if(!S.audio)S.audio=new (window.AudioContext||window.webkitAudioContext)();
  if(S.audio.state==='suspended')S.audio.resume();
  return S.audio;
}
function tone(freq,dur,type='square',gain=.03,slide=0){
  try{
    const a=audioCtx(),o=a.createOscillator(),g=a.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,a.currentTime);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(45,freq+slide),a.currentTime+dur);
    g.gain.setValueAtTime(gain,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+dur);
    o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+dur);
  }catch(e){}
}
function noise(dur=.06,gain=.02){
  try{
    const a=audioCtx(),len=Math.floor(a.sampleRate*dur),buffer=a.createBuffer(1,len,a.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);
    const src=a.createBufferSource(),g=a.createGain();g.gain.value=gain;src.buffer=buffer;src.connect(g);g.connect(a.destination);src.start();
  }catch(e){}
}
function bounceSound(){
  tone(150,.055,'triangle',.024,75);
  setTimeout(()=>tone(235,.04,'square',.012,35),20);
}
function itemSound(){
  tone(510,.07,'square',.033,290);
  setTimeout(()=>tone(780,.09,'triangle',.027,360),50);
  setTimeout(()=>tone(1080,.055,'sine',.016,140),110);
}
function bossHitSound(){tone(105,.13,'sawtooth',.05,-40);noise(.08,.035);}
function failSound(){tone(190,.1,'square',.03,-80);setTimeout(()=>tone(125,.17,'sawtooth',.025,-60),75);}

function pointerPos(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};
}
canvas.addEventListener('pointerdown',e=>{
  if(S.screen!=='gameScreen')return;
  e.preventDefault();
  const p=pointerPos(e);S.drag=true;S.targetX=p.x;ui.touchHint.style.opacity='0';audioCtx();
  try{canvas.setPointerCapture(e.pointerId);}catch(_){}
},{passive:false});
canvas.addEventListener('pointermove',e=>{
  if(!S.drag)return;e.preventDefault();S.targetX=pointerPos(e).x;
},{passive:false});
function endPointer(e){S.drag=false;try{canvas.releasePointerCapture(e.pointerId);}catch(_){}}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',endPointer);

window.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight','KeyA','KeyD','Escape'].includes(e.code))e.preventDefault();
  if(e.code==='ArrowLeft'||e.code==='KeyA')keys.left=true;
  if(e.code==='ArrowRight'||e.code==='KeyD')keys.right=true;
  if(e.code==='Escape'&&S.screen==='gameScreen')togglePause();
},{passive:false});
window.addEventListener('keyup',e=>{
  if(e.code==='ArrowLeft'||e.code==='KeyA')keys.left=false;
  if(e.code==='ArrowRight'||e.code==='KeyD')keys.right=false;
},{passive:false});

function togglePause(force){
  if(S.screen!=='gameScreen')return;
  S.paused=force!==undefined?force:!S.paused;
  ui.pause.classList.toggle('hidden',!S.paused);
}
window.addEventListener('blur',()=>{if(S.screen==='gameScreen')togglePause(true);});

document.getElementById('startButton').onclick=()=>showScreen('select');
document.getElementById('selectBack').onclick=()=>showScreen('menu');
document.getElementById('enableTiltButton').onclick=requestTilt;
document.getElementById('skipTiltButton').onclick=()=>{S.tiltEnabled=false;S.controlMode='TOUCH';startRun();};
document.getElementById('resumeButton').onclick=()=>togglePause(false);
document.getElementById('recalibrateButton').onclick=recalibrate;
document.getElementById('restartButton').onclick=startRun;
document.getElementById('quitButton').onclick=()=>showScreen('select');
document.getElementById('retryButton').onclick=startRun;
document.getElementById('gameOverMenuButton').onclick=()=>showScreen('select');

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function lerp(a,b,t){return a+(b-a)*t;}
function dist(ax,ay,bx,by){return Math.hypot(ax-bx,ay-by);}
function rectsOverlap(ax,ay,aw,ah,bx,by,bw,bh){return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;}
function poly(points){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fill();}
function poly2(c,points){c.beginPath();c.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);c.closePath();c.fill();}

setupCards();
showScreen('menu');
})();