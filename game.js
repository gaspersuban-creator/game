(() => {
"use strict";
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
const $ = id => document.getElementById(id);
const W = 1280, H = 720;
const SCALE = Math.min(3, Math.max(1, window.devicePixelRatio || 1), 4096 / W, 4096 / H);
canvas.width = Math.round(W * SCALE);
canvas.height = Math.round(H * SCALE);
ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
const keys = Object.create(null);
let running = false, last = 0, elapsed = 0, score = 0, lives = 3, best = 0;
let level = 1, levelBanner = 0, spawn = 0, fireCooldown = 0, beamCharge = 0, beamTime = 0, beamCooldown = 0, shake = 0, hurt = 0;
let submarine, rubbish = [], shots = [], particles = [], fish = [], bubbles = [], mermaids = [], mermaidTimer = 8, fireHeld = false;
const maxLevel = 8;
const levelNames = ["SUNLIT REEF", "KELP FOREST", "CORAL GARDEN", "THE BLUE", "MIDNIGHT ZONE", "ABYSSAL PLAIN", "DEEP TRENCH", "THE LAST FRONTIER"];
const debrisTypes = ["bottle", "can", "bag", "tire", "net"];
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const rand = (a,b)=>a+Math.random()*(b-a);
const levelForScore = () => Math.min(maxLevel, 1 + Math.floor(score / 100));
function sound(freq=220, duration=.12, type="sine") {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    sound.ac ||= new AC();
    const o=sound.ac.createOscillator(), g=sound.ac.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,sound.ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.45),sound.ac.currentTime+duration);
    g.gain.setValueAtTime(.045,sound.ac.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,sound.ac.currentTime+duration);
    o.connect(g); g.connect(sound.ac.destination); o.start(); o.stop(sound.ac.currentTime+duration);
  } catch(e) {}
}
function hud() {
  $("g-score").textContent = `Score: ${score}`;
  $("g-lives").textContent = `Lives: ${"♥".repeat(Math.max(0,lives))}${"♡".repeat(3-Math.max(0,lives))}`;
  $("g-best").textContent = `Best: ${best}`;
  const levelEl=$("g-level"); if(levelEl) levelEl.textContent=`Level: ${level}/${maxLevel}`;
}
function addBurst(x,y,count=18,color="#8cecff",power=180) {
  for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=rand(power*.25,power);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.35,.9),max:.9,size:rand(2,7),color});}
}
function reset() {
  score=0;lives=3;level=1;elapsed=0;spawn=.8;fireCooldown=0;beamCharge=0;beamTime=0;beamCooldown=0;shake=0;hurt=0;
  rubbish=[];shots=[];particles=[];fish=[];bubbles=[];mermaids=[];mermaidTimer=7;
  submarine={x:125,y:H*.48,vx:0,vy:0,tilt:0};
  for(let i=0;i<18;i++)fish.push({x:rand(0,W),y:rand(80,H-130),size:rand(.45,1.25),speed:rand(18,55),phase:rand(0,7),hue:rand(165,205)});
  for(let i=0;i<70;i++)bubbles.push({x:rand(0,W),y:rand(0,H),r:rand(1,5),speed:rand(8,35),alpha:rand(.12,.45)});
  for(let i=0;i<2;i++)mermaids.push({x:rand(420,W+300),y:rand(170,H-170),size:rand(.82,1.08),speed:rand(24,38),phase:rand(0,7),tailHue:rand(155,205),hairHue:rand(20,45)});
  levelBanner=2.5;hud();
}
function shoot() {
  if(!running||fireCooldown>0)return;
  fireCooldown=.28;shots.push({x:submarine.x+88,y:submarine.y+1,speed:690});
  addBurst(submarine.x+85,submarine.y,5,"#b8f5ff",70);sound(390,.1,"triangle");
}
function damage() {
  lives--;hurt=.9;shake=.45;addBurst(submarine.x,submarine.y,30,"#ff986e",220);sound(95,.35,"sawtooth");hud();
  if(lives<=0)endGame();
}
function destroy(item) {
  if(item.dead)return;
  item.dead=true;score+=10;addBurst(item.x,item.y,22,"#ffd18a",210);sound(180,.13,"sine");
  const next=levelForScore();
  if(next>level){level=next;levelBanner=3;addBurst(W*.65,H*.45,65,"#8fffe0",270);sound(520,.5,"sine");hud();}
}
function spawnTrash() {
  const levelSpeed=1+(level-1)*.19;
  const type=debrisTypes[Math.floor(Math.random()*Math.min(debrisTypes.length,2+Math.floor(level/2)))];
  const sizes={bottle:[24,62],can:[34,42],bag:[62,48],tire:[54,54],net:[76,58]};
  const [w,h]=sizes[type];
  rubbish.push({type,x:W+70,y:rand(95,H-105),w,h,rot:rand(-.5,.5),spin:rand(-.8,.8),speed:rand(85,125)*levelSpeed,phase:rand(0,7),dead:false});
  if(level>=4&&Math.random()<.22)rubbish.push({type:"net",x:W+125,y:rand(110,H-140),w:88,h:65,rot:rand(-.3,.3),spin:.2,speed:rand(65,90)*levelSpeed,phase:rand(0,7),dead:false});
}
function endGame() {
  running=false;best=Math.max(best,score);hud();
  $("g-msg").textContent=`Mission complete! You cleared ${score/10} pieces of rubbish and reached level ${level}.`;
  const b=$("g-start");b.hidden=false;b.textContent="Dive again ↻";
}
function start() {
  reset();running=true;$("g-start").hidden=true;$("g-msg").textContent="";last=performance.now();requestAnimationFrame(loop);
}
$("g-start").addEventListener("click",start);
addEventListener("keydown",e=>{
  const k=e.key.toLowerCase();
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k)&&running)e.preventDefault();
  keys[k]=true;
  if(k===" "){fireHeld=true;if(!e.repeat)shoot();}
});
addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false;if(e.key===" ")fireHeld=false;});
addEventListener("blur",()=>{Object.keys(keys).forEach(k=>keys[k]=false);fireHeld=false;});
document.querySelectorAll("[data-hold]").forEach(btn=>{
  const k=btn.dataset.hold;
  btn.addEventListener("pointerdown",e=>{e.preventDefault();keys[k]=true;});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>btn.addEventListener(ev,()=>keys[k]=false));
});
const fireBtn=$("g-fire");
fireBtn.addEventListener("pointerdown",e=>{e.preventDefault();fireHeld=true;shoot();});
["pointerup","pointerleave","pointercancel"].forEach(ev=>fireBtn.addEventListener(ev,()=>fireHeld=false));

function update(dt) {
  elapsed+=dt;const s=submarine;
  const ax=(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0);
  const ay=(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0);
  s.vx=(s.vx+ax*850*dt)*Math.exp(-3.8*dt);s.vy=(s.vy+ay*850*dt)*Math.exp(-3.8*dt);
  s.x=clamp(s.x+s.vx*dt,55,W*.55);s.y=clamp(s.y+s.vy*dt,100,H-115);
  s.tilt+=(clamp(s.vy/950,-.28,.28)-s.tilt)*Math.min(1,dt*5);
  fireCooldown=Math.max(0,fireCooldown-dt);beamCooldown=Math.max(0,beamCooldown-dt);hurt=Math.max(0,hurt-dt);shake=Math.max(0,shake-dt);levelBanner=Math.max(0,levelBanner-dt);
  if(beamTime>0)beamTime=Math.max(0,beamTime-dt);
  else if(fireHeld&&beamCooldown<=0){beamCharge+=dt;if(beamCharge>=2){beamCharge=0;beamTime=4.5;beamCooldown=10;addBurst(s.x+95,s.y,35,"#8ffaff",260);sound(100,.65,"sawtooth");}}
  else beamCharge=Math.max(0,beamCharge-dt*1.6);
  spawn-=dt;
  if(spawn<=0){spawnTrash();spawn=Math.max(.38,1.35-(level-1)*.11);}
  for(const p of shots)p.x+=p.speed*dt;
  // Mermaids are protected friendly characters: torpedoes dissolve harmlessly before touching them.
  for(const p of shots){for(const m of mermaids){const dx=p.x-m.x,dy=p.y-(m.y-2);if(dx*dx+dy*dy<Math.pow(43*m.size,2)){p.dead=true;addBurst(p.x,p.y,5,"#b9fff4",45);break;}}}
  shots=shots.filter(p=>!p.dead&&p.x<W+50);
  for(const r of rubbish){r.x-=r.speed*dt;r.y+=Math.sin(elapsed*1.8+r.phase)*24*dt;r.rot+=r.spin*dt;}
  for(const r of rubbish)if(!r.dead){
    for(const p of shots)if(!p.dead&&Math.abs(p.x-r.x)<r.w*.55+8&&Math.abs(p.y-r.y)<r.h*.5+7){p.dead=true;destroy(r);break;}
    if(beamTime>0&&r.x>s.x+50&&Math.abs(r.y-s.y)<95)destroy(r);
    if(Math.abs(r.x-s.x)<(r.w+100)*.36&&Math.abs(r.y-s.y)<(r.h+50)*.36){r.dead=true;damage();}
    else if(r.x<-100){r.dead=true;damage();}
  }
  rubbish=rubbish.filter(r=>!r.dead);shots=shots.filter(p=>!p.dead);
  for(const f of fish){f.x-=f.speed*dt;if(f.x<-70){f.x=W+70;f.y=rand(100,H-140);}}
  mermaidTimer-=dt;
  if(mermaidTimer<=0){mermaids.push({x:W+90,y:rand(175,H-170),size:rand(.82,1.08),speed:rand(24,38),phase:rand(0,7),tailHue:rand(155,205),hairHue:rand(20,45)});mermaidTimer=rand(13,19);}
  for(const m of mermaids){m.x-=m.speed*dt;m.y+=Math.sin(elapsed*1.6+m.phase)*13*dt;
    // Friendly characters gently guide the submarine away instead of taking damage.
    const dx=s.x-m.x,dy=s.y-(m.y-2),dist=Math.hypot(dx,dy);
    if(dist<83*m.size&&dist>0){s.x=clamp(s.x+(dx/dist)*110*dt,55,W*.55);s.y=clamp(s.y+(dy/dist)*110*dt,100,H-115);}
  }
  mermaids=mermaids.filter(m=>m.x>-110);
  for(const b of bubbles){b.y-=b.speed*dt;if(b.y<-10){b.y=H+10;b.x=rand(0,W);}}
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-1.5*dt);p.vy=p.vy* Math.exp(-1.5*dt)+25*dt;p.life-=dt;}
  particles=particles.filter(p=>p.life>0);hud();
}
function pathRound(x,y,w,h,r){
  // Rounded-rectangle fallback for browsers without CanvasRenderingContext2D.roundRect.
  r=Math.max(0,Math.min(r,w/2,h/2));
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
function drawBackground() {
  const palettes=[
    ["#43b9d1","#08749b","#05283d"],["#2e9f9e","#07566c","#031d35"],["#319baf","#07516e","#03172e"],
    ["#146c91","#063b62","#020f29"],["#164d78","#09294c","#020b20"],["#153e66","#071d3b","#010817"],["#172f59","#09152f","#010611"],["#1b2850","#070f27","#01040e"]
  ][level-1];
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,palettes[0]);g.addColorStop(.45,palettes[1]);g.addColorStop(1,palettes[2]);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // Light shafts and drifting caustics
  ctx.save();for(let i=0;i<7;i++){const x=((i*230+elapsed*13)%(W+300))-100;const grad=ctx.createLinearGradient(x,0,x-100,H*.8);grad.addColorStop(0,"rgba(205,250,255,.13)");grad.addColorStop(1,"rgba(100,220,255,0)");ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(x-25,0);ctx.lineTo(x+35,0);ctx.lineTo(x-170,H*.82);ctx.lineTo(x-260,H*.82);ctx.fill();}
  ctx.globalAlpha=.13;for(let i=0;i<12;i++){const x=(i*127+elapsed*28)%W,y=110+Math.sin(elapsed*.8+i)*90;ctx.strokeStyle="#b6f5ff";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,40+Math.sin(elapsed+i)*15,7,0,0,Math.PI*2);ctx.stroke();}ctx.restore();
  for(const b of bubbles){ctx.strokeStyle=`rgba(210,249,255,${b.alpha})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.stroke();ctx.fillStyle="rgba(255,255,255,.12)";ctx.fill();}
  // distant reef silhouette
  ctx.fillStyle=level<4?"rgba(3,39,49,.55)":"rgba(1,8,22,.68)";ctx.beginPath();ctx.moveTo(0,H);
  for(let x=0;x<=W;x+=25)ctx.lineTo(x,H-55-Math.sin(x*.012+elapsed*.25)*17-Math.sin(x*.037)*10);
  ctx.lineTo(W,H);ctx.fill();
  for(let i=0;i<24;i++){const x=((i*63-elapsed*23)%(W+100)+W+100)%(W+100)-30;const h=25+(i%5)*14;ctx.strokeStyle=level<4?"rgba(52,180,132,.48)":"rgba(61,113,139,.36)";ctx.lineWidth=5;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(x,H-35);ctx.bezierCurveTo(x-15,H-h*.5,x+15,H-h*.8,x+Math.sin(elapsed+i)*12,H-h);ctx.stroke();}
  // sand floor
  const sand=ctx.createLinearGradient(0,H-48,0,H);sand.addColorStop(0,"#a18c60");sand.addColorStop(1,"#3d473e");ctx.fillStyle=sand;ctx.beginPath();ctx.moveTo(0,H-35);for(let x=0;x<=W;x+=20)ctx.lineTo(x,H-35+Math.sin(x*.018+elapsed*.2)*7);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
}
function drawFish(f) {
  ctx.save();ctx.translate(f.x,f.y);ctx.scale(-f.size,f.size);
  ctx.shadowColor="#8df3ef";ctx.shadowBlur=12;ctx.fillStyle=`hsla(${f.hue},65%,65%,.78)`;
  ctx.beginPath();ctx.ellipse(0,0,23,11,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.moveTo(-17,0);ctx.lineTo(-34,-13+Math.sin(elapsed*7+f.phase)*4);ctx.lineTo(-34,13);ctx.closePath();ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.7)";ctx.beginPath();ctx.arc(13,-3,2.4,0,7);ctx.fill();ctx.restore();
}
function drawMermaid(m) {
  ctx.save();ctx.translate(m.x,m.y+Math.sin(elapsed*2+m.phase)*3);ctx.scale(m.size,m.size);
  // Soft magical halo makes this friendly character easy to recognize and avoid.
  const halo=ctx.createRadialGradient(0,0,8,0,0,66);halo.addColorStop(0,"rgba(116,255,235,.16)");halo.addColorStop(1,"rgba(116,255,235,0)");
  ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,66,0,Math.PI*2);ctx.fill();
  // Flowing fish tail, with individually drawn scales and a split fin.
  const tail=ctx.createLinearGradient(-40,10,40,52);tail.addColorStop(0,`hsl(${m.tailHue},72%,72%)`);tail.addColorStop(.5,`hsl(${m.tailHue+18},76%,48%)`);tail.addColorStop(1,`hsl(${m.tailHue+34},70%,30%)`);
  ctx.fillStyle=tail;ctx.strokeStyle="rgba(213,255,250,.75)";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-8,8);ctx.quadraticCurveTo(-22,25,-35,39);ctx.quadraticCurveTo(-10,34,2,49);ctx.quadraticCurveTo(13,34,37,39);ctx.quadraticCurveTo(22,20,9,8);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-7,4);ctx.quadraticCurveTo(-18,20,-14,34);ctx.quadraticCurveTo(0,28,12,35);ctx.quadraticCurveTo(18,18,8,4);ctx.closePath();ctx.fill();
  ctx.save();ctx.beginPath();ctx.moveTo(-12,10);ctx.quadraticCurveTo(-8,30,0,38);ctx.quadraticCurveTo(10,25,12,10);ctx.clip();
  ctx.strokeStyle="rgba(230,255,250,.32)";ctx.lineWidth=1;for(let y=13;y<42;y+=6){for(let x=-20;x<20;x+=9){ctx.beginPath();ctx.arc(x+(y%2)*4,y,5,0,Math.PI);ctx.stroke();}}ctx.restore();
  // Adult mermaid upper body, covered with decorative shell pieces (non-nude, family-friendly design).
  const skin=ctx.createLinearGradient(-18,-31,17,5);skin.addColorStop(0,"#ffe0c9");skin.addColorStop(1,"#c98570");ctx.fillStyle=skin;
  ctx.beginPath();ctx.moveTo(-13,-34);ctx.quadraticCurveTo(-29,-38,-27,-23);ctx.quadraticCurveTo(-28,-11,-16,-7);ctx.lineTo(16,-7);ctx.quadraticCurveTo(28,-11,27,-23);ctx.quadraticCurveTo(29,-38,13,-34);ctx.quadraticCurveTo(0,-42,-13,-34);ctx.fill();
  ctx.beginPath();ctx.ellipse(0,-42,13,15,-.08,0,Math.PI*2);ctx.fill();
  // Shell top and small pearlescent details.
  ctx.fillStyle="#f3a6c8";ctx.strokeStyle="#ffe5f2";ctx.lineWidth=1.5;
  for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*1,-30);ctx.quadraticCurveTo(side*22,-46,side*24,-25);ctx.quadraticCurveTo(side*23,-10,side*8,-13);ctx.quadraticCurveTo(side*2,-18,side*1,-30);ctx.fill();ctx.stroke();ctx.fillStyle="rgba(255,255,255,.55)";ctx.beginPath();ctx.arc(side*13,-27,2.4,0,Math.PI*2);ctx.fill();ctx.fillStyle="#f3a6c8";}
  // Long flowing hair, framing the face.
  const hair=`hsl(${m.hairHue},52%,28%)`;ctx.fillStyle=hair;ctx.beginPath();ctx.moveTo(-12,-52);ctx.quadraticCurveTo(-28,-54,-25,-29);ctx.quadraticCurveTo(-28,-13,-18,-5);ctx.quadraticCurveTo(-18,-24,-8,-31);ctx.quadraticCurveTo(3,-23,14,-30);ctx.quadraticCurveTo(25,-22,20,-5);ctx.quadraticCurveTo(33,-26,20,-48);ctx.quadraticCurveTo(7,-64,-12,-52);ctx.fill();
  ctx.fillStyle="#523b36";ctx.beginPath();ctx.arc(5,-44,1.5,0,Math.PI*2);ctx.fill();ctx.fillStyle="rgba(255,255,255,.75)";ctx.beginPath();ctx.arc(9,-47,2,0,Math.PI*2);ctx.fill();
  // Tiny bubble trail.
  ctx.strokeStyle="rgba(222,255,255,.65)";ctx.lineWidth=1.4;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(-27-i*6,-5-i*10,2+i*.5,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
}

function drawTrash(r) {
  ctx.save();ctx.translate(r.x,r.y);ctx.rotate(r.rot);ctx.shadowColor="rgba(0,0,0,.4)";ctx.shadowBlur=14;ctx.shadowOffsetY=8;
  const w=r.w,h=r.h;
  if(r.type==="bottle"){
    const g=ctx.createLinearGradient(-w/2,0,w/2,0);g.addColorStop(0,"rgba(26,111,145,.92)");g.addColorStop(.3,"rgba(175,235,244,.8)");g.addColorStop(.65,"rgba(52,155,183,.92)");g.addColorStop(1,"rgba(9,65,91,.95)");
    ctx.fillStyle=g;pathRound(-w*.36,-h*.35,w*.72,h*.72,8);ctx.fill();ctx.fillRect(-w*.18,-h*.5,w*.36,h*.2);ctx.fillStyle="#d94b43";ctx.fillRect(-w*.2,-h*.57,w*.4,7);ctx.fillStyle="rgba(255,255,255,.5)";ctx.fillRect(-w*.22,-h*.25,4,h*.45);
  } else if(r.type==="can"){
    const g=ctx.createLinearGradient(-w/2,0,w/2,0);g.addColorStop(0,"#46535a");g.addColorStop(.35,"#e1e6e2");g.addColorStop(.7,"#7f9296");g.addColorStop(1,"#263d48");
    ctx.fillStyle=g;pathRound(-w/2,-h/2,w,h,7);ctx.fill();ctx.fillStyle="#bd493d";ctx.fillRect(-w/2,-5,w,10);ctx.fillStyle="#bfc9c7";ctx.fillRect(-w/2,-h/2,w,4);ctx.fillStyle="#35464b";ctx.fillRect(-w/2,h/2-4,w,4);
  } else if(r.type==="bag"){
    ctx.fillStyle="rgba(227,235,231,.72)";ctx.strokeStyle="rgba(255,255,255,.72)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-w*.42,-h*.4);ctx.quadraticCurveTo(-w*.1,-h*.6,w*.4,-h*.35);ctx.lineTo(w*.35,h*.35);ctx.quadraticCurveTo(0,h*.65,-w*.38,h*.3);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.arc(-w*.2,-h*.38,8,Math.PI,0);ctx.stroke();
  } else if(r.type==="tire"){
    ctx.fillStyle="#111a20";ctx.beginPath();ctx.arc(0,0,w*.48,0,7);ctx.fill();ctx.fillStyle="#34444a";ctx.beginPath();ctx.arc(0,0,w*.29,0,7);ctx.fill();ctx.fillStyle="#07121a";ctx.beginPath();ctx.arc(0,0,w*.17,0,7);ctx.fill();
    ctx.strokeStyle="#59686b";ctx.lineWidth=4;for(let i=0;i<10;i++){ctx.save();ctx.rotate(i*Math.PI/5);ctx.beginPath();ctx.moveTo(w*.32,0);ctx.lineTo(w*.46,0);ctx.stroke();ctx.restore();}
  } else {
    ctx.strokeStyle="rgba(184,198,177,.92)";ctx.lineWidth=5;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i*10,-h/2);ctx.lineTo(i*10+12,h/2);ctx.stroke();ctx.beginPath();ctx.moveTo(-w/2,i*9);ctx.lineTo(w/2,i*9);ctx.stroke();}
  }
  ctx.restore();
}
function drawSub() {
  const s=submarine;
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.tilt);
  if(hurt>0&&Math.floor(hurt*18)%2)ctx.globalAlpha=.35;

  // Soft shadow under the long, low-profile attack submarine.
  const shadow=ctx.createRadialGradient(0,29,5,0,29,115);
  shadow.addColorStop(0,"rgba(0,4,12,.48)");shadow.addColorStop(1,"rgba(0,4,12,0)");
  ctx.fillStyle=shadow;ctx.beginPath();ctx.ellipse(0,29,112,29,0,0,Math.PI*2);ctx.fill();

  // Rear cruciform control surfaces and rotating propulsor.
  const fin=ctx.createLinearGradient(-100,-28,-70,28);
  fin.addColorStop(0,"#aab8bc");fin.addColorStop(.28,"#52636b");fin.addColorStop(1,"#17252d");
  ctx.fillStyle=fin;ctx.strokeStyle="#a8b7bb";ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-76,-7);ctx.lineTo(-103,-29);ctx.lineTo(-96,-3);ctx.lineTo(-105,27);ctx.lineTo(-75,9);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-88,-5);ctx.lineTo(-108,-17);ctx.lineTo(-103,0);ctx.lineTo(-108,17);ctx.lineTo(-88,5);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.save();ctx.translate(-105,0);ctx.rotate(elapsed*18);
  for(let i=0;i<7;i++){ctx.rotate(Math.PI*2/7);const pg=ctx.createLinearGradient(-3,-20,5,18);pg.addColorStop(0,"#d9e2e3");pg.addColorStop(.5,"#627780");pg.addColorStop(1,"#1b2b33");ctx.fillStyle=pg;ctx.beginPath();ctx.moveTo(-2,-3);ctx.quadraticCurveTo(-15,-21,2,-25);ctx.quadraticCurveTo(10,-11,4,1);ctx.closePath();ctx.fill();}
  ctx.fillStyle="#dbe4e4";ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#273b44";ctx.beginPath();ctx.arc(0,0,2,0,Math.PI*2);ctx.fill();ctx.restore();

  // Long Virginia-inspired pressure hull: charcoal/naval grey, not a toy-like yellow sub.
  const hull=ctx.createLinearGradient(0,-38,0,39);
  hull.addColorStop(0,"#c3cdd0");hull.addColorStop(.10,"#7f9097");hull.addColorStop(.27,"#53646c");
  hull.addColorStop(.53,"#35464f");hull.addColorStop(.78,"#202f38");hull.addColorStop(1,"#101c24");
  ctx.shadowColor="#000";ctx.shadowBlur=23;ctx.shadowOffsetY=12;
  ctx.fillStyle=hull;ctx.beginPath();ctx.ellipse(-3,0,91,31,0,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.save();ctx.beginPath();ctx.ellipse(-3,0,90,30,0,0,Math.PI*2);ctx.clip();
  const sheen=ctx.createLinearGradient(0,-31,0,4);sheen.addColorStop(0,"rgba(255,255,255,.62)");sheen.addColorStop(.55,"rgba(220,239,244,.12)");sheen.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=sheen;ctx.fillRect(-100,-32,195,34);
  const keel=ctx.createLinearGradient(0,15,0,31);keel.addColorStop(0,"rgba(8,18,24,0)");keel.addColorStop(1,"rgba(4,10,15,.8)");ctx.fillStyle=keel;ctx.fillRect(-100,14,195,20);
  // Subtle welded panel seams and acoustic-tile texture.
  ctx.strokeStyle="rgba(13,25,31,.42)";ctx.lineWidth=1;
  for(let x=-70;x<=65;x+=18){ctx.beginPath();ctx.moveTo(x,-24);ctx.quadraticCurveTo(x-3,0,x,24);ctx.stroke();}
  ctx.strokeStyle="rgba(210,225,229,.13)";ctx.lineWidth=1;
  for(let y=-17;y<=17;y+=11){ctx.beginPath();ctx.moveTo(-75,y);ctx.lineTo(68,y);ctx.stroke();}
  ctx.restore();
  ctx.strokeStyle="rgba(193,209,214,.55)";ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(-3,0,90,30,0,0,Math.PI*2);ctx.stroke();

  // Rounded sonar bow with a darker acoustic nose cap and fine concentric seams.
  const bow=ctx.createLinearGradient(57,-19,91,19);bow.addColorStop(0,"#73848b");bow.addColorStop(.45,"#34464f");bow.addColorStop(1,"#15232b");
  ctx.fillStyle=bow;ctx.beginPath();ctx.ellipse(72,0,20,25,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="rgba(194,211,216,.55)";ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(72,0,18,23,0,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle="rgba(12,24,31,.65)";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(83,0,7,18,0,0,Math.PI*2);ctx.stroke();

  // Compact sail/conning tower set aft of centre, with a swept leading edge.
  const sail=ctx.createLinearGradient(-18,-62,19,-20);sail.addColorStop(0,"#c0cbd0");sail.addColorStop(.18,"#7c8e96");sail.addColorStop(.55,"#3e5059");sail.addColorStop(1,"#1b2b34");
  ctx.fillStyle=sail;ctx.strokeStyle="#aab9bd";ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(-31,-25);ctx.lineTo(-22,-55);ctx.quadraticCurveTo(-19,-61,-8,-62);ctx.lineTo(5,-61);ctx.quadraticCurveTo(15,-59,18,-49);ctx.lineTo(23,-25);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle="rgba(230,241,243,.55)";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-19,-53);ctx.quadraticCurveTo(-9,-58,7,-56);ctx.stroke();
  // Low-profile sensor masts / periscopes.
  for(const [x,h] of [[-12,18],[-2,25],[8,15]]){
    ctx.strokeStyle="#1a2b34";ctx.lineWidth=4;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(x,-59);ctx.lineTo(x,h*-1-59);ctx.stroke();
    ctx.strokeStyle="#b6c5c8";ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x-1,-59-h);ctx.lineTo(x+4,-59-h);ctx.stroke();
  }
  // Small non-glowing navigation/status lamps and a restrained deck marking.
  ctx.fillStyle="#b7d5dc";ctx.beginPath();ctx.arc(17,-29,2.1,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#a9b9bd";ctx.font="bold 6px monospace";ctx.fillText("SSN",-58,13);
  ctx.fillStyle="rgba(221,232,234,.72)";ctx.font="5px monospace";ctx.fillText("ATTACK SUBMARINE",-58,20);
  // Fine maintenance hatches, recessed fasteners and a continuous lower keel.
  ctx.strokeStyle="rgba(9,20,26,.8)";ctx.lineWidth=1.2;pathRound(-53,7,20,9,3);ctx.stroke();
  for(let i=0;i<9;i++){const x=-65+i*15;const y=23-Math.abs(x)*.12;ctx.fillStyle="#172831";ctx.beginPath();ctx.arc(x,y,1.35,0,Math.PI*2);ctx.fill();ctx.fillStyle="rgba(210,225,228,.55)";ctx.beginPath();ctx.arc(x-.4,y-.5,.55,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle="#17252d";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-68,27);ctx.quadraticCurveTo(0,34,61,24);ctx.stroke();

  // A subtle forward work light keeps gameplay readable without changing the military silhouette.
  ctx.fillStyle="#263a43";ctx.beginPath();ctx.arc(88,0,5,0,Math.PI*2);ctx.fill();
  const lamp=ctx.createRadialGradient(87,-1,1,87,-1,5);lamp.addColorStop(0,"#f1ffff");lamp.addColorStop(.4,"#a8e8f0");lamp.addColorStop(1,"#3d788b");ctx.fillStyle=lamp;ctx.beginPath();ctx.arc(87,-1,3.5,0,Math.PI*2);ctx.fill();
  const light=ctx.createRadialGradient(90,0,3,155,0,235);light.addColorStop(0,"rgba(190,239,255,.17)");light.addColorStop(1,"rgba(0,120,190,0)");
  ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(90,-12);ctx.lineTo(330,-115);ctx.lineTo(330,115);ctx.lineTo(90,12);ctx.closePath();ctx.fill();
  if(beamCharge>0||beamTime>0){ctx.shadowColor="#8ffaff";ctx.shadowBlur=28;ctx.fillStyle="#caffff";ctx.beginPath();ctx.arc(92,0,beamTime>0?12:6+beamCharge*5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
  ctx.restore();
}
function drawEffects() {
  for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,7);ctx.fill();}
  ctx.globalAlpha=1;ctx.shadowBlur=0;
  for(const p of shots){const g=ctx.createLinearGradient(p.x-25,p.y,p.x+22,p.y);g.addColorStop(0,"rgba(60,190,255,0)");g.addColorStop(1,"#eaffff");ctx.fillStyle=g;ctx.shadowColor="#6beaff";ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(p.x,p.y,25,5,0,0,7);ctx.fill();ctx.shadowBlur=0;}
  if(beamTime>0){const y=submarine.y;ctx.save();ctx.globalCompositeOperation="lighter";ctx.shadowColor="#5deaff";ctx.shadowBlur=35;const g=ctx.createLinearGradient(0,y-32,0,y+32);g.addColorStop(0,"rgba(0,150,255,0)");g.addColorStop(.5,"rgba(220,255,255,.92)");g.addColorStop(1,"rgba(0,150,255,0)");ctx.fillStyle=g;ctx.fillRect(submarine.x+70,y-32,W,y+32);ctx.restore();}
}
function drawOverlay() {
  // Friendly-character safety reminder.
  ctx.save();ctx.fillStyle="rgba(0,18,32,.42)";pathRound(W-294,22,270,34,12);ctx.fill();ctx.fillStyle="#bffff1";ctx.font="700 13px system-ui";ctx.textAlign="right";ctx.fillText("✦ MERMAIDS: DO NOT SHOOT",W-40,44);ctx.textAlign="left";
  // top-left level indicator
ctx.fillStyle="rgba(0,12,25,.35)";pathRound(22,22,235,62,15);ctx.fill();
  ctx.fillStyle="#d9fbff";ctx.font="700 16px system-ui";ctx.fillText(`DIVE ${String(level).padStart(2,"0")}  ·  ${levelNames[level-1]}`,40,48);
  ctx.fillStyle="rgba(255,255,255,.22)";pathRound(40,59,190,7,5);ctx.fill();ctx.fillStyle="#74e7ed";pathRound(40,59,190*(score%100)/100,7,5);ctx.fill();
  if(beamCharge>0||beamTime>0||beamCooldown>0){const txt=beamTime>0?`SUPER BEAM ${beamTime.toFixed(1)}s`:beamCooldown>0?`BEAM RECHARGING ${Math.ceil(beamCooldown)}s`:`CHARGING BEAM ${Math.floor(beamCharge/2*100)}%`;ctx.font="700 13px system-ui";ctx.fillStyle="#dffcff";ctx.fillText(txt,40,H-28);ctx.fillStyle="rgba(255,255,255,.2)";pathRound(40,H-20,190,6,4);ctx.fill();ctx.fillStyle="#7defff";pathRound(40,H-20,190*(beamTime>0?beamTime/4.5:beamCooldown>0?1-beamCooldown/10:beamCharge/2),6,4);ctx.fill();}
  if(levelBanner>0){ctx.globalAlpha=Math.min(1,levelBanner*2);ctx.textAlign="center";ctx.shadowColor="#7ff";ctx.shadowBlur=30;ctx.fillStyle="#efffff";ctx.font="900 48px system-ui";ctx.fillText(level===1?"DIVE IN!":`LEVEL ${level}`,W/2,H*.42);ctx.font="700 18px system-ui";ctx.fillText(levelNames[level-1],W/2,H*.42+38);ctx.shadowBlur=0;}
  ctx.restore();
}
function draw() {
  ctx.save();if(shake>0)ctx.translate(rand(-shake*18,shake*18),rand(-shake*18,shake*18));
  drawBackground();fish.forEach(drawFish);mermaids.forEach(drawMermaid);rubbish.forEach(drawTrash);drawSub();drawEffects();drawOverlay();ctx.restore();
  if(hurt>0){ctx.fillStyle=`rgba(255,45,30,${hurt*.12})`;ctx.fillRect(0,0,W,H);}
}
function loop(now) {
  const dt=Math.min(.035,(now-last)/1000||0);last=now;
  if(running)update(dt);draw();
  if(running)requestAnimationFrame(loop);
}
reset();
try { draw(); }
catch (err) {
  console.error("Game rendering error:", err);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle="#06283b"; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#ffffff"; ctx.font="24px sans-serif";
  ctx.fillText("Game display error — please refresh the page.",40,60);
}
})();