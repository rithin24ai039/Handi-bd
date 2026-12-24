'use strict';
const $=id=>document.getElementById(id);
const sky=$('sky'), ctx=sky.getContext('2d'), room=$('room'), main=document.querySelector('main');
const tau=2*Math.PI, rand=(a,b)=>a+Math.random()*(b-a), clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
let W,H,D,t=0,age=0,state,scene3,pan=0,zoom=0,cut=0,lift=0,hit,drag,panStart=0;
function resize(){
  W=main.clientWidth; H=main.clientHeight; D=Math.min(devicePixelRatio,2);
  sky.width=W*D; sky.height=H*D; ctx.setTransform(D,0,0,D,0,0);
  scene3?.resize();
}
resize(); window.addEventListener('resize',resize);

// Audio is created exclusively from a gesture. All instruments share one mute control.
let ac,master,noise,band,beat,index,clap,muted=false;
function audio(){
  if(!window.AudioContext)return;
  if(!ac){
    ac=new AudioContext(); master=ac.createGain(); master.connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=rand(-1,1);
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  master.gain.setTargetAtTime(muted?0:.65,ac.currentTime,.02);
  $('sound').classList.toggle('on',!muted);
  $('sound').title=muted?'Enable sound':'Mute sound';
  $('sound').setAttribute('aria-label',$('sound').title);
}
$('sound').onclick=()=>{muted=!!ac&&!muted; audio()};
main.addEventListener('pointerdown',e=>{if(!ac&&!e.target.closest('button'))audio()});
function note(freq,duration,volume,when=ac?.currentTime,out=master,filter=0){
  if(!ac)return;
  const gain=ac.createGain(),src=freq?ac.createOscillator():ac.createBufferSource();
  if(freq){src.frequency.value=freq; src.connect(gain)}
  else{
    src.buffer=noise;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=filter;
    src.connect(f); f.connect(gain);
  }
  gain.connect(out); gain.gain.setValueAtTime(0,when);
  gain.gain.linearRampToValueAtTime(volume,when+.006);
  gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
  src.start(when);src.stop(when+duration);
}
const song=[[60,.75],[60,.25],[62,1],[60,1],[65,1],[64,2],[60,.75],[60,.25],[62,1],[60,1],[67,1],[65,2],[60,.75],[60,.25],[72,1],[69,1],[65,1],[64,1],[62,2],[70,.75],[70,.25],[69,1],[65,1],[67,1],[65,3]];
function play(){
  if(!band)return;
  const now=ac.currentTime;
  if(beat<now-.2)beat=now;
  if(clap<now-.2)clap=now;
  while(beat<now+.12){
    const [key,len]=song[index++%song.length],f=440*2**((key-69)/12);
    note(f,1.2,.28,beat,band);note(f*2,.45,.06,beat,band);note(f/2,1.4,.1,beat,band);
    beat+=len*.45;
  }
  while(clap<now+.12){
    for(let j=0;j<3;j++)note(0,rand(.06,.15),rand(.07,.17),clap+j*.011,band,rand(800,3400));
    clap+=rand(.028,.095);
  }
}
function quiet(){
  if(!band)return;
  const old=band;band=null;old.gain.setTargetAtTime(0,ac.currentTime,.19);
  setTimeout(()=>old.disconnect(),1500);
}

// A single animation clock drives every timed transition, including replay.
function enter(s){
  state=s;age=0;drag=null;
  for(const id of ['lock','letter','turn','final'])$(id).hidden=id!==s&&!(id==='final'&&s==='fade');
  const prompts={wish:'Make a wish and blow the candles!',cut:'Touch or click anywhere on the cake to cut it!',turn:'Turn right — there is a gift waiting for you!',gift:'Tap the gift',open:'Tap to open'};
  $('notice').hidden=!prompts[s];$('prompt').textContent=prompts[s]||'';
  $('count').textContent='';
  room.style.cursor=['cut','gift','open'].includes(s)?'pointer':s==='turn'?'grab':'default';
  $('sound').hidden=['fade','black'].includes(s);
  if(s==='intro'){
    quiet();t=0;pan=zoom=cut=lift=panStart=0;hit=null;dust=[];launched=0;rockets=[];
    $('shade').style.opacity=0;$('lock').reset();$('hint').textContent='';
    room.style.visibility='hidden';
  }
  if(s==='balloon'){dust=[]}
  if(s==='lock'){burst(W/2,H/2,'#ff486c',86,245);note(0,.23,.9,undefined,master,1300);note(135,.15,.6)}
  if(s==='wish'){room.style.visibility='visible';dust=[]}
  if(s==='blow'&&ac){band=ac.createGain();band.connect(master);beat=clap=ac.currentTime;index=0;play()}
  if(s==='slice')quiet();
  if(s==='kisses'){
    for(let i=0;i<96;i++){
      const a=rand(0,tau),r=rand(.18,1.25)*Math.hypot(W,H);
      dust.push({x:W/2,y:H/2,vx:r*Math.cos(a),vy:r*Math.sin(a),life:.7,max:.7,emoji:i%2?'😘':'💋',size:rand(23,70)});
    }
  }
  if(s==='opening'){note(660,1,.23);note(990,1,.18,ac?.currentTime+.12);burst(W/2,H*.5,'#ffd778',120,260)}
}
$('lock').onsubmit=e=>{
  e.preventDefault();if(state!=='lock')return;
  if(!['naughty','mudhu','mommy'].includes($('answer').value.trim().toLowerCase())){
    $('hint').textContent='Try again—you know the exact name 😉';
    $('lock').animate([0,-6,6,-4,4,0].map(x=>({translate:x+'px'})),340);return;
  }
  audio();$('answer').blur();enter('wish');
};
$('next').onclick=()=>enter('kisses');
$('turn').onclick=()=>{panStart=pan;enter('panning')};
main.addEventListener('click',()=>{if(state==='black'){audio();enter('intro')}});

// Canvas lights, fireworks and party decorations.
let rockets=[],launched=0,dust=[];
const colors=['#ff587f','#54e6ff','#ffc253','#bc83ff','#78ffd2','#fff3be'];
function glow(x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function burst(x,y,color,n,speed){
  for(let i=0;i<n;i++){
    const a=rand(0,tau),v=speed*Math.sqrt(Math.random()),life=rand(.55,1.65);
    dust.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a),life,max:life,color:i%6?color:'#fff9cd'});
  }
}
function particles(dt){
  ctx.save();ctx.lineCap='round';
  if(state==='intro')ctx.globalCompositeOperation='lighter';
  for(const p of dust){
    p.life-=dt;if(p.life<=0)continue;
    const f=p.life/p.max;
    ctx.globalAlpha=Math.min(1,f*2);
    if(p.emoji){
      ctx.font=p.size+'px serif';ctx.textAlign='center';
      ctx.fillText(p.emoji,p.x+p.vx*ease(1-f),p.y+p.vy*ease(1-f));continue;
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=125*dt;
    p.vx*=Math.exp(-dt*.9);p.vy*=Math.exp(-dt*.65);
    ctx.strokeStyle=p.color;ctx.lineWidth=2.4*f;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.07,p.y-p.vy*.07);ctx.stroke();
    if(f>.35)glow(p.x,p.y,5,p.color);
  }
  ctx.restore();dust=dust.filter(p=>p.life>0);
}
function fireworks(){
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  const plan=[[.2,.31,.32],[.7,.71,.42],[1.28,.44,.2],[1.93,.21,.49],[2.42,.78,.24],[3.65,.5,.5]];
  if(launched<6&&age>=plan[launched][0])rockets.push({i:launched++,start:age});
  for(const r of rockets){
    if(r.done)continue;
    const [,u,v]=plan[r.i],f=clamp((age-r.start)/.85),x=W*(.5+(u-.5)*f),y=H*(v+(1-v)*(1-f)**1.55);
    glow(x,y,17,colors[r.i]);ctx.strokeStyle='#ffedaf';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-(u-.5)*W*.06,y+H*.055);ctx.stroke();
    if(f>=1){
      r.done=true;burst(x,y,colors[r.i],r.i===5?260:120,Math.min(W,H)*.49);
      note(0,.95,1,undefined,master,180);note(0,.47,.42,undefined,master,2400);
      if(r.i===5)enter('flash');
    }
  }
}
function balloon(x,y,r,pink){
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.rotate(.08*Math.sin(t+x));
  ctx.strokeStyle='#be506484';ctx.lineWidth=.025;
  ctx.beginPath();ctx.moveTo(0,1.2);ctx.bezierCurveTo(.5,2,-.5,2.4,.1,3.3);ctx.stroke();
  const g=ctx.createRadialGradient(-.39,-.62,.06,0,0,1.32);
  [pink?'#ffe6ed':'#ffafa4',pink?'#ff87ae':'#ff4253',pink?'#dd366a':'#ac002c','#ff9e99'].forEach((c,i)=>g.addColorStop([0,.42,.84,1][i],c));
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,1.24);ctx.bezierCurveTo(-1.35,.62,-1.38,-1.25,0,-1.25);ctx.bezierCurveTo(1.38,-1.25,1.35,.62,0,1.24);ctx.fill();
  ctx.beginPath();ctx.moveTo(0,1.16);ctx.lineTo(-.12,1.4);ctx.lineTo(.12,1.4);ctx.fill();
  ctx.fillStyle='#ffffff9c';ctx.beginPath();ctx.ellipse(-.49,-.68,.09,.25,.65,0,tau);ctx.fill();ctx.restore();
}
const stars=Array.from({length:6},()=>[Math.random(),Math.random(),rand(.3,.9)]);
function party(){
  ctx.fillStyle='#fffbe6';ctx.fillRect(0,0,W,H);
  glow(W*.5,H*.65,W*.48,'#ffd6ba99');
  for(let i=0;i<5;i++){
    const f=(t*.066+i/5)%1,r=Math.min(W*.05,H*.052,39);
    const side=i%2,dx=r*(1.35+.55*Math.sin(t+i*4)+f*1.6);
    balloon(side?W-dx:dx,H+r-(H+2*r)*f,r,i%3!==0);
  }
  for(const [u,v,k] of stars){
    const x=((u+t*.032*k)%1)*W,y=((v+t*.04)%1)*H,r=10+6*Math.sin(t*4+u*45);
    glow(x,y,r*2,'#ffbb3eaa');ctx.fillStyle='#eeaf34';ctx.beginPath();
    for(let j=0;j<8;j++){const a=j*tau/8,l=j%2?r*.22:r;ctx.lineTo(x+l*Math.cos(a),y+l*Math.sin(a))}
    ctx.fill();
  }
  if(state==='balloon')balloon(W/2,H*(1.3-.8*ease(age/1.35)),Math.min(W*.2,H*.16)*(1+.22*ease((age-1.5)*5)),false);
}

// Three.js scene. Reuse geometries across replays and resize the camera for portrait screens.
function build(T){
  const renderer=new T.WebGLRenderer({canvas:room,alpha:true,antialias:true});
  const world=new T.Scene(),camera=new T.PerspectiveCamera(38,W/H,.1,70),ray=new T.Raycaster();
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  };
  function mesh(parent,shape,color,x,y,z,metal=0){
    const obj=new T.Mesh(shape,new T.MeshStandardMaterial({color,metalness:metal,roughness:.36,side:T.DoubleSide}));
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,18,12);
  function box(g,w,h,d,c,x,y,z,m){const o=mesh(g,cube,c,x,y,z,m);o.scale.set(w,h,d);return o}
  function ball(g,r,c,x,y,z){const o=mesh(g,orb,c,x,y,z);o.scale.setScalar(r);return o}
  function cyl(g,r,h,c,y,m){return mesh(g,new T.CylinderGeometry(r,r,h,64),c,0,y,0,m)}
  const gold=0xffba49,berry=0xab1236,cream=0xffecd1;
  world.add(new T.HemisphereLight(0xffe1ee,0x842f37,.67));
  const spot=new T.SpotLight(0xffe2bd,115,15,.51,.65,2);
  spot.position.set(0,6.8,1.1);world.add(spot,spot.target);
  function point(c,x,y,z,d){const l=new T.PointLight(c,0,d);l.position.set(x,y,z);world.add(l);return l}
  const candleLight=point(0xff8729,0,2.1,.25,4),glint=point(0xffaa54,7,2.4,1.7,5);
  const rim=point(0xff617c,1,3,-2,6);rim.intensity=10;
  box(world,40,.32,9,0x361922,3,-.16,0);
  for(let i=-4;i<=4;i++)box(world,40,.005,.012,0x160d14,3,0,i);
  const cake=group(world);
  cyl(world,1.86,.09,gold,.06,.65);cyl(world,1.8,.09,cream,.12);
  const pieces=[group(cake),group(cake)],width=Math.PI/4;
  // Two matching sectors with filled sponge faces at both edges.
  for(let i=0;i<2;i++){
    const g=pieces[i],start=i?width/2:-width/2,len=i?tau-width:width;
    for(const [r,h,c,y] of [[1.43,.96,0xff94a4,.65],[1.44,.085,cream,.6],[1.46,.17,cream,1.13]]){
      mesh(g,new T.CylinderGeometry(r,r,h,88,1,false,start,len),c,0,y,0);
      for(const a of [start,start+len]){
        const face=box(g,.008,h,r,c===cream?cream:0xe8a060,Math.sin(a)*r/2,y,Math.cos(a)*r/2);
        face.rotation.y=a;
      }
    }
  }
  for(let j=0;j<48;j++){
    const a=(j+.5)*tau/48,g=pieces[Math.cos(a)>Math.cos(width/2)?0:1],x=Math.sin(a),z=Math.cos(a);
    ball(g,.103,cream,1.39*x,.233,1.39*z);
    ball(g,.113,cream,1.37*x,1.094,1.37*z).scale.y=.14+.14*(j%3===1);
    if(j%2===0){
      ball(g,.166,cream,1.23*x,1.24,1.23*z).scale.y=.19;
      if(j%4===0)ball(g,.127,berry,1.23*x,1.416,1.23*z);
    }
    box(g,.043,.027,.12,[berry,gold,0xff6482][j%3],.99*x,1.22,.99*z).rotation.y=a*4;
  }
  const candles=group(cake),flames=[],wicks=[];
  for(let j=0;j<7;j++){
    const a=j*tau/6,g=group(candles,j===6?0:.72*Math.sin(a),1.21,j===6?0:.72*Math.cos(a));
    cyl(g,.057,.57,j%2?0xff6388:0xffcf71,.285);
    for(let k=0;k<4;k++)cyl(g,.059,.03,cream,.09+k*.13);
    cyl(g,.012,.09,0x4d2731,.6);wicks.push(group(g,0,.66,0));
    const f=ball(g,.075,0xffda80,0,.76,0);f.material.emissive.setHex(0xffad30);flames.push(f);
  }
  const knife=group(world);
  box(knife,.047,.24,1.75,0xe9efff,0,.12,.8,.48);
  box(knife,.095,.29,.07,gold,0,.145,1.67,.6);
  box(knife,.12,.18,.83,0x5d2130,0,.17,2.1);
  const gift=group(world,7,0,0),lid=group(gift,0,1.64);
  gift.rotation.y=-.38;
  function parcel(g,w,h,y){
    box(g,w,h,w,0xb61541,0,y,0);
    box(g,.32,h+.018,w+.025,gold,0,y,0,.44);
    box(g,w+.025,h+.022,.32,gold,0,y,0,.44);
  }
  parcel(gift,2,1.5,.76);
  const inside=box(gift,1.85,.035,1.85,0x431225,0,1.54,0);parcel(lid,2.14,.39,0);
  for(const s of [-1,1]){
    const loop=mesh(lid,new T.TorusGeometry(.32,.075,10,40),gold,.34*s,.43,0,.48);
    loop.scale.set(1.22,.65,1);loop.rotation.z=s*.45;
  }
  ball(lid,.17,gold,0,.36,0);
  const shine=point(0xffb446,7,1.93,0,5);
  function size(){renderer.setPixelRatio(Math.min(D,1.65));renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix()}
  size();
  function pick(x,y){
    ray.setFromCamera({x:x/W*2-1,y:1-y/H*2},camera);
    return ray.intersectObject(state==='cut'?cake:gift,true)[0]?.point;
  }
  function draw(){
    const dist=Math.max(6.35,6.65/camera.aspect)*(1-.21*zoom);
    const focus=1.04+.51*zoom;
    camera.position.set(7*pan,focus+dist*.42,dist*.91);camera.lookAt(7*pan,focus,0);
    spot.position.x=spot.target.position.x=7*pan;
    gift.visible=pan>.02;cake.visible=pan<.99;
    glint.intensity=6+2*Math.sin(t*3);
    inside.material.emissive.setRGB(lift,lift*.47,lift*.08);
    shine.intensity=lift*16;lid.position.y=1.64+lift*3.5;lid.rotation.z=lift*.62;lid.position.x=lift*2;
    candleLight.intensity=state==='wish'?3+.2*Math.sin(t*21):0;
    flames.forEach((f,i)=>{f.visible=state==='wish';f.scale.y=.14+.028*Math.sin(t*19+i);f.rotation.z=.15*Math.sin(i+t*13)});
    knife.visible=state==='slice';
    if(hit?.point){
      const a=Math.atan2(hit.point.x,hit.point.z);
      knife.rotation.y=a;knife.position.copy(hit.point);knife.position.y+=1.45*(1-ease(age/.56))-.55*ease((age-.56)/.34)+3*ease((age-1)/.45);
      cake.rotation.y=a-width/2;
    }else cake.rotation.y=0;
    candles.rotation.y=-cake.rotation.y;
    pieces[0].position.z=cut*.49;
    renderer.render(world,camera);
    if(state==='wish'||state==='blow')for(const w of wicks){
      const p=w.getWorldPosition(new T.Vector3()).project(camera);
      flameFX((p.x+1)*W/2,(1-p.y)*H/2,H/dist);
    }
  }
  return {resize:size,draw,pick};
}
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')
  .then(T=>{if(['intro','flash','balloon','lock'].includes(state)&&room.getContext('webgl2',{alpha:true,antialias:true}))scene3=build(T)})
  .catch(()=>{/* The Canvas version keeps the whole surprise playable offline. */});
function flameFX(x,y,s){
  if(state==='wish')glow(x,y-s*.16,s*.42,'#ffb43298');
  else if(state==='blow'){
    ctx.save();ctx.globalAlpha=1-clamp(age/1.65);
    ctx.strokeStyle='#f9e4dc88';ctx.lineWidth=2;ctx.beginPath();
    for(let j=0;j<26;j++)ctx.lineTo(x+Math.sin(j*.24+t*6+x)*j*.32,y-s*(age*.34+j*.019));
    ctx.stroke();ctx.restore();
  }
}

// Canvas fallback for devices without WebGL or a CDN connection.
function layout(){
  const s=Math.min(W/5,H/5.6)*(1+.23*zoom);
  return {s,cx:W/2-pan*7*s,gx:W/2+(1-pan)*7*s,y:H*.55+zoom*s*.35};
}
function flatPick(x,y){
  const l=layout(),u=(x-(state==='cut'?l.cx:l.gx))/l.s,v=(y-l.y)/l.s;
  return state==='cut'?Math.abs(u)<1.5&&Math.abs(v-Math.max(-.42,Math.min(.55,v)))<.55*Math.sqrt(1-(u/1.5)**2):Math.abs(u)<1.2&&v>-1.52&&v<1;
}
function flat(){
  const {s,cx,gx,y}=layout();
  function oval(x,y,w,h,c){
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.fill();
  }
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function silk(a,b,c){
    const g=ctx.createLinearGradient(-1.45,0,1.45,0);
    g.addColorStop(0,a);g.addColorStop(.36,b);g.addColorStop(1,c);return g;
  }
  rect(0,y,H+W,H,'#180e16');glow(W/2,y+s*.6,s*3,'#953f34');
  ctx.save();ctx.translate(cx,y);ctx.scale(s,s);
  const icing=silk('#ecb38e','#fff5dd','#df9c87'),pink=silk('#b23154','#ff91a0','#a71f44');
  oval(0,.8,1.9,.62,'#240d18');oval(0,.71,1.86,.63,'#d28e35');oval(0,.65,1.83,.61,icing);
  oval(0,.54,1.5,.53,pink);rect(-1.5,-.4,3,.94,pink);
  for(let j=0;j<=30;j++){
    const a=j*Math.PI/30;
    oval(1.42*Math.cos(a),.53+.49*Math.sin(a),.09,.09,icing);
    oval(1.4*Math.cos(a),-.38+.5*Math.sin(a),.11,.15+.13*(j%2),icing);
  }
  oval(0,-.42,1.5,.54,icing);
  for(let j=0;j<16;j++){
    const a=j*tau/16;oval(1.32*Math.cos(a),-.49+.45*Math.sin(a),.123,.13,j%2?'#c52043':'#fff1d9');
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*.29,b=-.41-(j%2)*.2;
    rect(x-.047,b-.63,.094,.63,j%2?'#ffba44':'#e43469');
    for(let k=0;k<4;k++)rect(x-.047,b-.14*k-.1,.094,.032,'#fff4d5');
    if(state==='wish')oval(x,b-.75,.062,.13+.02*Math.sin(t*18+j),'#ffea8b');
  }
  if(cut&&hit){
    ctx.save();ctx.translate((hit.x-cx)/s,(hit.y-y)/s);ctx.globalAlpha=cut;
    ctx.fillStyle='#ffdfa1';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.44,.62);ctx.lineTo(-.27,.68);ctx.fill();ctx.restore();
  }
  ctx.restore();
  if(state==='wish'||state==='blow')for(let j=0;j<7;j++)flameFX(cx+s*(j-3)*.29,y-s*(1.04+j%2*.2),s);
  if(state==='slice'){
    ctx.save();ctx.translate(hit.x,hit.y-s*(1-ease(age/.65)+2*ease((age-1)/.4)));ctx.scale(s,s);ctx.rotate(-.5);
    rect(0,-.2,1.1,.2,'#e7e6ff');rect(1.1,-.21,.64,.16,'#612038');ctx.restore();
  }
  if(pan===0)return;
  ctx.save();ctx.translate(gx,y);ctx.scale(s,s);
  const red=silk('#891236','#ed3658','#760025'),gold=silk('#ffa232','#ffe398','#ef842a');
  oval(0,1,1.48,.3,'#210d17');rect(-1,-.7,2,1.7,red);rect(-.17,-.7,.34,1.7,gold);
  if(lift)glow(0,-.7,2*lift,'#ffdb72');
  ctx.translate(lift*1.9,-lift*3);ctx.rotate(lift*.5);
  rect(-1.1,-1,2.2,.45,red);rect(-.17,-1,.34,.45,gold);
  for(const side of [-1,1]){
    oval(side*.35,-1.16,.4,.24,gold);oval(side*.35,-1.16,.26,.11,'#631934');
  }
  oval(0,-1.15,.2,.19,gold);ctx.restore();
}

room.onpointerdown=e=>{
  if(state==='turn'){drag={x:e.clientX,start:pan};room.setPointerCapture(e.pointerId)}
};
room.onpointermove=e=>{
  if(drag&&state==='turn')pan=clamp(drag.start+(e.clientX-drag.x)/(W*.52));
};
room.onpointercancel=()=>{drag=null};
room.onpointerup=e=>{
  if(state==='turn'&&drag){
    drag=null;if(pan>.18){panStart=pan;enter('panning')}return;
  }
  if(!['cut','gift','open'].includes(state))return;
  const x=e.clientX,y=e.clientY,point=scene3?scene3.pick(x,y):flatPick(x,y);
  if(!point)return;
  if(state==='cut'){hit={x,y,point:scene3?point:null};enter('slice')}
  else enter(state==='gift'?'zoom':'opening');
};

function update(){
  switch(state){
    case 'flash':if(age>.8)enter('balloon');break;
    case 'balloon':if(age>1.72)enter('lock');break;
    case 'wish':{
      const n=age<1?'':String(Math.max(1,4-Math.floor(age)));
      if($('count').textContent!==n){
        $('count').textContent=n;
        $('count').animate([{opacity:0,scale:'1.6'},{opacity:1,scale:'1'}],450);
      }
      if(age>=4)enter('blow');break;
    }
    case 'blow':if(age>=1.75)enter('cut');break;
    case 'slice':
      if(age>=.55&&!hit.sparkled){hit.sparkled=true;burst(hit.x,hit.y,'#ffcf56',68,155)}
      cut=ease((age-.76)/.66);if(age>1.65)enter('turn');break;
    case 'panning':pan=panStart+(1-panStart)*ease(age/1.45);if(age>=1.45)enter('gift');break;
    case 'zoom':zoom=ease(age/1.1);if(age>=1.1)enter('letter');break;
    case 'kisses':if(age>=.7)enter('open');break;
    case 'opening':lift=ease(age/.85);if(age>=.95)enter('final');break;
    case 'final':if(age>=3)enter('fade');break;
    case 'fade':$('shade').style.opacity=ease(age/5);if(age>=5)enter('black');break;
  }

}
let last;
function frame(now){
  const dt=Math.min(.1,(now-(last??now))/1000);last=now;
  t+=dt;age+=dt;update();play();
  if(state==='black'){requestAnimationFrame(frame);return}
  ctx.clearRect(0,0,W,H);
  if(state==='intro')fireworks();
  else if(state==='flash'){
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    glow(W/2,H/2,Math.hypot(W,H)*(.1+age*3),'#fff');
    ctx.fillStyle='rgba(255,251,230,'+ease(age/.66)+')';ctx.fillRect(0,0,W,H);
  }else if(['balloon','lock'].includes(state))party();
  else if(state!=='black'){
    if(pan>0){
      const l=layout();
      room.style.background='radial-gradient(circle at '+l.gx+'px 52%, rgba(255,147,60,'+(.52+.1*Math.sin(t*3))+'), #210e1f 36%, #06040b 76%)';
    }else room.style.background='';
    if(scene3)scene3.draw();else flat();
    // Motes catch the light above the table.
    ctx.fillStyle='#ffe6af';
    for(let i=0;i<38;i++){
      const x=(.5+.42*Math.sin(i*72+t*.11)-pan*.13)*W;
      const y=((i*.618+t*.027)%1)*H*.72;
      ctx.globalAlpha=.18+.16*Math.sin(i+t*1.7);
      ctx.fillRect(x,y,1.8,1.8);
    }
    ctx.globalAlpha=1;
    if(state==='wish'){
      ctx.fillStyle='rgba(255,251,230,'+(1-ease(age/.85))+')';ctx.fillRect(0,0,W,H);
    }
  }
  particles(dt);
  requestAnimationFrame(frame);
}
enter('intro');requestAnimationFrame(frame);