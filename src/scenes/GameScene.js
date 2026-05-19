import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from '../constants.js';
import Player from '../entities/Player.js';
import SoundManager from '../entities/SoundManager.js';
import { submitScore } from '../supabase.js';

const PX=(s)=>({fontFamily:'"Press Start 2P"',fontSize:s+'px',color:'#FFFFFF'});
const TOPPINGS=[
  {key:'SAU',emoji:'🔴',label:'SAU'},{key:'CHZ',emoji:'🧀',label:'CHZ'},
  {key:'PEP',emoji:'🟤',label:'PEP'},{key:'MSH',emoji:'🍄',label:'MSH'},
  {key:'GRN',emoji:'🫑',label:'GRN'},{key:'ONI',emoji:'🧅',label:'ONI'},
  {key:'JAL',emoji:'🌶',label:'JAL'},{key:'OLV',emoji:'🫒',label:'OLV'},
];
const EXTRAS=['PEP','MSH','GRN','ONI','JAL','OLV'];
const CUST_COLORS=[0x3B82F6,0xDC2626,0x7C3AED,0x10B981,0xF59E0B,0xEC4899];
const OVEN_RAW=0.3,OVEN_COOK=0.65,OVEN_DONE=0.85;
const P_DONE=OVEN_DONE; // pizza reaches edge at this progress, then parks
const OVEN_TIME=14000;
const MAX_DROPS=5,MAX_CUST=3,ROLEX=3000,HELP1=450,HELP2=800;

const LEVELS=[
  {target:75,  time:180, spawn:5000, patience:40000, maxE:3},
  {target:150, time:170, spawn:4000, patience:35000, maxE:3},
  {target:300, time:165, spawn:3500, patience:30000, maxE:4},
  {target:500, time:160, spawn:3000, patience:25000, maxE:4},
  {target:750, time:155, spawn:2500, patience:22000, maxE:5},
  {target:1000,time:150, spawn:2000, patience:20000, maxE:5},
  {target:1500,time:145, spawn:1500, patience:18000, maxE:6},
  {target:2200,time:140, spawn:1500, patience:16000, maxE:6},
];

export default class GameScene extends Phaser.Scene {
  constructor(){super('GameScene');}

  create(){
    this.score=0;this.drops=0;this.level=0;
    this.currentPizza=[];this.ovenPizzas=[];this.hrPizzas=[];this.customers=[];
    this.gameOver=false;this.lv=LEVELS[0];
    this.timeLeft=this.lv.time;this.spawnTimer=0;
    this.sfx=this.registry.get('sfx')||new SoundManager();
    this.playerName=this.registry.get('playerName')||'AAA';
    this.h1=false;this.h2=false;this.autoTimer=0;

    this.drawFloor();this.drawHUD();this.drawOrderQueue();this.drawMakeline();
    this.drawOven();this.drawCutGrab();this.drawHeatRack();
    this.drawFrontCounter();this.drawLoadBtn();this.drawPlayer();this.drawWatermark();

    this.spawnCustomer();this.spawnTimer=0;
    this.time.addEvent({delay:1000,loop:true,callback:()=>{
      if(this.gameOver)return;
      this.timeLeft=Math.max(0,this.timeLeft-1);
      this.timerText.setText(this.ft(this.timeLeft));
      if(this.timeLeft<=0)this.endRound();
    }});
    // Start music — init if needed, but only one instance
    if(!this.sfx.ready){this.input.once('pointerdown',()=>{this.sfx.init();this.sfx.startMusic(this,'game');});}
    else{this.sfx.startMusic(this,'game');}

    // Tutorial hints — only on first play
    this.hintStep=0;
    this.isFirstPlay=!localStorage.getItem('555_played');
    if(this.isFirstPlay)this.time.delayedCall(800,()=>this.showHint('Every pizza starts with SAUCE',4000));
  }

  showHint(msg,dur=3000){
    if(this.hintText)this.hintText.destroy();
    if(this.hintBg)this.hintBg.destroy();
    const cx=GAME_WIDTH/2,y=GAME_HEIGHT/2-20;
    const w=Math.min(msg.length*11+40,GAME_WIDTH-60);
    this.hintBg=this.add.rectangle(cx,y,w,32,0x0F172A,0.85).setStrokeStyle(2,0xF59E0B).setDepth(100);
    this.hintText=this.add.text(cx,y,msg,{...PX(9),color:'#F59E0B'}).setOrigin(0.5).setDepth(101);
    this.time.delayedCall(dur,()=>{if(this.hintBg){this.hintBg.destroy();this.hintBg=null;}if(this.hintText){this.hintText.destroy();this.hintText=null;}});
  }

  advanceHint(){
    if(!this.isFirstPlay)return;
    this.hintStep++;
    if(this.hintStep===1)this.showHint('Now CHEESE - every pizza gets SAU + CHZ',3500);
    else if(this.hintStep===2)this.showHint('Now match the toppings in the ORDER above',4000);
    else if(this.hintStep===3)this.showHint('TAP LOAD to send it through the oven',3500);
    else if(this.hintStep===4)this.showHint('When it says GRAB! tap GRAB before it burns',4500);
    else if(this.hintStep===5){this.showHint('Wrong toppings = REMAKE! Clock keeps running!',4500);localStorage.setItem('555_played','1');}
  }

  update(t,d){
    if(this.gameOver)return;
    this.updateOven(d);this.updateHR(d);this.updateCust(d);this.updateTeeter(d);
    this.updateAntsy(d);
    if(this.customers.length<MAX_CUST){
      this.spawnTimer+=d;
      if(this.spawnTimer>=this.lv.spawn){this.spawnCustomer();this.spawnTimer=0;}
    }
    if(this.h2){this.autoTimer+=d;if(this.autoTimer>=3000){this.autoTimer=0;this.autoGrab();}}
    this.refreshTimers();
  }

  ft(s){const m=Math.floor(s/60),c=s%60;return m+':'+(c<10?'0':'')+c;}

  rndOrder(){
    const mx=this.lv?this.lv.maxE:3;const r=Math.random();let n;
    if(r<0.2)n=2;else if(r<0.6)n=3;else if(r<0.85)n=4;else n=Math.min(5,mx);
    n=Math.min(n,mx);const s=[...EXTRAS].sort(()=>Math.random()-0.5);
    return['SAU','CHZ',...s.slice(0,n)];
  }

  checkLevel(){
    const nx=this.level+1;
    if(nx<LEVELS.length&&this.score>=LEVELS[this.level].target){
      this.level=nx;this.lv=LEVELS[nx];this.sfx.play('levelUp');this.sfx.setBPM(148+nx*7);
      const cx=GAME_WIDTH/2,cy=GAME_HEIGHT/2;
      const bg=this.add.rectangle(cx,cy,400,80,0x0F172A,0.9).setStrokeStyle(3,COLORS.GREEN);
      const t1=this.add.text(cx,cy-12,'LEVEL '+(nx+1)+'!',{...PX(22),color:'#10B981'}).setOrigin(0.5);
      const t2=this.add.text(cx,cy+16,'Orders speed up!',{...PX(9),color:'#F59E0B'}).setOrigin(0.5);
      this.time.delayedCall(1400,()=>{bg.destroy();t1.destroy();t2.destroy();});
      this.levelText.setText('LVL '+(nx+1));this.targetText.setText('$'+this.lv.target);
    }
    if(this.score>=ROLEX&&!this.rolexWon){
      this.rolexWon=true;const cx=GAME_WIDTH/2,cy=GAME_HEIGHT/2;
      const bg=this.add.rectangle(cx,cy,460,100,0x0F172A,0.95).setStrokeStyle(4,0xF59E0B);
      this.add.text(cx,cy-20,'ROLEX UNLOCKED!',{...PX(22),color:'#F59E0B'}).setOrigin(0.5);
      this.add.text(cx,cy+15,'$'+ROLEX+' in sales!',{...PX(12),color:'#10B981'}).setOrigin(0.5);
      this.time.delayedCall(2500,()=>bg.destroy());
    }
  }

  checkHelpers(){
    if(!this.h1&&this.score>=HELP1){this.h1=true;this.sfx.play('levelUp');this.spawnHelper(500,GAME_HEIGHT-38,0x3B82F6,'HELP');this.flash('COUNTER HELP!','#3B82F6','Faster pickups');}
    if(!this.h2&&this.score>=HELP2){this.h2=true;this.sfx.play('levelUp');this.spawnHelper(90,this.ovenY+this.ovenH/2+10,0x10B981,'AUTO');this.flash('OVEN HELPER!','#10B981','Auto-grabs pizzas');}
  }

  spawnHelper(x,y,c,l){const g=this.add.container(x,y);g.add(this.add.rectangle(0,-10,22,22,0xFBBF24).setStrokeStyle(2,0xF59E0B));g.add(this.add.circle(-4,-13,2,0x1E293B));g.add(this.add.circle(4,-13,2,0x1E293B));g.add(this.add.rectangle(0,4,24,14,c));g.add(this.add.rectangle(0,-22,20,5,0xFFFFFF));g.add(this.add.text(0,16,l,{...PX(5),color:'#FFFFFF'}).setOrigin(0.5));}

  flash(msg,clr,sub){const cx=GAME_WIDTH/2,cy=GAME_HEIGHT/2;const bg=this.add.rectangle(cx,cy,420,70,0x0F172A,0.9).setStrokeStyle(3,Phaser.Display.Color.HexStringToColor(clr).color);const t1=this.add.text(cx,cy-10,msg,{...PX(13),color:clr}).setOrigin(0.5);const t2=this.add.text(cx,cy+14,sub,{...PX(8),color:'#94A3B8'}).setOrigin(0.5);this.time.delayedCall(1500,()=>{bg.destroy();t1.destroy();t2.destroy();});}

  autoGrab(){let bI=-1,bX=99999;this.ovenPizzas.forEach((p,i)=>{if(p.state==='done'&&p.container.x<bX){bI=i;bX=p.container.x;}});if(bI>=0&&this.customers.length>0){const pz=this.ovenPizzas[bI],c=this.customers[0];const pS=new Set(pz.toppings),oS=new Set(c.order);if(pS.size===oS.size&&[...oS].every(k=>pS.has(k))){this.sfx.play('grab');const pt=c.del?2500:(this.h1?800:1500);this.addHR(pz.toppings,c.del,pt);c.g.destroy();this.customers.splice(0,1);this.refreshQ();}pz.container.destroy();this.ovenPizzas.splice(bI,1);}}

  updateTeeter(d){this.ovenPizzas.forEach(p=>{
    const parkX=this.bX-10;
    const parked=p.container.x<=parkX+2&&p.state!=='falling';
    if(parked){if(!p.tw){p.tw=true;p.ta=0;}p.ta+=d*(p.state==='burned'?0.014:0.007);p.container.angle=Math.sin(p.ta)*(p.state==='burned'?14:7);}
    else if(p.tw){p.tw=false;p.container.angle=0;}
  });}

  updateAntsy(d){
    this.customers.forEach(c=>{
      const pct=c.pat/c.maxP;
      if(pct<0.5){if(!c.bounceT)c.bounceT=0;c.bounceT+=d*(pct<0.25?0.018:0.008);const amp=pct<0.25?4:2;c.g.y=(GAME_HEIGHT-38)+Math.sin(c.bounceT)*amp;}else{c.g.y=GAME_HEIGHT-38;c.bounceT=0;}
      if(pct<0.25&&!c.angry){c.angry=true;c.g.add(this.add.rectangle(-7,-18,6,2,0xEF4444).setAngle(-20));c.g.add(this.add.rectangle(7,-18,6,2,0xEF4444).setAngle(20));}
      if(c.del&&pct<0.4&&!c.driverSpawned){c.driverSpawned=true;this.spawnAntsyDriver(c);}
      if(c.driverG){if(!c.dBounce)c.dBounce=0;c.dBounce+=d*(pct<0.2?0.022:0.012);c.driverG.y=(GAME_HEIGHT-32)+Math.sin(c.dBounce)*(pct<0.2?6:3);}
    });
  }

  spawnAntsyDriver(c){const dx=GAME_WIDTH-160,dy=GAME_HEIGHT-32;const dg=this.add.container(dx,dy);dg.add(this.add.rectangle(0,-10,20,20,0xFBBF24).setStrokeStyle(2,0xF59E0B));dg.add(this.add.circle(-4,-13,2,0x1E293B));dg.add(this.add.circle(4,-13,2,0x1E293B));dg.add(this.add.rectangle(-6,-16,5,2,0xEF4444).setAngle(-25));dg.add(this.add.rectangle(6,-16,5,2,0xEF4444).setAngle(25));dg.add(this.add.rectangle(0,2,22,12,0x1E40AF));dg.add(this.add.rectangle(0,-20,18,4,COLORS.RED));dg.add(this.add.text(0,-19,'555',{...PX(2),color:'#FFFFFF'}).setOrigin(0.5));dg.add(this.add.text(14,-20,'!!',{...PX(8),color:'#EF4444'}).setOrigin(0.5));c.driverG=dg;}

  // ── GAME OVER: save score, go to scoreboard ──────────
  endRound(){this.gameOver=true;this.sfx.stopMusic();this.sfx.play('gameOver');
    submitScore(this.playerName,this.score,this.level+1);
    const cx=GAME_WIDTH/2,cy=GAME_HEIGHT/2;
    this.add.rectangle(cx,cy,420,160,0x0F172A,0.92).setStrokeStyle(3,COLORS.RED);
    this.add.text(cx,cy-40,'TIME UP!',{...PX(28),color:'#DC2626'}).setOrigin(0.5);
    this.add.text(cx,cy-5,this.playerName+': $'+this.score,{...PX(16),color:'#10B981'}).setOrigin(0.5);
    this.add.text(cx,cy+20,'LVL '+(this.level+1),{...PX(10),color:'#F59E0B'}).setOrigin(0.5);
    this.add.text(cx,cy+45,'Tap for scoreboard',{...PX(10),color:'#94A3B8'}).setOrigin(0.5);
    this.input.once('pointerdown',()=>this.scene.start('ScoreScene'));
  }

  dropPizza(){this.drops++;this.sfx.play('drop');this.dropsText.setText('DROPS '+this.drops+'/'+MAX_DROPS);this.dropsText.setColor(this.drops>=4?'#EF4444':this.drops>=3?'#F59E0B':'#64748B');if(this.drops>=MAX_DROPS){this.gameOver=true;this.sfx.stopMusic();this.sfx.play('gameOver');
    submitScore(this.playerName,this.score,this.level+1);
    const cx=GAME_WIDTH/2,cy=GAME_HEIGHT/2;this.add.rectangle(cx,cy,440,160,0x0F172A,0.92).setStrokeStyle(3,COLORS.RED);this.add.text(cx,cy-40,'TOO MANY DROPS!',{...PX(22),color:'#DC2626'}).setOrigin(0.5);this.add.text(cx,cy-5,this.playerName+': $'+this.score,{...PX(16),color:'#10B981'}).setOrigin(0.5);this.add.text(cx,cy+20,'LVL '+(this.level+1),{...PX(10),color:'#F59E0B'}).setOrigin(0.5);this.add.text(cx,cy+45,'Tap for scoreboard',{...PX(10),color:'#94A3B8'}).setOrigin(0.5);this.input.once('pointerdown',()=>this.scene.start('ScoreScene'));}}

  spawnCustomer(){
    if(this.customers.length>=MAX_CUST||this.gameOver)return;
    const slot=this.customers.length,order=this.rndOrder(),pat=this.lv.patience;
    const del=Math.random()<0.5;
    const x=140+slot*110,y=GAME_HEIGHT-38;
    const clr=del?0x1E40AF:CUST_COLORS[Math.floor(Math.random()*CUST_COLORS.length)];
    const g=this.add.container(x,y);
    g.add(this.add.rectangle(0,-12,26,26,0xFBBF24).setStrokeStyle(2,0xF59E0B));
    g.add(this.add.circle(-5,-15,2,0x1E293B));g.add(this.add.circle(5,-15,2,0x1E293B));
    g.add(this.add.rectangle(0,6,28,16,clr));
    if(del){g.add(this.add.rectangle(0,-26,22,5,COLORS.RED));g.add(this.add.text(0,-25,'555',{...PX(3),color:'#FFFFFF'}).setOrigin(0.5));}
    g.add(this.add.rectangle(0,-36,36,4,0x1F2937).setStrokeStyle(1,0x374151));
    const pB=this.add.rectangle(-18,-38,36,2,0x10B981).setOrigin(0,0);g.add(pB);
    if(del)g.add(this.add.text(0,18,'DEL',{...PX(5),color:'#3B82F6'}).setOrigin(0.5));
    this.customerContainer.add(g);
    this.customers.push({g,order,pat,maxP:pat,pB,slot,del,angry:false,bounceT:0,driverSpawned:false,driverG:null,dBounce:0});
    this.refreshQ();
  }

  updateCust(d){
    const rm=[];
    this.customers.forEach((c,i)=>{c.pat-=d;const p=Math.max(0,c.pat/c.maxP);c.pB.width=36*p;if(p>0.5)c.pB.setFillStyle(0x10B981);else if(p>0.25)c.pB.setFillStyle(0xF59E0B);else c.pB.setFillStyle(0xEF4444);if(c.pat<=0)rm.push(i);});
    for(let i=rm.length-1;i>=0;i--){const c=this.customers[rm[i]];if(c.driverG)c.driverG.destroy();c.g.destroy();this.customers.splice(rm[i],1);this.dropPizza();}
    this.customers.forEach((c,i)=>{c.slot=i;c.g.x=140+i*110;});
    this.refreshQ();
  }

  drawFloor(){const t=40;for(let x=0;x<GAME_WIDTH;x+=t)for(let y=50;y<GAME_HEIGHT-70;y+=t)this.add.rectangle(x,y,t,t,((x/t)+(y/t))%2===0?COLORS.TILE_LIGHT:COLORS.TILE_DARK).setOrigin(0);}

  drawHUD(){
    this.add.rectangle(0,0,GAME_WIDTH,36,COLORS.NAVY).setOrigin(0);
    this.scoreText=this.add.text(14,8,'$0',{...PX(18),color:'#10B981'});
    this.levelText=this.add.text(140,12,'LVL 1',{...PX(9),color:'#F59E0B'});
    // Player name
    this.add.text(240,12,this.playerName,{...PX(9),color:'#3B82F6'});
    const cx=GAME_WIDTH/2;
    this.add.text(cx-30,8,'5',{...PX(16),color:'#3B82F6'});
    this.add.text(cx-12,10,'-',{...PX(10),color:'#444444'});
    this.add.text(cx+2,8,'5',{...PX(16),color:'#FFFFFF'});
    this.add.text(cx+20,10,'-',{...PX(10),color:'#444444'});
    this.add.text(cx+34,8,'5',{...PX(16),color:'#DC2626'});
    this.timerText=this.add.text(GAME_WIDTH-80,8,this.ft(this.timeLeft),{...PX(18),color:'#FFFFFF'});
    this.dropsText=this.add.text(GAME_WIDTH-220,12,'DROPS 0/'+MAX_DROPS,{...PX(8),color:'#F59E0B'});
    // Mute button
    this.muteBtn=this.add.text(GAME_WIDTH-290,12,this.sfx.muted?'MUTED':'SND',{...PX(8),color:this.sfx.muted?'#EF4444':'#64748B'}).setInteractive();
    this.muteBtn.on('pointerdown',()=>{const m=this.sfx.toggleMute();this.muteBtn.setText(m?'MUTED':'SND').setColor(m?'#EF4444':'#64748B');if(!m)this.sfx.startMusic(this,'game');});
    const bY=38,bH=16,barW=GAME_WIDTH-6;
    this.add.rectangle(0,bY,GAME_WIDTH,bH+2,0x1F2937).setOrigin(0);
    this.add.rectangle(2,bY+1,GAME_WIDTH-4,bH,0x111827).setOrigin(0).setStrokeStyle(1,0x374151);
    this.progressBar=this.add.rectangle(3,bY+2,1,bH-2,0x10B981).setOrigin(0);
    [500,1000,1500,2000,2500,3000].forEach(m=>this.add.rectangle(3+barW*(m/ROLEX),bY+1,1,bH,0x374151,0.6).setOrigin(0));
    this.add.rectangle(3+barW*(HELP1/ROLEX)-1,bY,3,bH+2,0x3B82F6,0.8).setOrigin(0);
    this.add.rectangle(3+barW*(HELP2/ROLEX)-1,bY,3,bH+2,0x10B981,0.8).setOrigin(0);
    const midY=bY+bH/2;
    this.add.text(3,midY,'$0',{...PX(8),color:'#64748B'}).setOrigin(0,0.5);
    this.add.text(3+barW*(1000/ROLEX),midY,'$1K',{...PX(8),color:'#64748B'}).setOrigin(0.5,0.5);
    this.add.text(3+barW*(2000/ROLEX),midY,'$2K',{...PX(8),color:'#64748B'}).setOrigin(0.5,0.5);
    this.add.text(3+barW,midY,'$3K',{...PX(9),color:'#F59E0B'}).setOrigin(1,0.5);
    this.targetText=this.add.text(3+barW*(this.lv.target/ROLEX),midY,'$'+this.lv.target,{...PX(8),color:'#F59E0B'}).setOrigin(0.5,0.5);
  }

  drawOrderQueue(){
    const qx=10,qy=58,qw=GAME_WIDTH-20,qh=54;
    this.add.rectangle(qx,qy,qw,qh,0x0F172A,0.92).setOrigin(0).setStrokeStyle(2,COLORS.RED);
    this.add.text(qx+8,qy+4,'ORDERS',{...PX(8),color:'#DC2626'});
    this.qSlotW=(qw-100)/3;this.qx=qx;this.qy=qy;
    this.oSlots=[];
    for(let i=0;i<3;i++){
      this.oSlots.push({texts:[]});
    }
  }

  refreshQ(){
    if(!this.oSlots)return;
    for(let i=0;i<3;i++){
      const s=this.oSlots[i];
      // Destroy old text objects completely
      s.texts.forEach(t=>t.destroy());
      s.texts=[];
      const sx=this.qx+85+i*this.qSlotW;
      if(i<this.customers.length){
        const c=this.customers[i],ex=c.order.filter(k=>k!=='SAU'&&k!=='CHZ');
        const active=i===0;
        const nc=active?'#FFFFFF':'#475569';
        const ec=active?'#FFFFFF':'#64748B';
        s.texts.push(this.add.text(sx,this.qy+3,'#'+(i+1),{...PX(7),color:nc}));
        s.texts.push(this.add.text(sx+28,this.qy+3,c.del?'DEL':'PKP',{...PX(7),color:c.del?'#3B82F6':'#10B981'}));
        s.timer=this.add.text(sx+this.qSlotW-20,this.qy+3,'',{...PX(9),color:'#F59E0B'}).setOrigin(1,0);
        s.texts.push(s.timer);
        s.texts.push(this.add.text(sx,this.qy+16,ex.join(' '),{...PX(active?11:9),color:ec}));
        s.texts.push(this.add.text(sx,this.qy+34,'SAU CHZ '+ex.join(' '),{...PX(7),color:active?'#94A3B8':'#334155'}));
      }else{
        s.texts.push(this.add.text(sx,this.qy+3,'#'+(i+1),{...PX(7),color:'#1E293B'}));
        s.texts.push(this.add.text(sx,this.qy+16,'---',{...PX(9),color:'#1E293B'}));
        s.timer=null;
      }
    }
  }

  refreshTimers(){
    if(!this.oSlots)return;
    for(let i=0;i<3;i++){
      const s=this.oSlots[i];
      if(s.timer&&i<this.customers.length){
        const sec=Math.ceil(this.customers[i].pat/1000);
        const clr=sec>15?'#10B981':sec>8?'#F59E0B':'#EF4444';
        s.timer.setText(sec+'s');s.timer.setStyle({color:clr});
      }
    }
  }

  drawMakeline(){
    const y=116,m=10;
    this.add.rectangle(m,y,GAME_WIDTH-m*2,24,COLORS.RED).setOrigin(0).setStrokeStyle(2,0x991B1B);
    this.add.text(m+10,y+6,'MAKELINE',{...PX(9),color:'#FFFFFF'});
    const bY=y+28,bW=105,bH=50,g=5;
    const tw=TOPPINGS.length*bW+(TOPPINGS.length-1)*g;
    const sx=(GAME_WIDTH-tw)/2;
    this.tBins=[];this.binX=[];
    TOPPINGS.forEach((t,i)=>{
      const x=sx+i*(bW+g),cx=x+bW/2;this.binX.push(cx);
      const ok=this.canAdd(t.key);
      const bin=this.add.rectangle(x,bY,bW,bH,ok?0x334155:0x1E293B).setOrigin(0).setStrokeStyle(2,ok?0x94A3B8:0x334155).setInteractive();
      this.add.text(cx,bY+10,t.emoji,{fontSize:'20px'}).setOrigin(0.5,0);
      const lb=this.add.text(cx,bY+36,t.label,{...PX(8),color:ok?'#FFFFFF':'#64748B'}).setOrigin(0.5);
      bin.on('pointerdown',()=>this.tapTop(t.key,i));
      this.tBins.push({bin,lb,top:t});
    });
    this.asmY=bY+bH+36;this.asmCx=GAME_WIDTH/2;
    this.asmG=this.add.container(0,0);this.refreshPizza();
  }

  canAdd(k){if(this.currentPizza.includes(k))return false;if(k==='SAU')return!this.currentPizza.length;if(k==='CHZ')return this.currentPizza.includes('SAU')&&!this.currentPizza.includes('CHZ');return this.currentPizza.includes('SAU')&&this.currentPizza.includes('CHZ');}
  refreshBins(){if(!this.tBins)return;this.tBins.forEach(({bin,lb,top})=>{const c=this.canAdd(top.key);bin.setFillStyle(c?0x334155:0x1E293B).setStrokeStyle(2,c?0x94A3B8:0x334155);lb.setColor(c?'#FFFFFF':'#64748B');});}
  tapTop(k,i){if(this.gameOver||!this.canAdd(k))return;this.currentPizza.push(k);this.sfx.play('topping');if(this.player)this.player.moveTo(this.binX[i]);this.tBins[i].bin.setFillStyle(0x10B981);this.time.delayedCall(120,()=>this.refreshBins());this.refreshPizza();
    if(k==='SAU'&&this.hintStep===0)this.advanceHint();
    else if(k==='CHZ'&&this.hintStep===1)this.advanceHint();
    else if(k!=='SAU'&&k!=='CHZ'&&this.hintStep===2)this.advanceHint();
  }

  refreshPizza(){
    this.asmG.removeAll(true);const cx=this.asmCx,y=this.asmY,h=this.currentPizza;
    this.asmG.add(this.add.circle(cx,y,32,0xD4A030).setStrokeStyle(4,0xB8860B));
    if(!h.length){this.asmG.add(this.add.text(cx,y,'TAP SAU',{...PX(9),color:'#F59E0B'}).setOrigin(0.5));}
    else{
      if(h.includes('SAU'))this.asmG.add(this.add.circle(cx,y,24,0xC0392B,0.5));
      if(h.includes('CHZ'))this.asmG.add(this.add.circle(cx,y,18,0xEAB308,0.45));
      if(h.includes('PEP'))[[-9,-6],[9,-2],[-4,11],[11,8]].forEach(([a,b])=>this.asmG.add(this.add.circle(cx+a,y+b,3,0xD35400)));
      const ec={MSH:0x8B5E3C,GRN:0x22C55E,ONI:0xFBBF24,JAL:0xDC2626,OLV:0x1E3A2F};let ei=0;
      const ep=[[-11,3],[11,-7],[0,12],[-6,-10],[7,8]];
      ['MSH','GRN','ONI','JAL','OLV'].forEach(k=>{if(h.includes(k)&&ep[ei]){const[a,b]=ep[ei++];this.asmG.add(this.add.circle(cx+a,y+b,3,ec[k]));}});
    }
    this.asmG.add(this.add.text(cx,y+40,!h.includes('SAU')?'TAP SAU':!h.includes('CHZ')?'ADD CHZ':'LOAD IT!',{...PX(9),color:'#F59E0B'}).setOrigin(0.5));
    this.refreshBins();
  }

  drawOven(){
    const x=200,y=310,w=GAME_WIDTH-390,h=140;
    this.ovenX=x;this.ovenY=y;this.ovenW=w;this.ovenH=h;this.loadX=x+w-30;
    this.add.rectangle(x,y,w,h,COLORS.STEEL_BODY).setOrigin(0).setStrokeStyle(4,COLORS.STEEL);
    [[x+10,y+10],[x+w-10,y+10],[x+10,y+h-10],[x+w-10,y+h-10]].forEach(([a,b])=>this.add.circle(a,b,4,COLORS.STEEL_LIGHT).setStrokeStyle(1,0x57534E));
    this.add.text(x+w/2,y+12,'425°F  14s',{...PX(10),color:'#FF6B00'}).setOrigin(0.5,0);
    const bx=x+8,by=y+26,bw=w-16,bh=h-40;
    this.bX=bx;this.bY=by;this.bW=bw;this.bH=bh;
    this.add.rectangle(bx,by,bw,bh,COLORS.STEEL_BELT).setOrigin(0);
    this.add.rectangle(bx+16,by+6,bw-32,2,0x7F1D1D,0.55).setOrigin(0);
    this.add.rectangle(bx+16,by+14,bw-32,2,0x7F1D1D,0.35).setOrigin(0);
    this.add.circle(bx+bw/2,by+bh/2,70,0xFF6B00,0.06);
    for(let i=0;i<bh;i+=12){this.add.rectangle(bx,by+i,14,6,COLORS.RED,0.45).setOrigin(0);this.add.rectangle(bx,by+i+6,14,6,COLORS.GOLD,0.45).setOrigin(0);}
    this.add.text(bx+bw/2,by+bh-14,'←  ←  ←',{...PX(11),color:'#292524'}).setOrigin(0.5,0);
    this.add.text(x+w/2,y+h-10,'CONVEYOR OVEN',{...PX(7),color:'#44403C'}).setOrigin(0.5,0);
    this.ovenC=this.add.container(0,0);
  }

  onLoad(){
    if(this.gameOver||!this.currentPizza.includes('SAU')||!this.currentPizza.includes('CHZ')||this.ovenPizzas.length>=6)return;
    this.sfx.play('load');if(this.player)this.player.moveTo(this.loadX,300);
    const tops=[...this.currentPizza],cy=this.bY+this.bH/2+5;
    const g=this.add.container(this.bX+this.bW-25,cy);
    const base=this.add.circle(0,0,20,0xD4A030).setStrokeStyle(3,0xB8860B);g.add(base);
    if(tops.includes('SAU'))g.add(this.add.circle(0,0,14,0xB91C1C,0.4));
    if(tops.includes('CHZ'))g.add(this.add.circle(0,0,10,0xCA8A04,0.35));
    if(tops.includes('PEP'))[[-5,-4],[5,0],[-2,7]].forEach(([a,b])=>g.add(this.add.circle(a,b,3,0xD35400)));
    const tt=this.add.text(0,28,'RAW',{...PX(8),color:'#3B82F6'}).setOrigin(0.5);g.add(tt);
    this.ovenC.add(g);
    this.ovenPizzas.push({container:g,base,tt,toppings:tops,progress:0,state:'raw',tw:false,ta:0});
    this.currentPizza=[];this.refreshPizza();
    if(this.hintStep===3)this.advanceHint();
  }

  updateOven(d){
    const rm=[];
    const rx=this.bX+this.bW-25; // right entry
    const parkX=this.bX-10;      // pizza center PAST belt edge — hangs half off
    this.ovenPizzas.forEach((p,i)=>{
      if(p.state==='falling')return; // don't update falling pizzas
      p.progress+=d/OVEN_TIME;
      // Move pizza R→L, but PARK at edge (never goes past parkX)
      const targetX=rx-(rx-parkX)*Math.min(p.progress/P_DONE,1);
      p.container.x=Math.max(targetX,parkX);
      const parked=p.container.x<=parkX+2;
      if(!parked){
        // Still on belt — normal states
        if(p.progress<OVEN_RAW){p.state='raw';p.base.setFillStyle(0xD4A030).setStrokeStyle(3,0xB8860B);p.tt.setText('RAW '+Math.ceil((OVEN_RAW-p.progress)*OVEN_TIME/1000)+'s').setColor('#3B82F6');}
        else if(p.progress<OVEN_COOK){p.state='cooking';p.base.setFillStyle(0x92400E).setStrokeStyle(3,0x78350F);p.tt.setText('COOK '+Math.ceil((OVEN_COOK-p.progress)*OVEN_TIME/1000)+'s').setColor('#F59E0B');}
        else{p.state='done';p.base.setFillStyle(0x78350F).setStrokeStyle(3,0xEF4444);p.tt.setText('GRAB!').setColor('#EF4444').setFontSize('11px');}
      }else{
        // PARKED at edge — hangs off, teetering, still grabbable
        if(!p.parkTime)p.parkTime=0;
        p.parkTime+=d;
        if(p.parkTime<4000){p.state='done';p.base.setFillStyle(0x78350F).setStrokeStyle(3,0xEF4444);p.tt.setText('GRAB!').setColor('#EF4444').setFontSize('12px');}
        else{p.state='burned';p.base.setFillStyle(0x1C1917).setStrokeStyle(3,0x7F1D1D);p.tt.setText('BURN!').setColor('#7F1D1D').setFontSize('12px');}
      }
    });
    // PUSH-OFF: if 2+ pizzas parked at edge, oldest gets pushed off with fall animation
    // Also: single pizza falls after 8s parked (can't sit forever)
    const parked=this.ovenPizzas.filter(p=>p.state!=='falling'&&p.container.x<=parkX+2);
    if(parked.length>=2){
      parked.sort((a,b)=>(b.parkTime||0)-(a.parkTime||0));
      this.fallPizza(parked[0]);
    } else if(parked.length===1&&(parked[0].parkTime||0)>8000){
      this.fallPizza(parked[0]);
    }
  }

  fallPizza(p){
    p.state='falling';
    this.sfx.play('drop');
    const fx=p.container.x, fy=p.container.y;
    // Animate pizza tumbling off
    this.tweens.add({
      targets:p.container,
      y:fy+140,
      x:fx-50,
      angle:{from:0,to:180+Math.random()*180},
      scaleX:0.5,scaleY:0.3,
      alpha:0.4,
      duration:700,
      ease:'Quad.easeIn',
      onComplete:()=>{
        const idx=this.ovenPizzas.indexOf(p);
        if(idx>=0){p.container.destroy();this.ovenPizzas.splice(idx,1);}
        this.dropPizza();
      }
    });
    // Splatter: sauce, cheese, toppings fly everywhere
    const splatColors=[0xC0392B,0xEAB308,0xD35400,0x8B5E3C,0x22C55E,0xDC2626,0x1E3A2F];
    for(let i=0;i<12;i++){
      const c=splatColors[Math.floor(Math.random()*splatColors.length)];
      const sz=3+Math.random()*6;
      const splat=this.add.circle(fx,fy,sz,c,0.9);
      this.tweens.add({
        targets:splat,
        x:fx-80+Math.random()*100,
        y:fy+40+Math.random()*120,
        alpha:0,
        scaleX:0.2,scaleY:0.2,
        duration:500+Math.random()*400,
        ease:'Quad.easeOut',
        onComplete:()=>splat.destroy()
      });
    }
    // Sauce puddle on floor
    const puddle=this.add.ellipse(fx-30,fy+140,50,16,0xC0392B,0.6);
    this.tweens.add({targets:puddle,alpha:0,duration:2000,delay:300,onComplete:()=>puddle.destroy()});
  }

  onGrab(){
    if(this.gameOver)return;let bI=-1,bX=99999;
    this.ovenPizzas.forEach((p,i)=>{if((p.state==='done'||p.state==='burned')&&p.container.x<bX){bI=i;bX=p.container.x;}});
    if(bI>=0){const pz=this.ovenPizzas[bI];if(this.customers.length>0){const c=this.customers[0];const pS=new Set(pz.toppings),oS=new Set(c.order);if(pS.size===oS.size&&[...oS].every(k=>pS.has(k))){this.sfx.play('grab');const pt=c.del?2500:(this.h1?800:1500);this.addHR(pz.toppings,c.del,pt);if(c.driverG)c.driverG.destroy();
        // Flash completed order GREEN before removing
        const sx=this.qx+85;
        const flash=this.add.rectangle(sx-4,this.qy+2,this.qSlotW-8,50,0x10B981,0.3).setOrigin(0);
        const done=this.add.text(sx+this.qSlotW/2-4,this.qy+20,'DONE',{...PX(14),color:'#10B981'}).setOrigin(0.5);
        this.time.delayedCall(400,()=>{flash.destroy();done.destroy();});
        c.g.destroy();this.customers.splice(0,1);this.refreshQ();if(c.del&&this.delCar){this.delCar.setFillStyle(0x10B981);this.time.delayedCall(400,()=>this.delCar.setFillStyle(0xFFFFFF));}if(this.hintStep===4)this.advanceHint();
      }else{
        // REMAKE — wrong toppings, pizza is trashed, customer stays, clock keeps running
        this.sfx.play('wrong');
        if(this.wf)this.wf.destroy();
        this.wf=this.add.text(GAME_WIDTH/2,GAME_HEIGHT/2-60,'REMAKE!',{...PX(22),color:'#EF4444'}).setOrigin(0.5).setDepth(100);
        const sub=this.add.text(GAME_WIDTH/2,GAME_HEIGHT/2-35,'Wrong toppings — make it again!',{...PX(8),color:'#F59E0B'}).setOrigin(0.5).setDepth(100);
        this.time.delayedCall(1200,()=>{if(this.wf)this.wf.destroy();sub.destroy();});
        // Toss the bad pizza with a mini splatter
        const fx=pz.container.x,fy=pz.container.y;
        for(let i=0;i<8;i++){
          const sc=[0xC0392B,0xEAB308,0xD35400,0x8B5E3C,0x22C55E][Math.floor(Math.random()*5)];
          const sp=this.add.circle(fx,fy,2+Math.random()*4,sc,0.8);
          this.tweens.add({targets:sp,x:fx-40+Math.random()*80,y:fy+20+Math.random()*60,alpha:0,duration:400+Math.random()*300,onComplete:()=>sp.destroy()});
        }
        // Flash the order panel red
        const rsx=this.qx+85;
        const rf=this.add.rectangle(rsx-4,this.qy+2,this.qSlotW-8,50,0xEF4444,0.25).setOrigin(0);
        this.time.delayedCall(800,()=>rf.destroy());
      }}pz.container.destroy();this.ovenPizzas.splice(bI,1);}
    else{let bi=-1,bx=99999;this.ovenPizzas.forEach((p,i)=>{if(p.state==='burned'&&p.container.x<bx){bi=i;bx=p.container.x;}});if(bi>=0){this.ovenPizzas[bi].container.destroy();this.ovenPizzas.splice(bi,1);}}
  }

  drawHeatRack(){this.hrY=515;this.add.rectangle(20,this.hrY,GAME_WIDTH-40,22,0x292524).setOrigin(0).setStrokeStyle(2,0x57534E);this.add.text(30,this.hrY+5,'HEAT RACK',{...PX(9),color:'#A8A29E'});for(let i=0;i<5;i++)this.add.circle(300+i*80,this.hrY+11,9,0x1C1917,0.3).setStrokeStyle(1,0x44403C);this.hrC=this.add.container(0,0);}

  addHR(tops,del,pt){const si=this.hrPizzas.length;if(si>=5)return;const px=300+si*80,py=this.hrY+11;const g=this.add.container(px,py);g.add(this.add.circle(0,0,12,0x78350F).setStrokeStyle(2,0xB8860B));g.add(this.add.circle(0,0,8,0x7F1D1D,0.5));g.add(this.add.text(0,-1,del?'🚗':'✓',{fontSize:'10px',color:'#10B981'}).setOrigin(0.5));this.hrC.add(g);this.hrPizzas.push({g,timer:pt,tops,del});}

  updateHR(d){const rm=[];this.hrPizzas.forEach((p,i)=>{p.timer-=d;if(p.timer<=0){this.score+=15;this.sfx.play('score');this.scoreText.setText('$'+this.score);this.progressBar.width=(GAME_WIDTH-6)*Math.min(this.score/ROLEX,1);this.scoreText.setColor('#34D399');this.time.delayedCall(200,()=>this.scoreText.setColor('#10B981'));this.checkLevel();this.checkHelpers();rm.push(i);}});for(let i=rm.length-1;i>=0;i--){this.hrPizzas[rm[i]].g.destroy();this.hrPizzas.splice(rm[i],1);this.hrPizzas.forEach((p,j)=>{p.g.x=300+j*80;});}}

  drawCutGrab(){
    const gx=80,gy=330;
    const grab=this.add.rectangle(gx,gy,130,40,COLORS.GREEN).setStrokeStyle(3,COLORS.GREEN_DARK).setInteractive();
    this.add.text(gx,gy,'GRAB',{...PX(13),color:'#FFFFFF'}).setOrigin(0.5);
    grab.on('pointerdown',()=>{grab.setFillStyle(0x047857);this.time.delayedCall(100,()=>grab.setFillStyle(COLORS.GREEN));this.onGrab();});
    const cx=20,cy=380;
    this.add.rectangle(cx,cy,120,70,0x4B5563).setOrigin(0).setStrokeStyle(2,0x9CA3AF);
    this.add.rectangle(cx+15,cy+22,80,3,0xD1D5DB).setOrigin(0).setAngle(8);
    this.add.text(cx+60,cy+38,'CUT',{...PX(11),color:'#FFFFFF'}).setOrigin(0.5);
    this.add.text(cx+85,cy+66,'TABLE',{...PX(9),color:'#D1D5DB'}).setOrigin(0.5);
  }

  drawLoadBtn(){
    const lx=GAME_WIDTH-60,ly=385;
    const load=this.add.rectangle(lx,ly,80,48,COLORS.GOLD).setStrokeStyle(3,COLORS.GOLD_DARK).setInteractive();
    this.add.text(lx,ly-4,'LOAD',{...PX(12),color:'#78350F'}).setOrigin(0.5);
    this.add.text(lx,ly+14,'←',{...PX(14),color:'#78350F'}).setOrigin(0.5);
    load.on('pointerdown',()=>{load.setFillStyle(0xD97706);this.time.delayedCall(100,()=>load.setFillStyle(COLORS.GOLD));this.onLoad();});
  }

  drawFrontCounter(){const y=GAME_HEIGHT-60;this.add.rectangle(10,y,GAME_WIDTH-20,24,COLORS.WOOD).setOrigin(0).setStrokeStyle(3,0xB45309);this.add.text(20,y+6,'COUNTER',{...PX(10),color:'#FDE68A'});this.add.text(GAME_WIDTH-130,y+6,'REGISTER',{...PX(8),color:'#D97706'});this.customerContainer=this.add.container(0,0);this.drawCar(GAME_WIDTH-100,GAME_HEIGHT-32);}

  drawCar(x,y){this.delCar=this.add.rectangle(x-25,y,50,14,0xFFFFFF).setOrigin(0).setStrokeStyle(2,0xCCCCCC);this.add.rectangle(x-14,y-10,28,11,0xF1F5F9).setOrigin(0).setStrokeStyle(2,0xCCCCCC);this.add.rectangle(x-10,y-15,22,5,COLORS.RED).setOrigin(0);this.add.text(x+1,y-13,'555',{...PX(4),color:'#FFFFFF'}).setOrigin(0.5,0);this.add.circle(x-16,y+14,4,0x1E293B);this.add.circle(x+16,y+14,4,0x1E293B);}

  drawPlayer(){this.player=new Player(this,GAME_WIDTH/2,290);}
  drawWatermark(){this.add.text(GAME_WIDTH-10,GAME_HEIGHT-10,'v1.6',{...PX(7),color:'#64748B'}).setOrigin(1,1);}
}
