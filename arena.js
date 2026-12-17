(()=>{
'use strict';
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
const W=1672,H=941,L=105,R=1095,T=94,B=556,MID=600,colors=['#38bff8','#ff7750'],names=['VOLT','NOVA'];
const keys=new Set(),pressed=new Set();let mode='menu',side=0,room=null,peer=false,rtc=null,channel=null,signal=null,signalApplied=false,pollTimer=0,epoch=0,remoteInput={},remoteActionSeq=0,actionSeq=0,actionQueue=[],lastRemote=0,remoteState=null,receivedAt=0,lastSent=0,muted=false,audio=null,paused=false,raf=0,prev=performance.now(),trail=[],particles=[],shake=0,flash=0,ann='',annTime=0,lastEvent=0,aiTimer=0;
// ---- Personajes: cada uno con una habilidad propia ----
const CH=[
 {id:'volt',name:'VOLT',base:0,hue:0,color:'#38bff8',ab:'RAYO',desc:'Dash más largo y se recarga el doble de rápido',dashT:.2,dashCd:.45,spd:1,catchR:1,ult:1,curve:1,straight:1},
 {id:'nova',name:'NOVA',base:1,hue:0,color:'#ff7750',ab:'SUPERNOVA',desc:'Carga la ultimate un 50% más rápido',dashT:.15,dashCd:.8,spd:1,catchR:1,ult:1.5,curve:1,straight:1},
 {id:'brisa',name:'BRISA',base:0,hue:-85,color:'#3ddc84',ab:'VENDAVAL',desc:'Sus tiros con efecto curvan el doble',dashT:.15,dashCd:.8,spd:1,catchR:1,ult:1,curve:2,straight:1},
 {id:'roca',name:'ROCA',base:0,hue:55,color:'#a77bff',ab:'MURALLA',desc:'Círculo de atrape un 30% más grande, pero algo más lento',dashT:.15,dashCd:.8,spd:.9,catchR:1.3,ult:1,curve:1,straight:1},
 {id:'chispa',name:'CHISPA',base:0,hue:190,color:'#ffd23f',ab:'TURBO',desc:'Tiro recto un 18% más rápido y corre más',dashT:.15,dashCd:.8,spd:1.1,catchR:1,ult:1,curve:1,straight:1.18}];
const chOf=p=>CH[(p&&p.ch>=0&&p.ch<CH.length)?p.ch:0];
// ---- Pistas ----
const TRACKS=[
 {name:'Sants · Barcelona',src:'neighborhood-court-wide.webp'},
 {name:'Barceloneta · Barcelona',src:'track-barceloneta.webp'},
 {name:'Barceloneta de noche',src:'track-barceloneta.webp',night:true},
 {name:'Girona',src:'track-girona.webp'},
 {name:'Girona de noche',src:'track-girona.webp',night:true},
 {name:'Tarragona',src:'track-tarragona.webp'},
 {name:'Sants de noche',src:'neighborhood-court-wide.webp',night:true},
 {name:'París',src:'track-paris.webp'},
 {name:'París de noche',src:'track-paris.webp',night:true},
 {name:'Roma',src:'track-roma.webp'},
 {name:'Roma de noche',src:'track-roma.webp',night:true}];
let myChar=0,rivalChar=1,myTrack=0;try{const c=+localStorage.getItem('nr-char');if(c>=0&&c<CH.length)myChar=c;const r=+localStorage.getItem('nr-rival');if(localStorage.getItem('nr-rival')!==null&&r>=0&&r<CH.length)rivalChar=r;const t=+localStorage.getItem('nr-track');if(t>=0&&t<TRACKS.length)myTrack=t}catch{}
const DIFF={facil:{name:'FÁCIL',react:[.75,1.2],move:.62,err:70,dash:.35,hold:1.6},normal:{name:'NORMAL',react:[.38,.72],move:.85,err:22,dash:.8,hold:1},dificil:{name:'DIFÍCIL',react:[.16,.34],move:1,err:0,dash:1,hold:.55}};let level='normal',aiErr=0;try{level=localStorage.getItem('nr-level')||'normal';if(!DIFF[level])level='normal'}catch{}
function loadStats(){try{return JSON.parse(localStorage.getItem('nr-stats'))||{}}catch{return {}}}function saveStats(st){try{localStorage.setItem('nr-stats',JSON.stringify(st))}catch{}}
let DISC_SPEED=.70,discLevel=40,mySpeed=40,rivalSpeed=null;try{const v=+localStorage.getItem('nr-speed');if(localStorage.getItem('nr-speed')!==null&&v>=0&&v<=100)discLevel=v}catch{}
mySpeed=discLevel;const speedOf=v=>.30+v/100;DISC_SPEED=speedOf(discLevel);
function setSpeed(v){mySpeed=clamp(Math.round(+v||0),0,100);discLevel=rivalSpeed==null?mySpeed:Math.round((mySpeed+rivalSpeed)/2);DISC_SPEED=speedOf(discLevel);const el=$('discSpeed'),lab=$('speedVal');if(el&&+el.value!==mySpeed)el.value=mySpeed;if(lab)lab.textContent=mySpeed;const rs=$('roomSpeed');if(rs)rs.textContent='Velocidad del disco: '+discLevel}
const STRAIGHT_BOOST=1.20,CATCH_RADIUS=56*Math.sqrt(.90),DASH_CATCH_RADIUS=74*Math.sqrt(.90);
const catchRadius=p=>(p.dash>0?DASH_CATCH_RADIUS:CATCH_RADIUS)*chOf(p).catchR;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rand=(a,b)=>a+Math.random()*(b-a),len=(x,y)=>Math.hypot(x,y);
let s=initial();
function initial(){return {track:myTrack,p:[{x:265,y:325,e:0,dx:1,dy:0,dash:0,cd:0,ch:myChar},{x:935,y:325,e:0,dx:-1,dy:0,dash:0,cd:0,ch:rivalChar}],d:{x:307,y:325,vx:0,vy:0,spin:0,owner:0,hold:0,last:0,type:'serve'},score:[0,0],rally:0,phase:'ready',delay:0,serve:0,event:0,message:'SAQUE DE VOLT',winner:-1,clock:0}}
function makePlayer(i){return {x:i===0?265:935,y:325,e:s.p[i].e,dx:i===0?1:-1,dy:0,dash:0,cd:0,ch:s.p[i].ch}}
function beep(freq=360,duration=.08,type='sine',volume=.045){if(muted)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(50,freq*.55),audio.currentTime+duration);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch{}}
function fx(x,y,color,n=18){for(let i=0;i<n;i++){const a=rand(0,Math.PI*2),speed=rand(40,350);particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,t:rand(.16,.55),max:.55,c:color,r:rand(1,4)})}}
function event(msg,x=s.d.x,y=s.d.y,color='#fff',power=12){s.message=msg;s.event++;ann=msg;annTime=(msg.includes('PUNTO')||msg.includes('ULTIMATE'))?1.3:.75;fx(x,y,color,power);beep(msg.includes('ULTIMATE')?150:msg.includes('PUNTO')?650:msg.includes('REBOTE')?330:480,.11,msg.includes('ULTIMATE')?'sawtooth':'sine');if(power>=30){shake=10;flash=.14}}
function applyChars(){for(let i=0;i<2;i++){const c=chOf(s.p[i]);if(names[i]!==c.name||colors[i]!==c.color){names[i]=c.name;colors[i]=c.color;cachedView=-1}}const n0=$('p1Name'),n1=$('p2Name');if(n0&&n0.textContent!==names[0])n0.textContent=names[0];if(n1&&n1.textContent!==names[1])n1.textContent=names[1];if(s.track!==curTrack)setTrack(s.track)}
function resetServe(i){s.p=[makePlayer(0),makePlayer(1)];motion.forEach(m=>m.fresh=true);aiErr=0;s.serve=i;s.d={x:s.p[i].x+(i===0?42:-42),y:325,vx:0,vy:0,spin:0,owner:i,hold:0,last:i,type:'serve'};s.rally=0;s.phase='playing';s.delay=0;trail=[];event('SAQUE DE '+names[i],s.d.x,s.d.y,colors[i],10)}
function startGame(m){document.activeElement?.blur?.();if(m!=='online')rivalChar=rivalChar;pendingMouse=null;chordLocked=false;$('pause').textContent='PAUSA II';mode=m;side=0;s=initial();s.phase='playing';applyChars();paused=false;remoteState=null;trail=[];particles=[];ann='¡A JUGAR!';annTime=1.8;$('menu').hidden=true;$('endOverlay').hidden=true;$('matchMode').textContent=(m==='local'?'DUELO LOCAL':m==='practice'?'VS IA · '+DIFF[level].name:'PARTIDA ONLINE')+' · VEL '+discLevel;$('p1Tag').textContent='TÚ';$('p2Tag').textContent=m==='local'?'P2':m==='practice'?'IA':'RIVAL';$('localInfo').textContent=m==='local'?'P2 arriba: flechas · B recto · N vertical · M efecto · O volea · P ultimate · Enter dash':'Atrapa el disco dentro del círculo · Lánzalo antes de 3 s. · P o Esc: pausa';updateUI()}
function showMenu(){myTrack=myTrack;pendingMouse=null;chordLocked=false;side=0;$('pause').textContent='PAUSA II';mode='menu';s=initial();applyChars();paused=false;trail=[];particles=[];annTime=0;$('menu').hidden=false;$('lobbyHome').hidden=false;$('roomWait').hidden=true;$('endOverlay').hidden=true;$('matchMode').textContent='ARENA DE ENTRENAMIENTO';$('p1Tag').textContent='TÚ';$('p2Tag').textContent='IA';$('gameStatus').textContent='LISTO PARA JUGAR';$('localInfo').textContent='Atrapa el disco dentro del círculo · Lánzalo antes de 3 s.';status('SIN CONEXIÓN',false);updateUI()}
function getInput(i){
 const isAlt=mode==='local'&&i===1;
 const arrow=mode!=='local'||isAlt;
 const right=(keys.has(isAlt?'arrowright':'d')||(!isAlt&&arrow&&keys.has('arrowright'))?1:0)-(keys.has(isAlt?'arrowleft':'a')||(!isAlt&&arrow&&keys.has('arrowleft'))?1:0);
 const up=(keys.has(isAlt?'arrowup':'w')||(!isAlt&&arrow&&keys.has('arrowup'))?1:0)-(keys.has(isAlt?'arrowdown':'s')||(!isAlt&&arrow&&keys.has('arrowdown'))?1:0);
 // Convert screen-relative controls into world coordinates. Guest camera is rotated 180 degrees.
 const dir=mode==='online'&&side===1?-1:1;
 const map=isAlt?{b:'straight',n:'vertical',m:'curve',o:'volley',p:'ultimate',enter:'dash'}:p1Map();
 let acts=[];for(const [k,v] of Object.entries(map))if(pressed.has(k))acts.push(v);
 if(acts.includes('volley'))acts=acts.filter(a=>a==='volley'||a==='dash');return {x:up?up*dir:0,y:right?right*dir:0,acts:[...new Set(acts)]}
}
function move(i,input,dt){let p=s.p[i],x=clamp(Number(input.x)||0,-1,1),y=clamp(Number(input.y)||0,-1,1);const mag=len(x,y);if(mag){const m=Math.min(1,mag);x=x/mag*m;y=y/mag*m;p.dx=x/m;p.dy=y/m}p.cd=Math.max(0,p.cd-dt);p.dash=Math.max(0,p.dash-dt);
 const dash=input.acts?.includes('dash');if(dash&&p.cd===0){const A=chOf(p);p.dash=A.dashT;p.cd=A.dashCd;if(!mag){p.dx=i===0?1:-1;p.dy=0}fx(p.x,p.y,colors[i],10);beep(170,.05,'triangle')}
 const speed=(p.dash>0?850:340)*chOf(p).spd;if(p.dash>0&&!mag){x=p.dx;y=p.dy}
 p.x=clamp(p.x+x*speed*dt,i===0?L+24:MID+40,i===0?MID-40:R-24);p.y=clamp(p.y+y*speed*dt,T+26,B-26);
}
function shoot(i,type,aim=0){
 const p=s.p[i],d=s.d;if(d.owner!==i)return;if(type==='ultimate'&&p.e<99.99){if(i===side||mode==='local'){ann='ULTIMATE NO DISPONIBLE ('+Math.round(p.e)+'%)';annTime=.8;beep(120,.06,'square',.03)}return}
 const dir=i===0?1:-1;let speed=780,vy=clamp(aim,-1,1)*330,spin=0;
 if(type==='vertical'){speed=470;vy=(aim||((p.y>325)?-1:1))*850}
 if(type==='curve'){speed=700;vy=(aim||((p.y>325)?-1:1))*145;spin=(aim||((p.y>325)?-1:1))*840*chOf(p).curve}
 if(type==='ultimate'){p.e=0;speed=1260;vy=clamp(aim,-1,1)*510;spin=(aim||((p.y>325)?-1:1))*470}
 speed+=Math.min(190,s.rally*16);const boost=type==='straight'?STRAIGHT_BOOST*chOf(p).straight:1;
 d.x=p.x+dir*36;d.y=p.y;d.vx=dir*speed*DISC_SPEED*boost;d.vy=vy*DISC_SPEED*boost;d.spin=spin*DISC_SPEED*DISC_SPEED;d.owner=-1;d.last=i;d.type=type;d.hold=0;d.air=null;
 if(type==='volley'){
   // An intentional short lob, with a fixed landing spot inside the opposing half.
   const landX=MID+dir*118,landY=clamp(p.y+clamp(aim,-1,1)*145,T+30,B-30);
   const duration=clamp(Math.abs(landX-d.x)/330,1.1,1.5);
   d.air={age:0,duration,startX:d.x,startY:d.y,landX,landY};
   d.vx=(landX-d.x)/duration;d.vy=(landY-d.y)/duration;d.spin=0;
 }
 p.e=clamp(p.e+(type==='ultimate'?0:7*chOf(p).ult),0,100);s.rally++;trail=[];event(({straight:'TIRO RECTO',vertical:'TIRO VERTICAL',curve:'TIRO CON EFECTO',volley:'¡VOLEA CORTA!',ultimate:'¡ULTIMATE!'})[type],d.x,d.y,colors[i],type==='ultimate'?42:type==='volley'?23:12)
}
function goal(i,volley=false){
 const d=s.d,points=volley?1:Math.abs(d.y-325)<83?5:3;s.score[i]+=points;s.p[i].e=clamp(s.p[i].e+12*chOf(s.p[i]).ult,0,100);s.p[1-i].e=clamp(s.p[1-i].e+19*chOf(s.p[1-i]).ult,0,100);event('+'+points+(volley?' PUNTO · VOLEA':' PUNTOS · '+names[i]),d.x,d.y,colors[i],55);
 s.phase='goal';s.delay=1.7;d.owner=-1;d.vx=0;d.vy=0;d.air=null;s.serve=1-i;
 if(s.score[i]>=15){s.winner=i;s.phase='ended';s.delay=0;endGame()}
}
function ai(dt){
 const p=s.p[1],d=s.d;let tx=947,ty=325;let acts=[];
 if(d.owner===1){tx=905;ty=clamp(s.p[0].y+(s.p[0].y<325?115:-115),T+45,B-45);aiTimer-=dt;if(aiTimer<=0){const D=DIFF[level];acts.push(p.e>=100&&Math.random()<(level==='facil'?.4:1)?'ultimate':['straight','vertical','curve','volley'][Math.floor(Math.random()*4)]);aiTimer=D.hold}}
 else {const D=DIFF[level];aiTimer=rand(D.react[0],D.react[1])*(level==='dificil'?.6:1);if(d.type==='volley'&&d.air&&d.last===0){tx=d.air.landX;ty=d.air.landY;if(p.cd===0&&len(tx-p.x,ty-p.y)>160&&d.air.duration-d.air.age<.65&&Math.random()<DIFF[level].dash)acts.push('dash')}else if(d.vx>0){const t=clamp((p.x-d.x)/Math.max(1,d.vx),0,1.9);let y=d.y+d.vy*t+.5*d.spin*t*t;const range=B-T-24;let m=((y-(T+12))%(range*2)+range*2)%(range*2);ty=T+12+(m>range?2*range-m:m);if(d.event!==s.rally){d.event=s.rally;aiErr=rand(-1,1)*DIFF[level].err}ty=clamp(ty+aiErr,T+26,B-26);tx=clamp(d.x+130,800,1025);if(Math.abs(ty-p.y)>145&&d.x>780&&p.cd===0&&Math.random()<DIFF[level].dash)acts.push('dash')}}
 const mv=DIFF[level].move;return {x:Math.abs(tx-p.x)>15?Math.sign(tx-p.x)*.85*mv:0,y:Math.abs(ty-p.y)>13?Math.sign(ty-p.y)*mv:0,acts}
}
function volleyHeight(d,age=d.air?.age||0){
 if(!d.air)return 24;
 const t=clamp(age/d.air.duration,0,1);
 // Smooth parabolic flight, starts in the hand and finishes on the pavement.
 return 40*(1-t)+4*180*t*(1-t);
}
function catchDisc(p,target){
 const d=s.d;d.owner=target;d.hold=0;d.vx=0;d.vy=0;d.spin=0;d.air=null;p.e=clamp(p.e+18*chOf(p).ult,0,100);event('¡ATRAPADO! ',d.x,d.y,colors[target],14)
}
function simulate(dt){
 if(paused||s.phase==='ended')return;if(s.phase==='goal'){s.delay-=dt;if(s.delay<=0)resetServe(s.serve);return}
 s.clock+=dt;const a=getInput(0),b=mode==='practice'?ai(dt):mode==='local'?getInput(1):consumeRemote();
 [a,b].forEach((input,i)=>move(i,input,dt));
 const d=s.d;if(d.owner>=0){let i=d.owner,inp=i===0?a:b,p=s.p[i];d.x=p.x+(i===0?35:-35);d.y=p.y;d.hold+=dt;
 let shot=inp.acts?.includes('volley')?'volley':inp.acts?.find(x=>x!=='dash');if(shot)shoot(i,shot,inp.y);else if(d.hold>=3)shoot(i,'straight',inp.y);return}
 const steps=Math.max(1,Math.ceil(dt*len(d.vx,d.vy)/11)),sub=dt/steps;
 for(let j=0;j<steps;j++){
  if(d.air){
   const air=d.air;air.age=Math.min(air.duration,air.age+sub);
   const t=air.age/air.duration;d.x=air.startX+(air.landX-air.startX)*t;d.y=air.startY+(air.landY-air.startY)*t;
   const target=1-d.last,p=s.p[target],inOpposingHalf=d.last===0?d.x>=MID:d.x<=MID;
   // The rival can reach the descending disc (including the dash catch radius).
   if(inOpposingHalf&&volleyHeight(d)<=78&&len(d.x-p.x,d.y-p.y)<catchRadius(p)){catchDisc(p,target);break}
   if(t>=1){goal(d.last,true);break}
   continue
  }
  d.vy=clamp(d.vy+d.spin*sub,-1150*DISC_SPEED,1150*DISC_SPEED);d.spin*=Math.pow(.68,sub*DISC_SPEED);d.x+=d.vx*sub;d.y+=d.vy*sub;
  if(d.y<T+12||d.y>B-12){d.y=clamp(d.y,T+12,B-12);d.vy*=-1;d.spin*=-.72;event('REBOTE',d.x,d.y,'#b4d9f9',8)}
  const target=1-d.last,p=s.p[target];if(len(d.x-p.x,d.y-p.y)<catchRadius(p)){catchDisc(p,target);break}
  if(d.x<L-8){goal(1);break}if(d.x>R+8){goal(0);break}
 }
}
function consumeRemote(){let a=remoteInput||{};let acts=[];if(Date.now()-lastRemote>1100)return {x:0,y:0,acts};for(const item of a.actions||[]){if(item.seq>remoteActionSeq){acts.push(item.action);remoteActionSeq=Math.max(remoteActionSeq,item.seq)}}if(acts.includes('rematch')&&s.phase==='ended')resetMatch();return {x:a.x,y:a.y,acts}}
function resetMatch(){const keep=[s.p[0].ch,s.p[1].ch],tk=s.track;s=initial();s.p[0].ch=keep[0];s.p[1].ch=keep[1];s.track=tk;s.phase='playing';motion.forEach(m=>m.fresh=true);trail=[];paused=false;$('endOverlay').hidden=true;ann='¡REVANCHA!';annTime=1.5}
function endGame(){if(mode==='practice'){const st=loadStats(),k=level;st[k]=st[k]||{w:0,l:0};st[k][s.winner===0?'w':'l']++;saveStats(st);$('endTitle').textContent=(s.winner===0?'¡VICTORIA!':'DERROTA')+' · IA '+DIFF[level].name}else $('endTitle').textContent='FIN DE PARTIDA';$('winner').textContent=names[s.winner]+' GANA';$('winner').style.color=colors[s.winner];$('endScore').textContent=s.score[0]+' : '+s.score[1];$('endOverlay').hidden=false;$('endScore').textContent+=mode==='practice'?'  ·  Récord: '+(loadStats()[level]?.w||0)+'V / '+(loadStats()[level]?.l||0)+'D':'';$('rematch').textContent='REVANCHA'}
function status(t,ok){$('connection').textContent=t;$('statusDot').classList.toggle('online',ok)}
function updateUI(){for(let i=0;i<2;i++){$('score'+i).textContent=String(s.score[i]).padStart(2,'0');$('energy'+i).style.width=s.p[i].e+'%';$('charge'+i).textContent=Math.round(s.p[i].e)+'%'}$('rally').textContent='INTERCAMBIO '+s.rally;$('shot').textContent=mode==='menu'?'DISCO LISTO':s.d.owner>=0?'POSESIÓN '+names[s.d.owner]:s.d.type==='ultimate'?'ULTIMATE':s.d.type==='curve'?'EFECTO':s.d.type==='vertical'?'VERTICAL':s.d.type==='volley'?'VOLEA · CAÍDA':'DISCO EN JUEGO';
 $('gameStatus').textContent=mode==='menu'?'LISTO PARA JUGAR':paused?'PAUSA':s.phase==='ended'?'PARTIDA FINALIZADA':s.phase==='goal'?'PUNTO':s.d.owner>=0?'SAQUE · '+names[s.d.owner]:'EN JUEGO';$('roundStatus').textContent='PRIMERO A 15 PUNTOS'}
function line(x1,y1,x2,y2,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function rect(x,y,w,h,r=0){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function fillRect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function circle(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function ring(x,y,r,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke()}
function glow(c,blur=20){ctx.shadowColor=c;ctx.shadowBlur=blur}
function label(t,x,y,size,c,align='center',weight=800){ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(t,x,y)}
// Fixed world physics, player-relative 2.5D projection. Camera never changes the match state.
const INK='#242335',CREAM='#fff2d6';
// Inner edges of the illustrated concrete court, in the native 1672×941 image.
const COURT={farLeft:[396,192],farRight:[1283,192],nearRight:[1658,801],nearLeft:[14,801]};
function cameraSide(){return mode==='online'||mode==='waiting'?side:0}
// Exact planar homography: the projected world shares all four corners and
// straight vanishing edges with the painted street-court floor.
function fitCourt(c){
 const [x0,y0]=c.farLeft,[x1,y1]=c.farRight,[x2,y2]=c.nearRight,[x3,y3]=c.nearLeft;
 const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
 const det=dx1*dy2-dx2*dy1;
 const g=Math.abs(det)<.001?0:(dx3*dy2-dx2*dy3)/det,h=Math.abs(det)<.001?0:(dx1*dy3-dx3*dy1)/det;
 return {a:x1-x0+g*x1,b:x3-x0+h*x3,c:x0,d:y1-y0+g*y1,e:y3-y0+h*y3,f:y0,g,h}
}
let HOM=fitCourt(COURT);
function ground(t,u){const {a,b,c,d,e,f,g,h}=HOM,k=1+g*u+h*t;return [(a*u+b*t+c)/k,(d*u+e*t+f)/k]}
function project(x,y,view=cameraSide()){
 const t=clamp(view===0?(R-x)/(R-L):(x-L)/(R-L),-.025,1.025);
 const u=clamp((view===0?y-T:B-y)/(B-T),-.14,1.14);
 const [sx,sy]=ground(t,u),a=ground(t,0),b=ground(t,1),near=ground(1,0),nearR=ground(1,1);
 const scale=clamp(1.37*len(b[0]-a[0],b[1]-a[1])/len(nearR[0]-near[0],nearR[1]-near[1]),.5,1.48);
 return {x:sx,y:sy,scale,depth:t}
}
function path(c,points,fill,stroke,width=2){
 c.beginPath();c.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.lineJoin='round';c.stroke()}
}
function pline(c,a,b,col,width=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.stroke()}
function fieldPoly(c,t1,u1,t2,u2,fill,stroke,width=2){path(c,[ground(t1,u1),ground(t1,u2),ground(t2,u2),ground(t2,u1)],fill,stroke,width)}
function strokeField(c,t1,u1,t2,u2,col,width=2){pline(c,ground(t1,u1),ground(t2,u2),col,width)}
const bg=document.createElement('canvas');bg.width=W;bg.height=H;
let backdrop=new Image(),artReady=false,curTrack=-1;const trackImgs={};
function setTrack(t){t=(t>=0&&t<TRACKS.length)?t:0;curTrack=t;{const C=TRACKS[t];HOM=fitCourt(C.fl?{...COURT,farLeft:C.fl,farRight:C.fr,...(C.nl?{nearLeft:C.nl,nearRight:C.nr}:{})}:COURT)}const src=TRACKS[t].src;let im=trackImgs[src];if(!im){im=new Image();im.src=src;trackImgs[src]=im}backdrop=im;artReady=im.complete&&im.naturalWidth>0;if(!artReady)im.addEventListener('load',()=>{if(backdrop===im){artReady=true;paintCourt(cachedView)}},{once:true});const lab=$('arenaName');if(lab)lab.textContent=TRACKS[t].name.toUpperCase();paintCourt(cachedView<0?0:cachedView)}
let cachedView=0;
function rng(seed){let n=seed;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}}
function fallbackArt(c){
 const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#efaa87');sky.addColorStop(.28,'#ffe0b0');sky.addColorStop(.65,'#859ca7');sky.addColorStop(1,'#515967');c.fillStyle=sky;c.fillRect(0,0,W,H);
 c.fillStyle='#ffe3b1';c.beginPath();c.arc(886,126,69,0,Math.PI*2);c.fill();
 const r=rng(33);
 // Inked, perspective-framed neighborhood apartment blocks.
 for(const side of [0,1]){for(let i=0;i<5;i++){let x=side===0?-90+i*95:W+90-i*95, y=16+i*25+r()*46,w=100,h=280-i*13;
  let left=side===0?x:x-w;path(c,[[left,y],[left+w,y+15],[left+w,y+h],[left,y+h+16]],['#ce8e7c','#785e6c','#e4bc94','#a796a2','#b77f70'][i],INK,3);
  for(let yy=y+28;yy<y+h-22;yy+=35){for(let xx=left+10;xx<left+w-18;xx+=26){c.fillStyle='#454855';c.fillRect(xx,yy,17,20);c.fillStyle='#e7c4a0';c.fillRect(xx+2,yy+2,6,9);pline(c,[xx-3,yy+22],[xx+20,yy+22],INK,2)}}
 }}
 c.fillStyle='#737d7c';c.fillRect(0,290,W,H-290);
 for(let i=0;i<14;i++){const a=i/13;pline(c,[600+(a-.5)*230,210],[a*W,830],'#4c505c',2)}
 path(c,[[0,375],[438,208],[438,248],[0,550]],'#87816c',INK,2);
 path(c,[[1200,375],[762,208],[762,248],[1200,550]],'#87816c',INK,2);
}
function paintCourt(view=0){
 cachedView=view;const c=bg.getContext('2d');c.clearRect(0,0,W,H);
 if(artReady){c.drawImage(backdrop,0,0,W,H);if(TRACKS[curTrack]?.night){c.save();c.globalCompositeOperation='multiply';c.fillStyle='#56679f';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';const g=c.createRadialGradient(W/2,H*.62,80,W/2,H*.62,W*.6);g.addColorStop(0,'#ffe6a833');g.addColorStop(1,'#0a0c2a66');c.fillStyle=g;c.fillRect(0,0,W,H);for(const [lx,ly] of [[300,120],[1370,120],[836,70]]){const lg=c.createRadialGradient(lx,ly,0,lx,ly,260);lg.addColorStop(0,'#fff3c455');lg.addColorStop(1,'#fff3c400');c.fillStyle=lg;c.fillRect(lx-260,ly-260,520,520)}c.restore()}}
 else{c.save();c.scale(W/1200,H/830);fallbackArt(c);c.restore()}
 // The illustration already includes the physical walls and pavement. Draw
 // only aligned game markings—no floating, separate court or synthetic rails.
 const nearCol=colors[view],farCol=colors[1-view];
 if(!artReady)fieldPoly(c,0,0,1,1,'#78918e',INK,5);
 fieldPoly(c,0,0,.50,1,farCol+'09');
 fieldPoly(c,.50,0,1,1,nearCol+'09');
 c.save();path(c,[ground(0,0),ground(0,1),ground(1,1),ground(1,0)],null);c.clip();
 // Chalk lines and center circle are all projected onto the very same plane.
 fieldPoly(c,.018,.012,.982,.988,null,'#fff5d5cc',3.3);
 strokeField(c,.5,.006,.5,.994,'#fff5d5d9',4);
 for(const t of [.20,.80])strokeField(c,t,.025,t,.975,'#fff5d577',2.2);
 for(const r of [1,1.09]){
   const points=[];for(let i=0;i<64;i++){const a=i/64*Math.PI*2;points.push(ground(.5+Math.sin(a)*84/(R-L)*r,.5+Math.cos(a)*84/(B-T)*r))}
   path(c,points,null,r===1?'#fff5d5bb':'#fff5d53d',r===1?4:2);
 }
 let center=ground(.5,.5);c.save();c.translate(...center);c.font='italic 1000 43px Arial';c.fillStyle='#fff0cd69';c.textAlign='center';c.fillText('ND',0,13);c.restore();
 // 3 / 5 / 3 end zones. Zone widths match the scoring collision exactly.
 for(const [t0,t1,col] of [[0,.047,farCol],[.953,1,nearCol]]){
  for(const [u1,u2,pts] of [[0,.3203,3],[.3203,.6797,5],[.6797,1,3]]){
    fieldPoly(c,t0,u1,t1,u2,col+(pts===5?'d2':'8a'),'#292331a0',1.8);
    const mid=ground((t0+t1)/2,(u1+u2)/2);c.save();c.font='italic 900 '+(t0>.5?'26':'19')+'px Arial';c.textAlign='center';c.lineWidth=4;c.strokeStyle=INK;c.strokeText(pts,mid[0],mid[1]+7);c.fillStyle=CREAM;c.fillText(pts,mid[0],mid[1]+7);c.restore()
  }
 }
 c.restore();
 // Collision lines are located directly at the foot of the drawn walls.
 for(const u of [0,1]){pline(c,ground(0,u),ground(1,u),'#2d2935bb',5);pline(c,ground(0,u),ground(1,u),'#f8e6baa8',2)}
 for(const [t,col] of [[0,farCol],[1,nearCol]]){pline(c,ground(t,0),ground(t,1),INK,4);pline(c,ground(t,0),ground(t,1),col,3)}
}
setTrack(myTrack);
const motion=[{x:0,y:0,walk:0,attack:0,catch:0,fresh:true},{x:0,y:0,walk:0,attack:0,catch:0,fresh:true}];
let animatedEvent=-1,impact={t:0,kind:'',i:0};
function animeMotion(dt){
 if(s.event!==animatedEvent){
  animatedEvent=s.event;
  const msg=s.message||'';
  if(msg.startsWith('TIRO')||msg.includes('ULTIMATE')||msg.includes('VOLEA')&&!msg.includes('PUNTO')){motion[s.d.last].attack=.44;impact={t:msg.includes('ULTIMATE')?.72:.24,kind:msg.includes('ULTIMATE')?'ultimate':'throw',i:s.d.last}}
  else if(msg.includes('ATRAPADO')&&s.d.owner>=0){motion[s.d.owner].catch=.32}
  else if(msg.includes('PUNTO')){impact={t:.85,kind:'goal',i:s.d.last};shake=9}
  else if(msg==='REBOTE'){impact={t:.18,kind:'bounce',i:s.d.last}}
 }
 for(let i=0;i<2;i++){const p=s.p[i],a=motion[i];const speed=a.fresh?0:len(p.x-a.x,p.y-a.y)/Math.max(dt,.001);a.fresh=false;a.walk+=dt*(speed>20?17:4);a.speed=Math.min(1,speed/220);a.x=p.x;a.y=p.y;a.attack=Math.max(0,a.attack-dt);a.catch=Math.max(0,a.catch-dt)}
 impact.t=Math.max(0,impact.t-dt)
}
function shape(points,fill,stroke=INK,width=2.3){path(ctx,points,fill,stroke,width)}
function limb(a,b,c,thickness,color,shadow){
 ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.strokeStyle=INK;ctx.lineWidth=thickness+4;ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.stroke();
 ctx.beginPath();ctx.moveTo(b[0]+2,b[1]+2);ctx.lineTo(c[0]+1,c[1]);ctx.strokeStyle=shadow;ctx.lineWidth=thickness*.42;ctx.stroke()
}
function oval(x,y,rx,ry,fill,stroke=null,w=1){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}}
function outlinedText(text,x,y,size,fill=CREAM,align='center',outline=INK,width=5,italic=true){
 ctx.font=(italic?'italic ':'')+'900 '+size+'px Arial, sans-serif';ctx.textAlign=align;ctx.lineJoin='round';ctx.strokeStyle=outline;ctx.lineWidth=width;ctx.strokeText(text,x,y);ctx.fillStyle=fill;ctx.fillText(text,x,y)
}
function drawCatchArea(p,i){
 const radius=catchRadius(p),view=cameraSide(),pts=[];
 for(let k=0;k<64;k++){const a=k/64*Math.PI*2;const q=project(clamp(p.x+Math.cos(a)*radius,L,R),clamp(p.y+Math.sin(a)*radius,T,B),view);pts.push([q.x,q.y])}
 const own=i===view,nearDisc=s.d.owner<0&&s.d.last!==i&&len(s.d.x-p.x,s.d.y-p.y)<radius*1.7;
 ctx.save();ctx.globalAlpha=nearDisc?.8:(own?.46:.23);ctx.setLineDash(nearDisc?[]:[7,7]);
 path(ctx,pts,nearDisc?colors[i]+'27':null,colors[i],nearDisc?3:2);ctx.restore()
}
// Each original anime athlete has ten illustrated poses, front and back.
const baseSprites=Array.from({length:2},(_,i)=>Array.from({length:10},(_,j)=>{
 const im=new Image();im.src='athlete-'+i+'-'+j+'.webp';return im
}));
const tinted={};
function tint(im,hue){const k=im.src+'|'+hue;if(tinted[k])return tinted[k];if(!(im.complete&&im.naturalWidth))return im;const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
 try{const d=x.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){if(p[i+3]<8)continue;const r=p[i]/255,g=p[i+1]/255,b=p[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dl=mx-mn;if(dl<.12)continue;const sat=dl/(1-Math.abs(2*l-1)||1);let h=mx===r?((g-b)/dl)%6:mx===g?(b-r)/dl+2:(r-g)/dl+4;h*=60;if(h<0)h+=360;
  // Solo la ropa azul/cian (no la piel ni el pelo castaño)
  if(h<150||h>290||sat<.18)continue;h=(h+hue+360)%360;const C=(1-Math.abs(2*l-1))*sat,X=C*(1-Math.abs((h/60)%2-1)),m=l-C/2;let R,G,B;const q=Math.floor(h/60);[R,G,B]=q===0?[C,X,0]:q===1?[X,C,0]:q===2?[0,C,X]:q===3?[0,X,C]:q===4?[X,0,C]:[C,0,X];p[i]=(R+m)*255;p[i+1]=(G+m)*255;p[i+2]=(B+m)*255}x.putImageData(d,0,0)}catch{}
 c.naturalWidth=c.width;c.naturalHeight=c.height;c.complete=true;tinted[k]=c;return c}
function charSprite(ch,j){const C=CH[ch]||CH[0],im=baseSprites[C.base][j];return C.hue?tint(im,C.hue):im}
function spriteReady(im){return im.complete&&im.naturalWidth>0}
function athlete(p,i){
 const near=i===cameraSide(),color=colors[i],sh=project(p.x,p.y),a=motion[i],u=sh.scale;
 const screenDir=cameraSide()===0?1:-1,drift=p.dy*screenDir,has=s.d.owner===i;
 const moving=a.speed>.14,throwing=a.attack>0,catching=a.catch>0;
 const cycle=Math.sin(a.walk),tempo=Math.sin(a.walk*2);
 const base=near?0:3,pose=throwing?2:catching?3:p.dash>0?4:moving?(Math.abs(cycle)>.26?1:0):0;
 const frameIndex=pose===3?(near?6:8):pose===4?(near?7:9):base+pose;
 const ch=chOf(p),chi=CH.indexOf(ch),im=charSprite(chi,frameIndex),idle=charSprite(chi,base);
 const draw=spriteReady(im)?im:spriteReady(idle)?idle:null;
 const pulse=throwing?Math.sin(a.attack/.44*Math.PI):catching?Math.sin(a.catch/.32*Math.PI):0;
 const flip=moving&&(pose===1||pose===4)?(Math.abs(drift)>.1?(drift<0?-1:1):(cycle<0?-1:1)):1;
 const bob=moving?Math.abs(tempo)*4:Math.sin(a.walk)*1.1;
 ctx.save();ctx.translate(sh.x,sh.y);ctx.scale(u,u);
 oval(4,4,36,13,'#302c385e');oval(0,1,29,8,'#241e3440');
 ctx.save();ctx.scale(1,.38);ring(0,0,34,near?color:'#fce7bcaa',2.5);
 if(has){ring(0,0,41,CREAM,1.5);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,40,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-s.d.hold/3));ctx.stroke()}ctx.restore();
 function drawPose(image,alpha=1,dx=0,dy=0){
  if(!image)return;const h=pose===2?140:pose===3?139:pose===4?148:pose===1?150:154,w=h*image.naturalWidth/image.naturalHeight;
  ctx.save();ctx.globalAlpha*=alpha;ctx.translate(dx,dy);ctx.scale(flip,1);
  ctx.drawImage(image,-w/2,-h,w,h);ctx.restore()
 }
 if(p.dash>0&&draw){
  for(let n=4;n>0;n--){const alpha=.23*(1-n/5),dx=-p.dy*screenDir*n*20,dy=p.dx*screenDir*n*12;drawPose(draw,alpha,dx,dy)}
  for(let n=0;n<6;n++){const dx=rand(-55,55),dy=rand(-90,-10);line(dx,dy,dx-drift*55,dy+p.dx*screenDir*38,color,2)}
 }
 if(p.e>=100){
  ctx.save();glow(color,18);for(let n=0;n<5;n++){const phase=performance.now()/200+n*1.27;const x=Math.cos(phase)*46,y=-80+Math.sin(phase*1.3)*57;line(x,y,x+Math.sin(phase)*14,y-20,'#fff0ab',2)}ctx.restore()
 }
 if(draw){
  ctx.translate(drift*a.speed*4,-bob);
  ctx.rotate(drift*a.speed*.045+(throwing?pulse*.035:0));
  ctx.scale(1+pulse*.035,1-pulse*.025);
  if(throwing&&a.attack>.27){
   ctx.save();ctx.globalAlpha=.72;ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=8;
   ctx.beginPath();ctx.ellipse(6,-85,63,29,-.28,Math.PI*.85,Math.PI*1.85);ctx.stroke();
   ctx.strokeStyle=CREAM;ctx.lineWidth=2;ctx.stroke();ctx.restore()
  }
  drawPose(draw);
 }else{
  // Loading silhouette only; the rendered match uses the illustrated sprite.
  oval(0,-95,17,19,color,INK,2);oval(0,-57,24,31,color,INK,2);
  line(-12,-32,-21,0,INK,11);line(12,-32,21,0,INK,11)
 }
 if(catching){ctx.save();ctx.globalAlpha=a.catch/.32;for(let j=0;j<7;j++){const v=j/7*Math.PI*2;line(Math.cos(v)*31,-68+Math.sin(v)*25,Math.cos(v)*51,-68+Math.sin(v)*40,CREAM,2)}ctx.restore()}
 ctx.restore();
 const tag=near?(mode==='local'?'P1':'TÚ'):(mode==='practice'||mode==='menu'?'IA':mode==='local'?'P2':'RIVAL');
 outlinedText(names[i]+' · '+tag,sh.x,sh.y+20*u,Math.max(14,15*u),near?color:CREAM,'center',INK,4,false)
}
function drawVolleyLanding(d){
 if(!d.air||d.owner>=0||s.phase!=='playing')return;
 const {landX,landY,age,duration}=d.air,progress=clamp(age/duration,0,1),col='#ffe0a0';
 const pts=[];for(let j=0;j<48;j++){const a=j/48*Math.PI*2,q=project(landX+Math.cos(a)*25,landY+Math.sin(a)*25);pts.push([q.x,q.y])}
 ctx.save();ctx.globalAlpha=.65+.22*Math.sin(progress*Math.PI*6);
 ctx.setLineDash([6,5]);path(ctx,pts,'#ffb74b25',col,3);ctx.setLineDash([]);
 const q=project(landX,landY);outlinedText('CAÍDA',q.x,q.y-10,15*q.scale,col,'center',INK,3,false);
 const start=-Math.PI/2;ctx.strokeStyle=col;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(q.x,q.y,18*q.scale,7*q.scale,0,start,start+2*Math.PI*progress);ctx.stroke();ctx.restore()
}
function discPoint(d){
 if(d.owner>=0){const p=project(s.p[d.owner].x,s.p[d.owner].y);return {x:p.x+36*p.scale,y:p.y-85*p.scale,scale:p.scale,groundX:p.x+36*p.scale,groundY:p.y}}
 const p=project(d.x,d.y);return {x:p.x,y:p.y-(d.air?volleyHeight(d):d.type==='volley'&&s.phase==='goal'?0:24)*p.scale,scale:p.scale,groundX:p.x,groundY:p.y}
}
function updateTrail(d){
 if(d.owner>=0||s.phase!=='playing'){trail=[];return}const p=discPoint(d);const last=trail[trail.length-1];if(!last||len(last.x-p.x,last.y-p.y)>2)trail.push(p);if(trail.length>20)trail.shift()
}
function drawDisc(d){
 const p=discPoint(d),col=d.type==='ultimate'?'#ffde72':colors[d.last]||CREAM,sc=p.scale;
 oval(p.groundX,p.groundY,13*sc,5*sc,'#352f3955');
 if(d.owner<0&&trail.length>1){
  ctx.save();ctx.lineCap='round';
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],f=i/trail.length;ctx.globalAlpha=f*.74;
    const w=(d.type==='ultimate'?21:11)*f*sc;
    line(a.x,a.y,b.x,b.y,INK,w+3);line(a.x,a.y,b.x,b.y,col,w);line(a.x,a.y,b.x,b.y,CREAM,Math.max(1,w*.26))
    if(i%3===0&&d.type!=='serve')line(a.x-10*f,a.y+7*f,b.x-10*f,b.y+7*f,col,1.5)
  }ctx.restore()
 }
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(sc,sc);ctx.rotate(d.owner<0?Math.atan2(d.vx*.12,d.vy*.5)*.12:0);
 if(d.type==='ultimate'&&d.owner<0){const spin=performance.now()/75;for(let i=0;i<6;i++){let angle=i*Math.PI/3+spin;line(Math.cos(angle)*15,Math.sin(angle)*9,Math.cos(angle)*26,Math.sin(angle)*16,CREAM,2.4)}}
 oval(0,2,14,7,INK,INK,2);oval(0,-1,14,7,col,INK,2.5);oval(0,-2,9,4,CREAM,INK,1.2);oval(0,-2,4,2,'#30354c');
 ctx.restore()
}
function drawParticles(dt){
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.t-=dt;if(p.t<=0){particles.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;const q=project(p.x,p.y);ctx.globalAlpha=p.t/p.max;const y=q.y-25*q.scale;shape([[q.x-p.r,y],[q.x,y-p.r*1.6],[q.x+p.r,y],[q.x,y+p.r]],p.c,INK,.7);ctx.globalAlpha=1}
}
function comicFx(){
 const powerful=impact.kind==='ultimate'||impact.kind==='goal';if(impact.t<=0)return;const d=discPoint(s.d),color=impact.kind==='ultimate'?'#ffdf79':colors[impact.i]||CREAM;
 const strength=powerful?Math.min(1,impact.t*3):Math.min(.9,impact.t*4);
 ctx.save();ctx.globalAlpha=strength*.82;
 const random=rng(276+s.event);
 if(powerful){
  // Jagged cinematic speed-line framing, kept around the edges of the screen.
  for(let i=0;i<38;i++){const q=i/38*Math.PI*2;const ex=W/2+Math.cos(q)*W*.72,ey=H/2+Math.sin(q)*H*.73;const ix=W/2+Math.cos(q)*(W*.42+random()*70),iy=H/2+Math.sin(q)*(H*.37+random()*70);shape([[ex-5,ey-5],[ex+7,ey+8],[ix,iy]],i%4===0?color:CREAM,null)}
 }
 for(let i=0;i<(powerful?14:7);i++){const angle=i/14*Math.PI*2+random()*.23;const inner=(powerful?31:12)*d.scale,outer=(powerful?100+random()*45:30+random()*20)*d.scale;line(d.x+Math.cos(angle)*inner,d.y+Math.sin(angle)*inner,d.x+Math.cos(angle)*outer,d.y+Math.sin(angle)*outer,CREAM,powerful?3:2)}
 if(impact.kind==='bounce'){ring(d.x,d.y,23*(1-impact.t/.18)+10,CREAM,3)}
 if(impact.kind==='ultimate'){ctx.globalAlpha=Math.min(.83,strength);ring(d.x,d.y,34+(.72-impact.t)*70,color,5);ring(d.x,d.y,52+(.72-impact.t)*80,CREAM,2)}
 ctx.restore()
}
function mangaBanner(text){
 const large=text.includes('ULTIMATE')||text.includes('PUNTO')||text.includes('JUGAR')||text.includes('REVANCHA')||text.includes('DESCONECTADO')||text.includes('PAUSAR')||text.includes('VELOCIDAD');
 const fade=Math.min(1,annTime*4);
 if(!large){
  // Avisos pequeños (rebote, atrapado, tiros): discretos, abajo a la derecha y semitransparentes.
  ctx.save();ctx.globalAlpha=fade*.62;const font=17;ctx.font='italic 900 '+font+'px Arial, sans-serif';
  const w=ctx.measureText(text).width+28,x=W*.965-w,y=H*.885;
  shape([[x,y-14],[x+w,y-16],[x+w+6,y+12],[x-4,y+14]],'#1f1c2bcc',null);
  outlinedText(text,x+14,y+6,font,CREAM,'left',INK,3,true);ctx.restore();return
 }
 const font=30,color=text.includes('ULTIMATE')?'#ffd66c':text.includes('PUNTO')?'#fff0c8':CREAM;
 ctx.save();ctx.globalAlpha=fade*.86;ctx.translate(W/2,H*.16);ctx.rotate(-.03);
 const span=Math.min(520,Math.max(200,text.length*font*.6+44)),half=span/2,h=50;
 shape([[-half+7,-h/2+8],[half+2,-h/2+6],[half+11,h/2+8],[-half-2,h/2+9]],'#211d30aa',null);
 shape([[-half,-h/2],[half-9,-h/2-3],[half+8,h/2-3],[-half-13,h/2+2]],'#efe2c7dd',INK,3);
 outlinedText(text,0,font*.32,font,'#322536','center','#f5e8cf',1,true);
 ctx.restore()
}
function render(dt){
 applyChars();const view=cameraSide();if(cachedView!==view)paintCourt(view);animeMotion(dt);
 ctx.clearRect(0,0,W,H);ctx.save();
 if(shake>0){ctx.translate(rand(-shake,shake),rand(-shake,shake));shake=Math.max(0,shake-40*dt)}
 ctx.drawImage(bg,0,0);drawVolleyLanding(s.d);updateTrail(s.d);for(let i=0;i<2;i++)drawCatchArea(s.p[i],i);
 // Depth-sort the actual positions, including disc. Draw distant figures first.
 const objects=s.p.map((p,i)=>({depth:project(p.x,p.y).depth,draw:()=>athlete(p,i)}));
 objects.push({depth:s.d.owner>=0?project(s.p[s.d.owner].x,s.p[s.d.owner].y).depth+.002:project(s.d.x,s.d.y).depth,draw:()=>drawDisc(s.d)});
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 drawParticles(dt);comicFx();
 if(flash>0){fillRect(0,0,W,H,'rgba(255,235,197,'+flash+')');flash=Math.max(0,flash-dt)}
 if(mode!=='menu'&&mode!=='waiting'&&annTime>0){annTime-=dt;mangaBanner(ann)}
 if(paused){fillRect(0,0,W,H,'#30243ba6');outlinedText('PAUSA',W/2,H/2,62);outlinedText('Pulsa pausa para continuar',W/2,H/2+38,21,CREAM,'center',INK,3,false)}
 ctx.restore()
}

// Room signalling + state relay. Direct WebRTC when available; HTTPS polling remains functional when it is blocked.
// ONLINE: canal en tiempo real de la plataforma (room). Cada sala es un room con nombre.
// El anfitrión simula la partida y publica el estado en su presence; el invitado publica sus controles.
let roomApi=null,roomApiTried=false,netRoom=null,otherPeer=null,lastOtherUpdate=0,lastNet=0,roomUnsubs=[];
function closeRTC(){}
async function getRoomApi(){if(roomApi||roomApiTried)return roomApi;roomApiTried=true;try{roomApi=await Promise.race([window.claude?.use?.('room'),new Promise(r=>setTimeout(()=>r(null),15000))])||null}catch{roomApi=null}if(!roomApi)roomApiTried=false;return roomApi}
function makeCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<6;i++)c+=a[Math.floor(Math.random()*a.length)];return c}
function inviteUrl(code){const u=new URL(location.href);u.hash='sala-'+code.toLowerCase();return u.href}
function remoteJoined(){if(peer&&mode==='online')return;peer=true;status('ONLINE · CONECTADO',true);if(mode==='waiting')showLobby()}
function remoteGone(){meReady=false;rivalReady=false;rivalCh=null;const lb=$('roomLobby');if(lb)lb.hidden=true;peer=false;remoteInput={};remoteActionSeq=0;status('RIVAL DESCONECTADO',false);if(mode==='online'){ann='RIVAL DESCONECTADO';annTime=2;paused=false}if(mode==='online'){mode='waiting';s=initial();remoteState=null;$('endOverlay').hidden=true;$('menu').hidden=false;$('lobbyHome').hidden=true;$('roomWait').hidden=false;$('waitingText').textContent=side===0?'Tu rival se ha ido. Esperando a que vuelva…':'El anfitrión se ha ido.'}}
function handleRemote(pr){if(!pr||typeof pr!=='object')return;if(side===1&&pr.lb&&typeof pr.lb==='object'){const L=pr.lb;if(typeof L.ch==='number'&&L.ch>=0&&L.ch<CH.length)rivalCh=L.ch;rivalReady=!!L.rd;if(typeof L.sv==='number'&&L.sv>=0&&L.sv<=100){rivalSpeed=Math.round(L.sv);discLevel=Math.round((mySpeed+rivalSpeed)/2);DISC_SPEED=speedOf(discLevel)}renderLobby()}if(side===1&&typeof pr.sp==='number'){const v=clamp(Math.round(pr.sp),0,100);if(v!==discLevel){discLevel=v;DISC_SPEED=speedOf(v);$('roomSpeed').textContent='';ann='VELOCIDAD MEDIA: '+v+' (TÚ '+mySpeed+')';annTime=2.2}}if(side===0&&pr.r==='g'&&pr.in)acceptInput(pr.in);else if(side===1&&pr.r==='h'&&pr.st)acceptState(pr.st)}
function onRoomPeers(){if(!netRoom)return;const others=netRoom.peers().filter(p=>!p.sameTab&&p.kind==='viewer'&&p.presence&&(p.presence.r==='h'||p.presence.r==='g'));
 const want=side===0?'g':'h';const o=others.find(p=>p.presence.r===want)||null;
 if(o&&!otherPeer){otherPeer=o.peer;remoteJoined()}
 else if(!o&&otherPeer){otherPeer=null;remoteGone()}
}function readRemote(){if(!netRoom||!otherPeer)return;const o=netRoom.peers().find(p=>p.peer===otherPeer);if(!o||o.updatedAt===lastOtherUpdate)return;lastOtherUpdate=o.updatedAt;handleRemote(o.presence)}
function netMsg(){if(side===0)return {r:'h',code:room.code,sp:discLevel,lb:{ch:myChar,sv:mySpeed,rd:meReady},st:mode==='online'?JSON.parse(JSON.stringify(packet(),(k,v)=>typeof v==='number'?Math.round(v*100)/100:v)):null};return {r:'g',code:room.code,in:mode==='online'||mode==='waiting'?packet():null}}
function sendNet(now){if(!room||now-lastNet<33)return;if(netRoom){lastNet=now;netRoom.presence(netMsg()).catch(()=>{})}else if(pConn&&pConn.open){lastNet=now;try{pConn.send(netMsg())}catch{}}else if(mqs.length&&now-lastNet>=50){lastNet=now;mqSend(netMsg())}}
// ---- PeerJS: online sin cuenta, solo con el código (conexión directa entre navegadores) ----
let pPeer=null,pConn=null,pAttempt=null,meReady=false,rivalReady=false,rivalCh=null;
let mqs=[],mqCode=null,mqLast=0,mqJoined=false,mqHostSeen=false;
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const MQT=(code,k)=>'netlifedisc/v2/'+code.toLowerCase()+'/'+k;
function mqStart(code,asSide){if(!window.mqtt)return Promise.resolve(false);mqCode=code;mqLast=0;mqJoined=false;mqHostSeen=false;
 return new Promise(res=>{let ok=0,done=0,resolved=false;const fin=()=>{done++;if(!resolved&&(ok>0||done===BROKERS.length)){resolved=true;res(ok>0)}};
  BROKERS.forEach(url=>{let settled=false;try{const c=mqtt.connect(url,{clean:true,connectTimeout:7000,reconnectPeriod:2000,keepalive:20});
   const t=setTimeout(()=>{if(!settled){settled=true;try{c.end(true)}catch{}fin()}},8000);
   c.on('connect',()=>{if(settled)return;settled=true;clearTimeout(t);ok++;mqs.push(c);
    c.subscribe([MQT(code,asSide===0?'g':'h'),MQT(code,'host')]);
    if(asSide===0)c.publish(MQT(code,'host'),JSON.stringify({alive:1,t:Date.now()}),{retain:true});fin()});
   c.on('message',(topic,buf)=>{let d;try{d=JSON.parse(buf.toString())}catch{return}
    if(topic.endsWith('/host')){if(d&&d.alive)mqHostSeen=true;return}
    mqLast=Date.now();if(!mqJoined&&!(pConn&&pConn.open)){mqJoined=true;remoteJoined()}if(!(pConn&&pConn.open))handleRemote(d)});
   c.on('error',()=>{})}catch{if(!settled){settled=true;fin()}}})})}
function mqSend(msg){if(!mqs.length)return;const topic=MQT(mqCode,side===0?'h':'g'),payload=JSON.stringify(msg);for(const c of mqs){try{if(c.connected)c.publish(topic,payload,{qos:0})}catch{}}}
function mqStop(){for(const c of mqs){try{if(side===0&&mqCode)c.publish(MQT(mqCode,'host'),'',{retain:true});c.end(true)}catch{}}mqs=[];mqCode=null;mqJoined=false}
function mqWatch(){if(mqJoined&&!(pConn&&pConn.open)&&mqLast&&Date.now()-mqLast>5000){mqJoined=false;remoteGone()}}
const PEER_PREFIX='neonrift-v1-';
function peerOpts(){const q=new URLSearchParams(location.search);const h=q.get('peerhost');return h?{host:h,port:+(q.get('peerport')||9000),path:q.get('peerpath')||'/',secure:q.get('peersecure')==='1',debug:0}:{debug:0}}
function bindConn(c){c.on('data',d=>handleRemote(d));c.on('close',()=>{if(pConn===c){pConn=null;remoteGone()}});c.on('error',()=>{})}
function peerJoin(code,asSide){return new Promise((resolve,reject)=>{let done=false;const fail=m=>{if(done)return;done=true;try{p.destroy()}catch{}reject(Error(m))};
 const p=pAttempt=asSide===0?new Peer(PEER_PREFIX+code.toLowerCase(),peerOpts()):new Peer(peerOpts());
 const timer=setTimeout(()=>fail('No se pudo conectar. Revisa tu internet o el código.'),15000);
 p.on('error',e=>{if(e.type==='unavailable-id')return fail('CODE_TAKEN');if(e.type==='peer-unavailable'){if(!done)return fail('No existe ninguna sala con ese código.');$('waitingText').textContent='La sala ya no existe.';return}if(!done)fail('Error de conexión ('+e.type+').')});
 p.on('disconnected',()=>{try{if(!p.destroyed)p.reconnect()}catch{}});
 p.on('open',()=>{if(asSide===0){clearTimeout(timer);done=true;pPeer=p;p.on('connection',c=>{if(pConn&&pConn.open){c.on('open',()=>{try{c.send({r:'full'});setTimeout(()=>c.close(),300)}catch{}});return}c.on('open',()=>{pConn=c;bindConn(c);remoteJoined()})});resolve()}
  else{const c=p.connect(PEER_PREFIX+code.toLowerCase(),{serialization:'json',reliable:true});c.on('data',d=>{if(d&&d.r==='full')fail('La sala está llena.')});c.on('open',()=>{setTimeout(()=>{if(done)return;clearTimeout(timer);done=true;pPeer=p;pConn=c;bindConn(c);resolve()},250)})}
 })})}

function acceptInput(data){if(!data||typeof data!=='object')return;if(typeof data.ch==='number'&&data.ch>=0&&data.ch<CH.length)rivalCh=data.ch;rivalReady=!!data.rd;if(typeof data.ch==='number'&&data.ch>=0&&data.ch<CH.length&&s.p[1].ch!==data.ch){s.p[1].ch=data.ch}if(typeof data.sv==='number'&&data.sv>=0&&data.sv<=100&&Math.round(data.sv)!==rivalSpeed){rivalSpeed=Math.round(data.sv);discLevel=Math.round((mySpeed+rivalSpeed)/2);DISC_SPEED=speedOf(discLevel);$('matchMode').textContent='PARTIDA ONLINE · VEL '+discLevel;ann='VELOCIDAD MEDIA: '+discLevel+' (TÚ '+mySpeed+' · RIVAL '+rivalSpeed+')';annTime=2.2}renderLobby();checkStart();if((data.seq||0)<(remoteInput.seq||0))return;remoteInput=data;lastRemote=Date.now();if(s.phase==='ended'&&(data.actions||[]).some(a=>a.seq>remoteActionSeq&&a.action==='rematch')){remoteActionSeq=Math.max(...data.actions.map(a=>a.seq));resetMatch()}}
function acceptState(data){if(!data||!Array.isArray(data.p)||!data.d||!Array.isArray(data.score))return;if(remoteState&&data.seq<remoteState.seq)return;remoteState=data;receivedAt=performance.now();
 if(mode==='waiting'){mode='online';$('menu').hidden=true;$('matchMode').textContent='PARTIDA ONLINE · VEL '+discLevel;$('p1Tag').textContent='RIVAL';$('p2Tag').textContent='TÚ';s=structuredClone(data);ann='¡A JUGAR!';annTime=1.3}
 if(data.phase==='ended'&&s.phase!=='ended'){s=structuredClone(data);endGame()}if(data.phase==='playing'&&s.phase==='ended')$('endOverlay').hidden=true
}
let seq=0;function packet(){if(side===0)return {...s,seq:++seq};const {x,y}=getInput(0);return {ch:myChar,sv:mySpeed,rd:meReady,x,y,actions:actionQueue.filter(a=>Date.now()-a.time<1800),seq:++seq}}
function collectActions(){if(mode==='online'&&side===1){const a=getInput(0);for(const action of a.acts)queueAction(action)}actionQueue=actionQueue.filter(a=>Date.now()-a.time<1800)}
function queueAction(action){actionQueue.push({action,seq:++actionSeq,time:Date.now()})}
function beginOnlineHost(){startGame('online');side=0;if(rivalCh!=null)s.p[1].ch=rivalCh;applyChars();status('ONLINE · CONECTADO',true)}
function showLobby(){const lb=$('roomLobby');if(!lb)return;lb.hidden=false;$('roomSpeed').textContent='';{const w=document.querySelector('#roomWait .waiting');if(w)w.textContent='SALA';}$('waitingText').textContent='¡Tu rival ha entrado! Elegid personaje y velocidad y pulsad LISTO.';renderLobby()}
function renderLobby(){const lb=$('roomLobby');if(!lb||lb.hidden)return;refreshPickers();
 const rc=rivalCh!=null?CH[rivalCh]:null;$('rivalLobby').textContent='Rival: '+(rc?rc.name+' ('+rc.ab+')':'eligiendo…')+' · velocidad '+(rivalSpeed!=null?rivalSpeed:'…')+' · '+(rivalReady?'✔ LISTO':'eligiendo…');
 $('avgLobby').textContent='Se jugará a velocidad '+(rivalSpeed!=null?Math.round((mySpeed+rivalSpeed)/2):mySpeed)+' (media de los dos votos)';
 const b=$('readyBtn');b.textContent=meReady?'✔ LISTO — esperando al rival':'¡LISTO!';b.classList.toggle('on',meReady)}
function checkStart(){if(side===0&&mode==='waiting'&&peer&&meReady&&rivalReady)beginOnlineHost()}
function openRoom(data){{const w=document.querySelector('#roomWait .waiting');if(w)w.textContent='ESPERANDO A TU RIVAL';}meReady=false;rivalReady=false;rivalCh=null;{const lb=$('roomLobby');if(lb)lb.hidden=true}room=data;side=data.side;mode='waiting';peer=false;otherPeer=null;lastOtherUpdate=0;remoteInput={};remoteState=null;remoteActionSeq=0;actionSeq=0;actionQueue=[];seq=0;s=initial();$('lobbyHome').hidden=true;$('roomWait').hidden=false;$('roomCode').textContent=room.code;rivalSpeed=null;discLevel=mySpeed;DISC_SPEED=speedOf(mySpeed);$('roomSpeed').textContent='';document.activeElement?.blur?.();$('waitingText').textContent=side===0?'Pasa el enlace o el código a tu amigo.':'Buscando al anfitrión de la sala…';$('menuError').textContent='';status('ESPERANDO RIVAL',false)}
async function enterRoom(code,asSide){const btn=$(asSide===0?'create':'join');btn.disabled=true;$('menuError').textContent='Conectando…';try{
 if(window.Peer||window.mqtt){
  if(asSide===0){let peerOk=false;if(window.Peer){let tries=0;while(true){try{await peerJoin(code,0);peerOk=true;break}catch(e){if(e.message==='CODE_TAKEN'&&tries++<4){code=makeCode();continue}break}}}
   const relayOk=await mqStart(code,0);if(!peerOk&&!relayOk)throw Error('No se pudo crear la sala. Revisa tu conexión a internet.');
   openRoom({code,side:0});lastNet=0;return}
  // invitado: primero conexión directa (rápida); si en 6 s no conecta, por el servidor de respaldo
  side=1;$('menuError').textContent='Conectando con la sala '+code+'…';
  const relayP=mqStart(code,1);let direct=false;
  if(window.Peer){try{await Promise.race([peerJoin(code,1),new Promise((_,r)=>setTimeout(()=>r(Error('timeout')),6000))]);direct=true}catch(e){try{pAttempt?.destroy()}catch{}pAttempt=null;pPeer=null;pConn=null}}
  const relayOk=await relayP;
  if(!direct){if(!relayOk)throw Error('No se pudo conectar. Revisa tu conexión a internet.');await new Promise(r=>setTimeout(r,2500));if(!mqHostSeen&&!mqJoined){mqStop();throw Error('No existe ninguna sala con el código '+code+'. Revisa que esté bien escrito.')}}
  openRoom({code,side:1});if(direct)remoteJoined();else if(mqJoined)remoteJoined();lastNet=0;sendNet(performance.now());
  if(!direct)setTimeout(()=>{if(room&&!peer)$('waitingText').textContent='Conectado a la sala. Esperando al anfitrión…'},300);
  return}
 const api=await getRoomApi();if(!api)throw Error('El modo online no está disponible aquí. Tienes que haber iniciado sesión en Claude y tener acceso al juego.');
 const r=await api.join('nr-'+code.toLowerCase());netRoom=r;roomUnsubs.push(r.onPeers(onRoomPeers,e=>{$('menuError').textContent='Conexión perdida ('+e.code+')'}));
 openRoom({code,side:asSide});lastNet=0;sendNet(performance.now());setTimeout(()=>{if(asSide===1&&!otherPeer&&room&&room.code===code)$('waitingText').textContent='Nadie ha creado la sala '+code+' todavía. Esperando…'},6000)}
 catch(e){$('menuError').textContent=e.message||'No se pudo conectar.'}finally{btn.disabled=false}}
async function createRoom(){if(room)return;await enterRoom(makeCode(),0)}
async function joinRoom(){if(room)return;let raw=$('roomInput').value.trim();const mm=raw.match(/sala-([a-z0-9]{6})/i);let code=(mm?mm[1]:raw).toUpperCase().replace(/[^A-Z0-9]/g,'');if(!/^[A-Z0-9]{6}$/.test(code)){$('menuError').textContent='Introduce el código de 6 caracteres.';return}await enterRoom(code,1)}
function leave(){meReady=false;rivalReady=false;rivalCh=null;{const lb=$('roomLobby');if(lb)lb.hidden=true}mqStop();rivalSpeed=null;discLevel=mySpeed;DISC_SPEED=speedOf(mySpeed);try{pConn?.close()}catch{}try{pPeer?.destroy()}catch{}pConn=null;pPeer=null;const r=netRoom;room=null;netRoom=null;peer=false;otherPeer=null;roomUnsubs.forEach(u=>{try{u()}catch{}});roomUnsubs=[];if(r)r.leave().catch(()=>{});if(location.hash.startsWith('#sala-'))history.replaceState(null,'',location.pathname+location.search);showMenu()}
function updateGuest(dt){if(!remoteState)return;const target=remoteState,previousPhase=s.phase,oldEvent=s.event;const extrap=Math.min(.10,(performance.now()-receivedAt)/1000);
 // interpolate remote snapshots, while retaining slightly extrapolated motion for the disc.
 for(let i=0;i<2;i++){let old=s.p[i],p=target.p[i];s.p[i]={...p,x:old.x+(p.x-old.x)*Math.min(1,dt*22),y:old.y+(p.y-old.y)*Math.min(1,dt*22)}}
 const d=target.d;let x=d.x,y=d.y;if(d.owner<0&&target.phase==='playing'){x+=d.vx*extrap;y=clamp(y+d.vy*extrap,T+12,B-12)}
 const snap=d.owner!==s.d.owner||target.rally!==s.rally||target.phase!==s.phase||Math.abs(x-s.d.x)>180;
 s.d={...d,air:d.air?{...d.air,age:Math.min(d.air.duration,d.air.age+extrap)}:null,x:snap?x:s.d.x+(x-s.d.x)*Math.min(1,dt*25),y:snap?y:s.d.y+(y-s.d.y)*Math.min(1,dt*25)};
 Object.assign(s,{score:target.score,rally:target.rally,phase:target.phase,winner:target.winner,event:target.event,message:target.message,clock:target.clock});
 if(s.event!==oldEvent){ann=s.message;annTime=1.2;fx(s.d.x,s.d.y,colors[s.d.last]||'#fff',s.message.includes('PUNTO')?40:12);beep(420,.09);if(s.message.includes('ULTIMATE'))shake=8}
 if(previousPhase!=='ended'&&s.phase==='ended')endGame();if(previousPhase==='ended'&&s.phase==='playing')$('endOverlay').hidden=true
}
function frame(now){try{frameInner(now)}catch(e){console.error(e)}raf=requestAnimationFrame(frame)}
function frameInner(now){const dt=Math.min(.033,(now-prev)/1000||.016);prev=now;flushMouse(now);collectActions();
 if(mode==='practice'||mode==='local'||mode==='online'&&side===0&&peer)simulate(dt);
 else if(mode==='online'&&side===1)updateGuest(dt);
 if(netRoom)readRemote();if(netRoom||pConn||mqs.length)sendNet(now);if(mqs.length)mqWatch()
 if(mode==='menu'||mode==='waiting'){s.d.x=600+Math.sin(now/1100)*142;s.d.y=325+Math.cos(now/850)*70;s.d.owner=-1;s.d.last=Math.sin(now/1100)>0?0:1;s.d.type='straight';s.p[0].y=325+Math.sin(now/1300)*35;s.p[1].y=325+Math.cos(now/1500)*35}
 render(dt);updateUI();pressed.clear()
}
const ACTS=[['straight','Recto'],['vertical','Vertical'],['curve','Efecto'],['volley','Volea'],['ultimate','Ultimate'],['dash','Dash']];
// Cada habilidad admite 2 teclas; pueden ser del teclado o del ratón (m0 izq, m1 rueda, m2 der, m3/m4 laterales).
const DEF_BINDS={straight:['q','m0'],vertical:['e','m2'],curve:['r','m1'],volley:['v',''],ultimate:['f',''],dash:[' ','shift']};
const cloneB=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,[...v]]));
let binds=cloneB(DEF_BINDS);
try{const b2=JSON.parse(localStorage.getItem('nr-binds2')||'null');if(b2&&typeof b2==='object'){for(const [a] of ACTS)if(Array.isArray(b2[a]))binds[a]=[0,1].map(i=>typeof b2[a][i]==='string'?b2[a][i]:'')}
 else{const b=JSON.parse(localStorage.getItem('nr-binds')||'null');if(b&&typeof b==='object')for(const [a] of ACTS)if(typeof b[a]==='string'&&b[a])binds[a][0]=b[a]}}catch{}
const RESERVED=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','escape','p','tab']);
let settingAct=null,settingSlot=0;
function keyLabel(k){if(!k)return '—';return ({' ':'ESPACIO',alt:'ALT',altgraph:'ALT GR',shift:'SHIFT',control:'CTRL',enter:'ENTER',capslock:'BLOQ MAYÚS',backspace:'BORRAR',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',m0:'CLIC IZQ',m1:'RUEDA',m2:'CLIC DER',m3:'RATÓN 4',m4:'RATÓN 5'})[k]||k.toUpperCase()}
function allBound(){const st=new Set();for(const [a] of ACTS)for(const k of binds[a])if(k)st.add(k);return st}
function p1Map(){const m={};for(const [a] of ACTS)for(const k of binds[a])if(k)m[k]=a;m.mchord='volley';return m}
function saveBinds(){try{localStorage.setItem('nr-binds2',JSON.stringify(binds))}catch{}renderBinds()}
function renderBinds(){
 document.querySelectorAll('[data-bind]').forEach(el=>el.textContent=keyLabel(binds[el.dataset.bind][0]));
 document.querySelectorAll('[data-bind2]').forEach(el=>{const k=binds[el.dataset.bind2][1];el.textContent=keyLabel(k);el.hidden=!k});
 const box=$('keysList');if(!box)return;
 box.innerHTML='<div class="krow khead"><span></span><small>TECLA 1</small><small>TECLA 2</small></div>'+ACTS.map(([a,n])=>'<div class="krow"><span>'+n+'</span>'+[0,1].map(i=>{const on=settingAct===a&&settingSlot===i;return '<button type="button" data-set="'+a+'" data-slot="'+i+'" class="'+(on?'on':'')+'">'+(on?'Pulsa tecla o ratón…':keyLabel(binds[a][i]))+'</button>'}).join('')+'</div>').join('');
 box.querySelectorAll('[data-set]').forEach(b=>b.onclick=e=>{if(settingAct)return;e.stopPropagation();settingAct=b.dataset.set;settingSlot=+b.dataset.slot;setTimeout(renderBinds,0)})}
function assignKey(k){
 if(k==='escape'){settingAct=null;renderBinds();return}
 if(k==='backspace'||k==='delete'){binds[settingAct][settingSlot]='';settingAct=null;$('keysMsg').textContent='';saveBinds();return}
 if(RESERVED.has(k)){$('keysMsg').textContent='La tecla '+keyLabel(k)+' está reservada (movimiento o pausa).';return}
 // quitar esa tecla de donde estuviera antes
 for(const [a] of ACTS)for(let i=0;i<2;i++)if(binds[a][i]===k&&!(a===settingAct&&i===settingSlot))binds[a][i]='';
 binds[settingAct][settingSlot]=k;settingAct=null;$('keysMsg').textContent='';saveBinds()}
// en ajustes, un clic del ratón también se puede asignar
window.addEventListener('mousedown',e=>{if(!settingAct)return;e.preventDefault();e.stopPropagation();assignKey('m'+e.button)},true);
window.addEventListener('contextmenu',e=>{if(settingAct||!$('keysOverlay').hidden)e.preventDefault()},true);
let pausedForKeys=false;
function openKeys(){settingAct=null;$('keysMsg').textContent='';$('keysOverlay').hidden=false;if((mode==='practice'||mode==='local')&&!paused){togglePause();pausedForKeys=true}renderBinds()}
function closeKeys(){settingAct=null;$('keysOverlay').hidden=true;if(pausedForKeys&&paused)togglePause();pausedForKeys=false}
function keyName(e){return e.code==='Space'?' ':e.key.toLowerCase()}
function activeGame(){return mode==='practice'||mode==='local'||mode==='online'}
function keydown(e){const k=keyName(e);if(settingAct){e.preventDefault();e.stopPropagation();assignKey(k);return}if(!$('keysOverlay').hidden){if(k==='escape'){e.preventDefault();closeKeys()}return}if(e.target instanceof HTMLInputElement){if(k==='enter'&&e.target.id==='roomInput'){e.preventDefault();joinRoom()}if(e.target.type!=='range'||!activeGame())return;e.target.blur()}const bound=allBound().has(k);if(k==='alt'||k==='altgraph'||bound&&e.altKey)e.preventDefault();if(!activeGame()||e.ctrlKey&&k!=='control'||e.metaKey||e.altKey&&!bound&&k!=='alt')return;if(bound||['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','b','n','m','o','p','enter'].includes(k)){e.preventDefault();if(!keys.has(k))pressed.add(k);keys.add(k)}if(k==='p'&&mode==='practice'){e.preventDefault();keys.delete('p');pressed.delete('p');togglePause();return}if(k==='escape'){if(mode==='online')leave();else togglePause()}}
function keyup(e){const k=keyName(e);if(k==='alt'||k==='altgraph')e.preventDefault();keys.delete(k)}
// A short chord window distinguishes left+right from a single click.
// mousedown observes every physical mouse button (pointerdown does not).
const CHORD_MS=115;
let pendingMouse=null,chordLocked=false;
function flushMouse(now=performance.now()){
 if(!pendingMouse)return;
 if(!activeGame()||paused||s.phase==='ended'){pendingMouse=null;return}
 if(now>=pendingMouse.until){pressed.add(pendingMouse.key);pendingMouse=null}
}
function mouseShot(e){
 if(settingAct||!activeGame()||paused||s.phase==='ended'||e.button>4)return;
 e.preventDefault();const now=performance.now(),key='m'+e.button;
 if(e.button!==0&&e.button!==2){pressed.add(key);return}
 if(chordLocked)return;
 const other=pendingMouse&&pendingMouse.button!==e.button&&now<=pendingMouse.until;
 if((e.buttons&3)===3||other){pendingMouse=null;chordLocked=true;pressed.delete('m0');pressed.delete('m2');pressed.add('mchord');return}
 if(pendingMouse)flushMouse(pendingMouse.until);
 pendingMouse={button:e.button,key,until:now+CHORD_MS};
}
function releaseMouse(e){
 if((e.buttons&3)===0)chordLocked=false;
}
function preventArenaMouseDefault(e){if(activeGame())e.preventDefault()}
canvas.addEventListener('mousedown',mouseShot);
window.addEventListener('mouseup',releaseMouse);
canvas.addEventListener('auxclick',preventArenaMouseDefault);canvas.addEventListener('mouseup',e=>{if(activeGame()&&e.button>2)e.preventDefault()});
canvas.addEventListener('contextmenu',preventArenaMouseDefault);
function togglePause(){if(mode==='practice'||mode==='local'){paused=!paused;keys.clear();pressed.clear();pendingMouse=null;$('pause').textContent=paused?'CONTINUAR ▶':'PAUSA II'}else if(mode==='online'){ann='NO SE PUEDE PAUSAR ONLINE';annTime=1.3}}
function blur(){keys.clear();pressed.clear();pendingMouse=null;chordLocked=false;if((mode==='practice'||mode==='local')&&!paused&&s.phase!=='ended')togglePause()}
window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
document.querySelectorAll('[data-key],[data-act]').forEach(button=>{let k=null;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);k=button.dataset.key||binds[button.dataset.act].find(Boolean)||'';if(!keys.has(k))pressed.add(k);keys.add(k)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>button.addEventListener(ev,()=>{if(k)keys.delete(k)}))});
$('create').onclick=createRoom;$('join').onclick=joinRoom;$('practice').onclick=()=>startGame('practice');document.querySelectorAll('[data-level]').forEach(b=>{b.classList.toggle('on',b.dataset.level===level);b.onclick=()=>{level=b.dataset.level;try{localStorage.setItem('nr-level',level)}catch{}document.querySelectorAll('[data-level]').forEach(x=>x.classList.toggle('on',x===b))}});$('local').onclick=()=>startGame('local');$('cancel').onclick=leave;$('exit').onclick=leave;$('endHome').onclick=leave;$('pause').onclick=togglePause;$('rematch').onclick=()=>{if(mode==='online'&&side===1){queueAction('rematch');$('rematch').textContent='SOLICITADA…'}else resetMatch()};
{const el=$('discSpeed');if(el){el.value=discLevel;setSpeed(discLevel);el.addEventListener('input',()=>{setSpeed(el.value);try{localStorage.setItem('nr-speed',discLevel)}catch{}})}}
const pickerUpd=[];function refreshPickers(){pickerUpd.forEach(f=>f())}
{const mk=(id,sel,get,set)=>{const box=$(id);if(!box)return;box.innerHTML=CH.map((c,i)=>'<button type="button" data-i="'+i+'" style="--c:'+c.color+'" title="'+c.ab+': '+c.desc+'"><b>'+c.name+'</b><small>'+c.ab+'</small></button>').join('');const upd=()=>{box.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.i===get()));const C=CH[get()];const info=$(id+'Info');if(info)info.textContent=C.ab+' · '+C.desc};pickerUpd.push(upd);box.onclick=e=>{const b=e.target.closest('button');if(!b)return;set(+b.dataset.i);refreshPickers();if(mode==='menu'){s=initial();applyChars()}};upd()};
 mk('roomChar',0,()=>myChar,v=>{myChar=v;try{localStorage.setItem('nr-char',v)}catch{}});
 {const rs=$('roomSpeedIn');if(rs){rs.value=mySpeed;rs.addEventListener('input',()=>{setSpeed(rs.value);try{localStorage.setItem('nr-speed',mySpeed)}catch{}const el=$('discSpeed');if(el)el.value=mySpeed;$('roomSpeedVal').textContent=mySpeed;renderLobby()});pickerUpd.push(()=>{if(+rs.value!==mySpeed)rs.value=mySpeed;$('roomSpeedVal').textContent=mySpeed})}}
 {const rb=$('readyBtn');if(rb)rb.onclick=()=>{meReady=!meReady;renderLobby();lastNet=0;sendNet(performance.now());checkStart()}}
 mk('charPick',0,()=>myChar,v=>{myChar=v;try{localStorage.setItem('nr-char',v)}catch{}});
 mk('rivalPick',0,()=>rivalChar,v=>{rivalChar=v;try{localStorage.setItem('nr-rival',v)}catch{}});
 const ts=$('trackPick');if(ts){ts.innerHTML=TRACKS.map((t,i)=>'<option value="'+i+'">'+t.name+'</option>').join('');ts.value=myTrack;ts.onchange=()=>{myTrack=+ts.value;try{localStorage.setItem('nr-track',myTrack)}catch{}if(mode==='menu'){s=initial();applyChars()}}}}
{const kb=$('keysBtn');if(kb)kb.onclick=openKeys;const kc=$('keysClose');if(kc)kc.onclick=closeKeys;const kr=$('keysReset');if(kr)kr.onclick=()=>{binds=cloneB(DEF_BINDS);settingAct=null;saveBinds()};renderBinds()}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'♪̸':'♫';$('sound').title=muted?'Activar sonido':'Desactivar sonido';if(!muted)beep(440)};
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
$('copy').onclick=async()=>{if(!room)return;const url=inviteUrl(room.code);try{await navigator.clipboard.writeText(url);$('copy').textContent='¡ENLACE COPIADO!';setTimeout(()=>{$('copy').textContent='COPIAR ENLACE DE INVITACIÓN'},1700)}catch{$('waitingText').textContent='Enlace: '+url}};
const invite=(location.hash.match(/^#sala-([a-z0-9]{6})$/i)||[])[1]||new URL(location.href).searchParams.get('room');if(invite){$('roomInput').value=invite.toUpperCase().slice(0,6);$('menuError').textContent='Invitación recibida. Pulsa UNIRSE.'}
setInterval(()=>{if(!room)return;const now=performance.now();if(netRoom)readRemote();if(netRoom||pConn||mqs.length)sendNet(now);if(mqs.length)mqWatch()},120);
window.addEventListener('pagehide',()=>{try{mqStop()}catch{}try{netRoom?.leave()}catch{}try{pPeer?.destroy()}catch{}});
window.arenaDestroy=()=>{cancelAnimationFrame(raf);clearTimeout(pollTimer);closeRTC();window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);canvas.removeEventListener('mousedown',mouseShot);window.removeEventListener('mouseup',releaseMouse);canvas.removeEventListener('auxclick',preventArenaMouseDefault);canvas.removeEventListener('contextmenu',preventArenaMouseDefault)};
showMenu();if(invite){$('roomInput').value=invite.toUpperCase();$('menuError').textContent='Te han invitado a la sala '+invite.toUpperCase()+'. Pulsa UNIRSE.'}if(!window.Peer)getRoomApi();raf=requestAnimationFrame(frame)
})();
