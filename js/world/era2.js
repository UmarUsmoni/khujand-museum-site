/* 1220: Timur Malik holds the citadel and the island fort, his covered boats attack the causeway that captives have to build. */
import{Mesh,noise,rng,smooth}from'./geo.js?v=5.1';
import{height}from'./land.js?v=5.1';
import{crown,plate,resample,sweep,teeth}from'./forts.js?v=5.1';
import{banner,hull}from'./props.js?v=5.1';

// X, Z: the island; mat: 1 adobe 2 brick 3 stone 4 wood 6 cloth 7 glow 8 metal 10 tile
const{PI,hypot,cos,sin,atan2,abs}=Math,G=1.5,X=-45,Z=-32.65,
 K=(h,mat=0)=>({c:[h>>16,h>>8&255,h&255],mat}),CLAY=K(0xd0a87a,1),BRK=K(0xc89468,2),PALE=K(0xe6c094,2),OAK=K(0x8c6642,4),DARK=K(0x2c1f1c),LAMP=K(0xffba5c,7),ROCK=K(0xa89e92,3),STEEL=K(0xb2aa9e,8),FELT=K(0xe6dece,6),RED=K(0xb03c2c),
 M=(s,o)=>new Mesh().style({...s,...o}),R4=(x,z,a,b)=>[[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]],
 beam=(m,a,b,w=.16,top=0)=>{let[x,y,z]=b.map((v,i)=>v-a[i]),l=hypot(x,y,z);return m.save().move(...a).turn(atan2(x,z)).tilt(Math.acos(y/l)).box(w,l,w,{top}).restore()},
 face=(m,s,x,y,z,a,d,w,h,u=0)=>m.save().style(s).move(x,y,z).turn(a).quad([u-w/2,0,d],[u+w/2,0,d],[u+w/2,h,d],[u-w/2,h,d]).restore(),
 arch=(m,s,w,h,z,d=.1)=>plate(m.style(s),[[-w/2,0],[w/2,0],[w/2,h*.55],[w*.34,h*.82],[0,h],[-w*.34,h*.82],[-w/2,h*.55]],d,{z,back:false}),
 // camps: x, z, tents, radius; fires: x, y, z, size; engines: x, z, target
 CAMPS=[[-50,32,12,10.6],[-61,-2,5,4.7],[-14,39,7,6],[53,35,10,8.4],[58,6,8,7.2]],
 BLAZE=[...CAMPS.map(([x,z])=>[x,.3,z,1.4]),[-57,.5,-19,1.7],[-31,.3,-17,1.3],[30.7,.5,-44,1],[54.2,.5,-44.3,1],[40,.3,-8,.9],[63.4,.3,21.7,.9],[-6,10,7.6,2.4],[17.5,9,-6.5,2.2],[22,8.4,9,1.5],[-20,1.6,1.4,1.4],[62,2.6,-13,2.3],[67,2,-5,1.8],[37.5,2,18,1.2]],
 ENGINES=[[-37,1,-15,6,6.5],[-62,-15,-51,-1,-26],[-2,34,4,8,17],[31,35,24,8,17],[-52,-10,-41,-1,-26.5],[-36,13.5,-15,8,13]],
 hurt=(x,z)=>x>-12?1:1-(9*smooth(5,2.4,abs(z-8))*(.5+.36*noise(z*1.7,5))|0)/9; // breach
let fine;

export const SPOTS={island:[-44,13,-33],boats:[-64,2,-27],causeway:[-25,4,-25],thrower:[-62,6,-15],gate:[14,15,17],camp:[-54,6,33]};

export function paint(g){
 g.speckle(1500,41,['#6d5a40','#7f6b4a','#57482f','#8d7650'],.3,4.5,.1);g.fillStyle='#b8895a';g.fillRect(-14,-13,44,30);
 for(let w of[6.5,3])for(let p of[[[14,18],[14,30],[10,41],[14,54]],[[-68,15.5],[-21.5,-21]],[[-74,47],[12,47],[74,46]],[[34,22],[46,20],[47,-7],[74,-12]],[[-20,10],[-43,27]]])g.path(p,w,'#b89a70',.45);
 // soot, light of the fires
 for(let[x,y,z,s]of BLAZE){let r=s*(y>1?2.8:5.5),c=y>1?'30,20,16':'255,145,65',q=g.createRadialGradient(x,z,0,x,z,r);q.addColorStop(0,`rgb(${c},.8)`);q.addColorStop(1,`rgb(${c},0)`);g.fillStyle=q;g.fillRect(x-r,z-r,r*2,r*2)}
}

const city=(T)=>{ // T: battlements
 let m=new Mesh(),top={first:2,last:2,drop:10.7,pitch:fine?1.5:2.2,delay:()=>0},A=R4(8,2,22,15),Q=resample(A,2.4).concat(resample([A[3],A[0]],.9).slice(1)),F=R4(X,Z,8.4,2.8),y=(x,z,p)=>G+(p>1?p*hurt(x,z):p);
 let tower=(x,z,r,h,y=G,s=BRK,n=10)=>{
  let q=r*.78,u=r*.85,at={x,y,z},seg=fine&&r>2?16:10;
  m.style(CLAY).lathe([[r+.35,-2.6],[r,.5],[u,h*.52]],seg,at).style(s).lathe([[u,h*.52],[q,h-1.5],[q+.28,h-1.1],[q+.28,h],[q-.25,h],[q-.25,h-1],[0,h-1]],seg,at);
  for(let a=0;a<6;a+=.9)face(m,DARK,x,y+h*.66,z,a,r*.82+.04,.26,.8);T.push(...crown(x,z,q,n,{...top,y:y+h,delay:0}));
 };
 sweep(m.style(CLAY),Q,[[2.6,-2.4],[1.45,3.8],[1.15,3.9]],{y});sweep(m.style(BRK),Q,[[1.15,3.9],[1,7],[.5,7],[.5,6],[-1.3,6],[-1.6,-.4]],{y});
 T.push(...teeth(Q,{...top,off:.75,y:(x,z)=>y(x,z,7),skip:(x,z)=>hurt(x,z)<.97}));
 for(let[x,z,r]of[[-14,-13,3.2],[1,-13.3,2.7],[16,-13.3,2.7],[30,-13,3.2],[30.3,2,2.7],[30,17,3.3],[0,17.3,2.7],[-14,17,3.5],[-14.3,-1.5,2.7]])tower(x,z,r,5.5+r*1.22);
 // gate
 for(let s of[6.8,21.2])tower(s,17.4,4.3,11.4,.5,BRK,13);
 m.box(10,10.4,5.4,{x:14,y:-.6,z:16.6}).save().move(14,.3,19.3);T.push(...teeth([[18,18.9],[10,18.9]],{...top,y:9.8}));arch(m,PALE,5.8,8.4,0,.5);arch(m,DARK,4.5,6.8,.24);arch(m,OAK,3.9,5.7,.32).restore();
 // island fort with its gate and landing stage
 sweep(m.style(CLAY),F,[[1.6,-3],[.6,1.2],[.35,5.4],[0,5.4],[0,4.4],[-.9,4.4],[-1,.8]],{closed:true,y:(x,z,p)=>p});m.box(1.6,6.6,3.4,{x:X-8.8,z:Z,tx:.8}).box(5,9,3.6,{x:X+1,z:Z,tx:.9,tz:.9});
 T.push(...teeth(F,{...top,closed:true,off:.18,y:5.4}),...teeth(R4(X+1,Z,2,1.4),{...top,closed:true,y:9}));for(let p of F)tower(...p,2,7.6,.2,CLAY,7);
 m.save().move(X-9.6,.9,Z).turn(-PI/2);arch(m,DARK,1.8,3,0).restore().style(OAK).box(5.4,.3,1.8,{x:X-13,y:-.75,z:Z});for(let k=0;k<4;k++)face(m,LAMP,X+1,6,Z,(k>>1)*-PI/2,k&2?2.4:1.72,.4,1,k%2?.8:-.8);
 // causeway, ends 8 m before the island
 sweep(m.style({...ROCK,delay:.5}),resample([[-21.5,-21],[-27.5,-28]],1),[[2.9,-4],[1.7,-.3],[.8,.05],[-.8,.05],[-1.7,-.3],[-2.9,-4]],{y:(x,z,p,u,o)=>p+noise(x*2+o,z*2)*.5-smooth(6.5,9,u)*1.4});return m;
},

// minaret, mosque, bazaar: bare brick, no tiles in 1220
town=()=>{
 let m=M(BRK,{delay:.3}),at={x:-4,y:G,z:-8},dome=(r,h,s,seg)=>m.style(s).lathe([[r,h],[r*1.03,h+r*.25],[r*.9,h+r*.7],[r*.6,h+r*1.08],[0,h+r*1.42]],seg);
 m.lathe([[2.2,-.5],[1.7,5.5],[1.42,11],[1.22,15.4],[1.7,16.1],[1.7,16.7],[1.2,16.7]],14,at).lathe([[1.62,18.3],[1.62,18.7],[1.1,19.5],[0,20.8]],14,at);for(let a=0;a<6;a+=PI/4)m.box(.3,1.7,.3,{x:-4+cos(a)*1.3,y:18.2,z:-8+sin(a)*1.3,top:0});
 for(let[r,y,h,s]of[[1.76,5,.5,PALE],[1.57,9,.9,PALE],[1.28,14.8,.5,K(0x3e9e9e,10)],[.95,16.7,1.7,LAMP]])m.style(s).tube(r,r*.985,h,14,{...at,y:G+y,top:0});
 m.save().move(5,G,-3.4).turn(-PI/2).style(BRK).box(9.4,5.6,8.6,{y:-.5}).tube(3.5,3.4,1.9,12,{y:5}).box(7.2,9,1.6,{y:-.5,z:4.9});dome(3.4,6.9,PALE,18);arch(m,PALE,5.8,7.6,5.72,.3);arch(m,DARK,4.7,6.6,5.86);face(m,LAMP,0,.1,0,0,5.93,1.3,2.3).restore();
 for(let[x,z,r]of[[14,4,2.7],[18,4,1.6],[10,4,1.6],[14,8,1.6],[14,0,1.6]]){m.save().move(x,G,z).style(BRK).box(r*2.15,r+1.5,r*2.15,{y:-.5});dome(r,r+1,CLAY,10);for(let k=0;k<4;k++)arch(m.turn(PI/2),k%2?LAMP:DARK,1.5,r*.75+.7,r*1.08);m.restore()}return m;
},

// houses: x, z, width, depth, height of the blocks
homes=[[[0,0,4.8,4.4,6.2],[-.9,-.6,2.7,2.9,8.3]],[[0,0,4.5,4.7,7.4]],[[-1,0,2.8,4.8,6],[1.4,-.7,2.4,3.2,7.8]],[[0,0,4.2,4.2,5.6]]].map((B,i)=>()=>{
 let m=new Mesh(),R=rng(i*7+3);for(let[x,z,w,d,h]of B){
  let S=(q,y)=>({y:y-3,pts:R4(x,z,q*w,q*d)});m.style(CLAY).loft([S(.5,0),S(.48,h),S(.43,h),S(.43,h-.4)]);
  for(let s=0;s<8;s++)if(R()<.75)face(m,R()<.55?LAMP:DARK,x,h-4.75,z,s*PI/2,(s&1?w:d)*.5+.01,.46,.66,(s>3?.22:-.25)*(s&1?d:w));
 }
 return i>2?m.style(CLAY).lathe([[1.75,2.5],[1.7,3.1],[1.2,3.9],[0,4.4]],10):m;
}),

// all look along +x
folk=(robe,hat,lean,kit,tip=2.1)=>{
 let m=M(K(0x4a3830),{sway:.34});for(let s of[-1,1])m.box(.16,.56,.15,{x:s*.03,z:s*.11,top:0});
 m.style({sway:0}).save().move(0,.5).roll(-lean).move(0,-.5).style(robe).lathe([[.28,.38],[.24,.95],[.25,1.32],[.07,1.5]],5).style(K(0xd6a078)).lathe([[.07,1.46],[.155,1.6],[.12,1.74]],5).style(hat).lathe([[.2,1.68],[0,tip]],5);kit?.(m);return m.restore();
},
foe=()=>folk(K(0x8c6850),STEEL,0,(m)=>plate(beam(m.style(OAK),[.2,.2,.3],[.3,3,.3],.06).style(RED),m.ring(.32,6,0,.9),.06,{z:-.32,sides:false})),
// bent, bareheaded, both arms round a dark stone on the back
captive=()=>folk(K(0x9e866a),K(0x33241d),.5,(m)=>{m.style(K(0x9e866a));for(let s of[-1,1])beam(m,[.06,1.34,s*.24],[-.42,1.62,s*.3],.1);m.style(K(0x6f6c70,3)).blob(.4,{x:-.42,y:1.46,sx:1.1,sy:.86,seg:6,rows:4});},1.82),
archer=()=>folk(K(0x38707c),K(0xecdcbc),0,(m)=>beam(beam(m.style(OAK),[.3,.6,0],[.55,1.2,0],.06),[.55,1.2,0],[.3,1.9,0],.06)),
steed=()=>{
 let m=M(K(0x86583a),{sway:.36});for(let x of[-.5,.5])for(let z of[-.16,.16])m.box(.16,.95,.14,{x,z,top:0});
 m.style({sway:0}).blob(.44,{y:1.18,sx:1.78,sy:.88,sz:.78,seg:6,rows:4,lump:.04});beam(beam(m,[.5,1.2,0],[1.05,1.95,0],.3),[.96,2,0],[1.52,1.62,0],.21,1).style(DARK);return beam(beam(m,[-.72,1.4,0],[-.98,.55,0],.14),[.4,1.55,0],[.92,2.14,0],.1);
},
rider=()=>steed().move(-.05,.72).add(foe(),{sway:0}).move(.3,.5,-.35).add(torch()),
ger=()=>face(M(FELT).lathe([[1.62,-.3],[1.68,1.15],[.45,2.1]],10).style(DARK).lathe([[.45,2.08],[0,2.25]],6).style(RED).tube(1.71,1.71,.14,10,{y:1,top:0}).box(1.1,1.4,.2,{y:-.1,z:1.58}),LAMP,0,0,0,0,1.7,.66,1.1),
wain=()=>{
 let m=M(K(0x3a322e,6)).blob(1,{y:1.15,sx:1.35,sy:.95,sz:.8,seg:7,rows:4,lump:.06}).style(OAK).box(2.8,.2,1.4,{y:.8});
 for(let z of[-.86,.86])plate(beam(m,[1.2,.85,z*.5],[3.2,.5,z*.5],.1),m.ring(.72,8,0,.72),.1,{z,sides:false});return m;
},
engine=()=>{ // trestle and the team; the beam and the ropes swing on their own
 let m=M(OAK),n=fine?12:10,p=folk(RED,STEEL,-.3);for(let z of[-1,1]){for(let x of[-1,1])beam(m,[x*1.8,-.3,z*1.6],[x*.2,4.8,z],.26);beam(beam(m,[-1.3,1.5,z*1.4],[1.3,1.5,z*1.4]),[z*1.3,1.5,-1.4],[z*1.3,1.5,1.4])}
 beam(m,[0,4.6,-1.4],[0,4.6,1.4],.3);for(let k=0;k<n;k++){let[x,z]=at(k,n);m.save().move(x,0,z).turn(PI-z/x).add(p,{sway:.9}).restore()}return m;
},
at=(k,n)=>{let a=(k-n/2+.5)*.17,q=2.8+k%2*1.3;return[.4+cos(a)*q,sin(a)*q]},
arm=()=>beam(beam(beam(M(OAK),[2.4,0,0],[0,0,0],.4),[0,0,0],[-7.6,0,0],.28).style(FELT),[-7.6,0,0],[-9.6,-1.9,0],.1).blob(.34,{x:-9.7,y:-2,seg:5,rows:3}),
ropes=()=>{let m=M(FELT,{sway:.2}),n=fine?12:10;for(let k=0;k<n;k++){let[x,z]=at(k,n);beam(m,[-1.5,3.5,0],[x-4.3,.1,z],.05)}return m},
stakes=()=>{let m=beam(M(OAK),[-1.5,1.2,-.18],[1.5,1.2,-.18],.14);for(let k=0;k<7;k++)m.box(.38,2+k*5%4*.16,.2,{x:-1.32+k*.44,y:-.3,tx:.2,top:0});return m},
ladder=()=>{let m=M(OAK);for(let z of[-.4,.4])beam(m,[0,0,z],[2.7,9.2,z],.13);for(let k=1;k<12;k++)beam(m,[k*.225,k*.767,-.4],[k*.225,k*.767,.4],.1);return m},
tug=()=>beam(M(OAK),[0,0,0],[0,6,0],.13).style({...DARK,sway:.25}).lathe([[.12,5.9],[.45,5.4],[.36,4.4],[.1,3.7]],7),
barge=()=>{ // roof of felt and clay against fire
 let m=hull(new Mesh(),5.8,1.9,.7,[116,82,56],8).style(K(0xb4a288,1)).blob(1,{y:.62,sx:2.3,sy:.95,sz:.86,lump:.05}).add(torch());
 for(let s of[0,PI]){m.save().turn(s);for(let k=-2;k<3;k++)beam(face(m,DARK,k*.75,.95,0,0,.84-k*k*.06,.24,.3).style(OAK),[k*.8+.1,.5,.8],[k*.8-.4,-.25,2.3],.08);m.restore()}return m;
},
flame=()=>{
 let m=M(K(0xffb030,7),{sway:.6});for(let[x,z,r,h]of[[0,0,.3,1.6],[.22,.1,.2,1],[-.2,.12,.2,1.2]])m.lathe([[r*.8,0],[r,h*.25],[0,h]],4,{x,z});
 for(let k=0;k<m.c.length;k+=4)m.c[k+1]-=m.p[k/4*3+1]*90;return m;
},
torch=()=>beam(M(OAK),[0,0,0],[0,2.4,0],.09).style(K(0xff8c2a,7)).lathe([[.1,2.3],[.2,2.55],[0,3.1]],5),stone=()=>M(ROCK).blob(.5,{y:.2,sy:.8,seg:5,rows:3,lump:.3}),flag=()=>banner([236,178,62],4.6,2.2,1.1);

export function build({add,puffs,tier}){
 fine=tier>1;let R=rng(1220),r=(a,b)=>a+(b-a)*R(),j=(a)=>r(-a,a),T=[],P=[],S=new Map(),one=[{x:0,z:0}],burnt=[.24,.19,.18],
  // each: n numbers at a time
  I=(f,x,z,ry=0,s=1,o)=>{let q={x,z,y:height(x,z)-.12,ry,s,delay:.7,...o};S.has(f)?S.get(f).push(q):S.set(f,[q]);return q},
  man=(f,x,z,ry,o,t=r(.66,1.12))=>I(f,x,z,ry,r(.94,1.1),{mode:1,delay:r(.8,.95),tint:[t*r(.95,1.15),t,t*r(.85,1)],...o}),
  each=(n,l,f)=>{for(let i=0;i<l.length;i+=n)f(...l.slice(i,i+n))},
  puff=(x,y,z,dx,dy,dz,rate,kind,size,a,c,seed=R())=>P.push({x,y,z,dx,dy,dz,rate,kind,size,a,c,seed});
 add(city(T),one);for(let q of T)if(q.x<-30)q.tint=[1.06,1.2,1.3];let m=M(BRK);for(let k=0;k<=fine;k++)m.box(.92,.72-k*.3,.5,{y:k*.72,tx:1-k*.9,top:0});add(m,T);add(town(),one);
 // houses: 1 to 4 kinds, 5 to 8 burnt
 [...'213214004451000432000321000010120000381020111150432322'].forEach((c,i)=>{
  let x=-10+(i/6|0)*4.5+j(.3),z=-9.6+i%6*4.7+j(.3),d=hypot(x-8,z-1);if(c>0)I(homes[c&3],x,z,(R()*4|0)*PI/2+j(.1),r(.9,1.02),{y:G+r(-.4,.5)+1.6*smooth(20,4,d),delay:.3+d*.012,tint:c>4?burnt:[r(.86,1.08),r(.86,1.04),r(.84,1)]});
 });
 each(3,[62,-13,0,67,-6,2,57,-14,1,37.5,18,3,40,12,0,38,6,2,44,-12,3],(x,z,k)=>I(homes[k],x,z,x,.9,{sy:r(.5,.75),tint:burnt}));

 // camp: felt tents, black carts, herds
 for(let[x,z,n,q]of CAMPS)for(let k=0;k<n;k++){let a=x+k/n*5.4,u=cos(a),v=sin(a),t=1-k*3%5*.07;I(ger,x+u*q,z+v*q,atan2(-u,-v),r(.85,1.15),{delay:.55+k*.02,tint:[t,t,t]});if(k%2)man(foe,x+u*(q-3),z+v*(q-3),atan2(v,-u))}
 I(ger,-54.6,32.8,2.1,1.9);each(2,[-50.4,35.6,-53,37.3,-52,28.6],(x,z)=>I(tug,x,z));each(2,[27,-44.3,34.5,-44.6,51,-44.8,57.5,-45,-15,-42.6],(x,z)=>I(ger,x,z));
 each(3,[-69,25,4,-40,42,10,18,40,8,58,20,8],(x,z,n)=>{for(let k=0;k<n;k++)I(wain,x+(k>>1)*3.6,z+k%2*3.4,1.57+j(.15))});
 each(3,[-70,33,10,-33,29,8,36,41.5,12,61,-19.5,8,41,-46.4,7],(x,z,n)=>{for(let k=0;k<n;k++)man(steed,x+k%4*2.3+j(.7),z+(k>>2)*2.2+j(.6),j(.7))});

 // stone throwers and their shots
 ENGINES.forEach(([x,z,tx,ty,tz],k)=>{
  let hot=k%2,{ry,y}=I(engine,x,z,atan2(z-tz,tx-x)),v=y+13,rate=.19+k*.006,t=9+k*.37,swing=(f,u,h,a,b)=>I(f,x+u*cos(ry),z-u*sin(ry),ry,1,{y:y+h,mode:6,path:[a,b,rate,t+.055]});swing(arm,0,4.6,.13,-1.5);swing(ropes,3.9,1.35,0,1);
  for(let i=0;i<7;i++){let u=x-cos(ry)*5+j(2),w=z+sin(ry)*5+j(2);i%3?I(stone,u,w):man(foe,u,w,ry);if(hot||!i)puff(x,v,z,tx-x,ty-v,tz-z,rate,3,.4-i*.05,8,hot?[600,380-i*70,99-i*20]:[110,80,40],t-i*.012);puff(tx+j(.6),ty,tz+j(.6),(x-tx)*.07,r(1,3),(z-tz)*.07,rate,0,r(1.2,2.4),.6,[255,190,120],t)}
 });
 // palisade, open towards the gate and the breach
 add(stakes(),teeth([[-25,-13],[-26,14],[-21,25],[-14,28.6],[36,28.6],[44,21],[45,-10]],{first:2,last:2,pitch:3,y:height,delay:()=>.7,skip:(x,z)=>x<0?abs(z-13)<4:abs(x-14)<8}));
 // assault, troops
 each(3,[-4.5,21.6,0,-8.5,21.6,0,5,21.8,0,24.5,21.6,0,-18.4,-7.5,1,-18.4,-10,1],(x,z,w)=>{let{ry,y}=I(ladder,x,z,w?0:PI/2);for(let t=-.2;t<1;t+=.22)man(foe,x+w*t*2.7,z-(1-w)*t*2.7,ry,t>0&&{y:y+t*9.2,mode:0,delay:.7,drop:6})});
 each(5,[-31,21,24,6,.7,-14,24.6,18,6,1.4,26,24.6,21,7,1.7,49,18,18,6,3,-31,-7,18,6,.1],(x,z,n,w,a)=>{for(let k=0;k<n;k++){let u=k%w*1.05,v=(k/w|0)*1.2;man(foe,x+u*sin(a)-v*cos(a),z+u*cos(a)+v*sin(a),a)}});

 // on the move; more: metres between groups of ten
 let go=(f,x,z,u,v,n,gap,speed,more=0,l=hypot(u-x,v-z))=>{for(let k=0;k<n;k++)man(f,x+j(.5),z+j(.5),0,{path:[u-x,v-z,speed/l,(k*gap+(k/10|0)*more)/l],mode:2})};
 go(captive,-68,15.5,-21.5,-21,30,1.6,1,4);go(rider,-66,18.5,-22.5,-16.5,3,20,1);go(foe,-42,26,-18.5,8.6,34,.85,2.2);go(rider,-67,48.5,67,48.5,24,5.6,2.2);go(rider,66,-41.2,-10,-40.5,10,7.6,2.2);
 // the causeway; rubble in the breach
 let on=(t,w)=>[-21.5-6*t+w,-21-7*t-w];for(let k=0;k<10;k++)man(captive,...on(k*.06,k%2?.65:-.65),2.28+j(.3),{y:.15});
 for(let k=0;k<70;k++){let w=j(2.2),u=j(4),v=j(3.6);k<26?I(stone,...on(r(0,1.05),w),k,r(.7,1.6),{y:-.75+.32*(2.2-abs(w))}):k<36?I(stone,-66+u,14+v,k,r(.9,2)):k<50?I(stone,X+u*2,Z+(k%3?4.6:-4.8),k,r(1,1.8)):I(stone,-16.8+u,8+v,k,r(.8,1.9),{y:2.3-hypot(u,v)*.5,tint:[1.2,.94,.7]})}
 each(4,[...on(.86,.5),2.6,.1,...on(.68,-.7),2,.1,-44,-3.4,-.6,0,-46,29.5,3.5,0,-44.8,27.6,3.4,0],(x,z,a,y)=>man(rider,x,z,a,y&&{y}));
 // burning arrows against the boats, ravens
 for(let k=0;k<14;k++){
  let x=-54+k*1.5,z=-18+j(.6);man(foe,x,z,1.57);puff(x,2,z,j(3),-2.4,-7.5,r(.4,.7),1,.34,1);
  puff(4,23+r(0,5),-4,r(14,34),j(2),r(12,24),r(.035,.06),4,r(.6,.9),0,[24,18,22]);
 }
 for(let k=0;k<14;k++)puff(-29+j(.6),-1,-29.4+j(.6),j(1.4),0,j(1.4),.7,5,.13,r(.5,1.7));

 // the defenders
 let guard=(x,z,y,a)=>man(archer,x,z,a+j(.3),{y,mode:0,delay:0,drop:9},1),lit=(x,z,s,y,delay=.5)=>I(flame,x,z,x*7,s,{y,delay,drop:5});
 for(let k=0;k<6;k++){let q=k*2+(k>3?14:0);guard(-13.6,-10.5+q,7.5,PI);guard(-10+q*1.3,17,7.5,-PI/2);guard(-14.8+k%2*.8,5.6+k,3.4,PI);guard(X-6+k*2.4,Z+2.3,4.4,-PI/2);guard(X-7.9,Z-2+k,4.4,PI)}
 each(4,[-14,17,10.3,1,21.2,18,10.9,1,-44,Z,9,1.3],(x,z,y,s)=>{guard(x+.9,z,y,PI);I(flag,x,z,-.35,s,{y,delay:0,drop:7})});
 each(3,[-14,9.8,18.5,-14.4,7.4,-7,4,7.5,17,-1,7.5,-13,12,7.4,-13,-36.6,6.8,-29.8,-53.4,6.8,-29.8],(x,y,z)=>lit(x,z,.75,y,0));
 each(2,[10.6,22,17.4,22,-28,-8,-28,0,-27,18,-24.5,-19,-40,32,-55,26,4,34,36,24,48,12,-24,38],(x,z)=>I(torch,x,z));
 // boats: 4 go down the river, 2 at the causeway, 6 go up
 each(6,[-32.5,-24.6,-37,-2.8,4,1,-33,-36.2,101,4.7,6,1.5,-32.4,-29.2,.01,.002,1,0,-31.6,-25.2,.01,-.004,1,0],(x,z,dx,dz,n,v)=>{for(let k=0;k<n;k++)I(barge,x,z,0,1,{y:-1.2,path:[dx,dz,v/hypot(dx,dz),(k+r(0,.3))/n],mode:3})});

 // n: 1 camp fire, 4 burning house
 let fire=(x,y,z,s,n)=>{for(let i=0;i<n*5;i++){
  let w=n>1?s*.6:.1,u=x+j(w),v=z+j(w);if(i<n)lit(u,v,s*r(.6,1),y-.5);
  puff(u,y+j(.4),v,.5*s,1.8*s,0,r(.6,1.1),1,r(.4,.7)*s,.4);if(i%2)puff(x,y,z,s*r(1,5),s*r(3,6),s*j(2),r(.15,.3),2,r(.07,.13),1);puff(u,y+s,v,7*s,10*s*r(.9,1.1),2*s,.042,0,s*r(1.6,2.4),n>1?1.2:.3,i%5?[140,104,88]:[255,142,84],i/n/5);
 }};
 for(let q of BLAZE)fire(...q,q[1]>1?4:1);
 S.forEach((l,f)=>{let m=f(),n=fine||m.tris>250||f===ger?1:21/(m.tris*l.length)**.5;add(m,l.filter((q,k)=>q.s>1.5||q.y>3||k*.618%1<n),{shadow:f!==flame})});puffs(P);
}
