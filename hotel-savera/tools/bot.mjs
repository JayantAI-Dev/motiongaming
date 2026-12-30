// A robot guard that plays by the rules a person sees. Used by tools/sim.mjs and by ?auto in the browser.
// skill 0..1: how soon it notices somebody and how fast it turns
export function makeBot(grid, skill = 1, seed = 1) {
 const R=(()=>{let s=seed*77+1;return()=>{s=(s*16807)%2147483647;return s/2147483647}})(); const SP={}; let yaw=null,pitch=0,T=null,F=null,ft=0; const bot={ why:'' };
 bot.step=(n,I,dt)=>{ const P=n.p,s=n.st; let mx=0,mz=0,run=false,wind=0,toggle=false,want=null,wp=0; if(yaw==null)yaw=P.yaw; if(!s)return;
  // target
  let q=null; if(s.k==='free'){const g=n.ghosts[s.who];if(g&&g.here)q=[g.x,1.3,g.z]} else {const L2=s.T.filter(t=>!t.done&&t.p&&(!t.pic||t.odd));if(s.seq)q=L2[0]&&L2[0].p;else{let bd=1e9;for(const t of L2){const d=grid.dist(n.pf,t.p[0],t.p[2]);const dd=Math.min(d,Math.hypot(t.p[0]-P.x,t.p[2]-P.z)+ (d>90?3:0));if(dd<bd){bd=dd;q=t.p}}}}
  if(n.hid){ // wait until nobody is about
    const near=Object.values(n.ghosts).some(g=>g.here&&g.fd<11&&(g.see||g.fd<9));bot.h=(bot.h||0)+dt;const go=s.k==='hide'?false:bot.h>2&&!near;Object.assign(I,{mx:0,mz:go?1:0,yaw,pitch:0,ay:yaw,ap:0,run:false,wind:0,toggle:false});return }
  bot.h=0; let nook=null; const G=Object.values(n.ghosts).filter(g=>g.here);
  if(s.k==='hide'||G.some(g=>(g.k==='captain'||g.k==='tc')&&!g.run&&(g.st==='mad'||g.see&&g.d<9||g.fd<(4+4*skill)))){let bd=s.k==='hide'?99:14;const mad=G.find(g=>g.k==='captain'||g.k==='tc');for(const h of n.hides){const ex=h.x+Math.sin(h.ry)*1.15,ez=h.z+Math.cos(h.ry)*1.15,d=grid.dist(n.pf,ex,ez);if(mad&&mad.see&&mad.d<4.5&&d>1.5)continue;if(d<bd&&!(mad&&Math.hypot(mad.x-ex,mad.z-ez)<Math.min(d,5)&&s.k!=='hide')){bd=d;nook=h}}if(nook)q=nook.p}
  let still=false; const gs=Object.values(n.ghosts).filter(g=>g.here); let threat=null;
  for(const g of gs){ const d=Math.hypot(g.x-P.x,g.z-P.z); g._seen=(d<9&&grid.los(P.x,P.z,g.x,g.z))||d<3.5?(g._seen||0)+dt:0; if(g._seen<(.9-.5*skill))continue;
   if(g.run)continue; if(g.k==='passenger'){if(n.torch.on)toggle=true;still=true} if(g.k==='miner'&&g.fd<4.5)still=true; if(g.k==='sister'){bot.away=g}
   if(g.k==='babu'&&!g.give&&d<8)threat=threat||g; if(g.k==='pinto'&&(g.st!=='hunt')&&d<10)threat=g; if(g.k==='cook'&&!g.give&&g.fd<4.5)still=true; if(g.k==='roshni'&&!g.give&&d<9){if(n.torch.on)toggle=true} }
  const bride=gs.some(g=>g.k==='passenger'&&!g.run||g.k==='roshni'&&(g._seen>.4||g.fd<6)); const freeR=s.k==='free'&&s.who==='roshni'; if(freeR&&n.torch.on)toggle=true; if(!bride&&!freeR&&!n.torch.on&&!toggle)toggle=true; if(bride&&!n.torch.on)toggle=false; if(threat&&!n.torch.on&&!bride){toggle=true}
  if(q){ const d=Math.hypot(q[0]-P.x,q[2]-P.z); if((ft-=dt)<=0||!F||T!==q){ // field to a cell near q
     let gx=q[0],gz=q[2];if(s.k!=='free'&&s.k!=='go'&&s.k!=='stay'&&s.k!=='run'){const key=q.join();if(!SP[key]){let b=null,bd=1e9;for(let r=.5;r<1.9;r+=.15)for(let a=0;a<24;a++){const X=q[0]+Math.sin(a/24*6.283)*r,Z=q[2]+Math.cos(a/24*6.283)*r;if(grid.sdf(X,Z)<.29||!grid.los(X,Z,X+(q[0]-X)*.75,Z+(q[2]-Z)*.75))continue;const c=Math.abs(r-1.1);if(grid.dist(n.pf,X,Z)<90&&c<bd){bd=c;b=[X,Z]}}if(!b){bot.why='unreachable '+key+' '+s.text;return};SP[key]=b}[gx,gz]=SP[key]}
     F=grid.field(gx,gz,F||new Float32Array(grid.cw*grid.ch));ft=.5;T=q}
   const see=grid.los(P.x,P.z,P.x+(q[0]-P.x)*.75,P.z+(q[2]-P.z)*.75); const near=s.k==='go'||s.k==='stay'?1.0:s.k==='free'?(1.0):1.5; const go=!(d<near&&see); 
   const o=grid.step1(F,P.x,P.z,{}); let tx=o.x,tz=o.z; if(d<near+.2&&see){tx=q[0];tz=q[2]} const wy=Math.atan2(-(tx-P.x),-(tz-P.z)); want=wy; if(!go||d<1.9&&see){want=Math.atan2(-(q[0]-P.x),-(q[2]-P.z));wp=Math.atan2(q[1]-1.62,d)}
   if(go){const e=wy-yaw;mx=-Math.sin(e);mz=Math.cos(e)} if(s.k==='free'&&s.who==='cook'){mx*=.5;mz*=.5} }
  if(still){mx=mz=0} 
  if(threat){want=Math.atan2(-(threat.x-P.x),-(threat.z-P.z));wp=-.05;if(threat.k==='pinto'&&threat.d<4){mz=-1;mx=0}else{mx=mz=0} if(threat.give){} }
  else if(s.k==='free'&&s.who==='babu'&&q){want=Math.atan2(-(q[0]-P.x),-(q[2]-P.z));wp=-.1;if(grid.los(P.x,P.z,q[0],q[2])){const d=Math.hypot(q[0]-P.x,q[2]-P.z);if(d<=1.2)mx=mz=0}}
  if(n.torch.on&&n.torch.c<.25)n._w=1;if(n.torch.c>.9)n._w=0; if(n._w&&!still&&!(s.k==='free'&&s.who==='cook'))wind=1;
  if(nook&&s.k!=='hide'){run=Math.hypot(nook.p[0]-P.x,nook.p[2]-P.z)>1.9;wind=0}if(s.k==='run'){run=true;wind=0;mz=1;mx=0;still=false} if(s.lim){wind=0;run=n.focus?false:true}
  // the nurse: turn the other way. The bride behind: no quick turns
  const N=gs.find(g=>g.k==='sister'&&!g.run&&g.see); if(N&&n.off(N.x,N.z)<.95&&(N._seen||0)>(.6-.4*skill)){const b=Math.atan2(-(N.x-P.x),-(N.z-P.z));let e=yaw-b;e=Math.atan2(Math.sin(e),Math.cos(e));want=b+(e<0?-1.35:1.35);mz=mx=0}
  const C=gs.find(g=>g.k==='churail'&&!g.run); if(C&&want!=null&&skill>.5){let e=want-C.ref;e=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(e)>1.3){want=C.ref+Math.sign(e)*1.25;mz=mx=0}} else if(C&&want!=null){let e=want-C.ref;e=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(e)>1.5){want=C.ref+Math.sign(e)*1.45;mz=mx=0}}
  if(want!=null){let e=want-yaw;e=Math.atan2(Math.sin(e),Math.cos(e));const r=(2.2+2.5*skill)*dt;yaw+=Math.max(-r,Math.min(r,e+(R()-.5)*.04));pitch+=(wp-pitch)*Math.min(1,dt*6)}
  Object.assign(I,{mx,mz,yaw,pitch,ay:yaw,ap:pitch,run,wind,toggle}) };
 return bot }
