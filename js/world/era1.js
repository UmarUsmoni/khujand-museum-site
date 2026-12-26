/* Alexandria the Farthest, 329 BC, three weeks after the first brick: south and east stand, to the north-west the walls
   step down to foundations. Helpers draw into the mesh m: B box, V tube, R rod, F quad, D disc or star. */
import{Mesh,lerp,rng}from'./geo.js?v=5.0';
import{DOM,WATER,height as gy,riverW,riverZ}from'./land.js?v=5.0';
import{plate,resample,squareTower,sweep,teeth}from'./forts.js?v=5.0';
import*as K from'./props.js?v=5.0';

const{PI,cos,sin,hypot,atan2,acos,abs}=Math,W=-22,E=40,N=-11.5,S=17,X=14,T=1.5,U=PI/2, // walls, gate, mound
rep=(n,f)=>Array.from({length:n},(_,k)=>f(k)),
[STONE,DRY,WET,CLAY,EARTH,SOIL,REED,LOG,POLE,OAK,DARK,RED,PLUM,BLUE,FLAX,FELT,GOLD,BRONZE,IRON,SKIN]=[0x3bcac8c,0x2d4b688,0x2ac8456,0x1ceb288,0x1ba9c6a,0x18c6a46,0x4c6a45e,0x49c7248,0x4be925c,0x4704a2c,0x2c201a,0x6a41e2a,0x6841a38,0x61e3e84,0x6e2d6bc,0x69a8a6e,0x8e4b048,0x8d6984a,0x8ccced2,0xbbe8660].map(v=>({c:[v>>16&255,v>>8&255,v&255],mat:v>>24,gloss:v>>24==8?.3:0,sway:0})); // first digit: MAT

export function paint(g){
const box=(x,z,w,d,c)=>{g.fillStyle=c;g.fillRect(x,z,w,d)},line=(w,c,a,x,z,u,v)=>g.path([[x,z],[u,v]],w,c,a),dots=(r,a,c,w)=>g.speckle(7000,r*9,c,.2,r,a,w),way='#c2a676';
box(...DOM,'#776f3ea8');dots(2.4,.2,['#8d8246','#66702f','#a8904f','#59642f']);dots(3,.34,['#a3957a','#8c8069','#b8a98a'],(x,z)=>z<riverZ(x)-riverW(x)-4);
for(const[x,z,w,d]of[[-42,-19,88,43],[-69,-16,35,36],[-69,23,75,20],[42,-15,28,36]])dots(2.8,.36,['#a5834f','#97794a','#b3925c'],(p,q)=>p>x&&p<x+w&&q>z&&q<z+d);
for(const[w,...p]of[[6,-72,45,72,45],[2.4,-72,49.8,72,49.8],[4.8,X,52,X,19],[3,-72,11,-26,11],[2.4,-42,11,-42,-16],[2.4,-20,21.8,42.6,21.8],[3.4,-68,33.3,X,33.3],[3.4,-30,24,-30,45]])for(const[k,a,c]of[[1.6,.25],[.7,.5],[0,.75],[-w*.5,.35,'#8f744a'],[-w*.6,.6]])line(w+k,c||way,a,...p);
for(const[w,c]of[[15.4,'#7f7a44'],[13.6,way],[4.4,'#7c8442']])line(w,c,.9,28,31.6,62,31.6);
box(W,N,62,28.5,'#b29361');box(W+1.5,3.2,59,4.4,way);box(X-2.2,N,4.4,29.5,way);
for(const x of[-62,-54,-46])for(const[w,c]of[[4.6,'#80613c'],[3.2,'#543d27']])line(w,c,1,x-1,-14.6,x+1,-14.6); // clay pits, bricks laid out to dry
box(-69,-11.2,24.6,8.8,'#5f4a2b99');rep(560,i=>{const j=i/40|0,q=j/13;if(i%10<9)box(-68.5+i%40*.6,-11+j*.62,.42,.42,`rgb(${120+88*q},${90+86*q},${58+72*q})`)})
}

let m;const make=f=>(m=new Mesh(),f(),m),two=f=>{f(-1);f(1)},at=(x,y,z,a,f)=>{m.save().move(x,y,z).turn(a);f();m.restore()},on=(x,z,a,f)=>at(x,gy(x,z),z,a,f),
B=(c,w,h,d,x=0,y=0,z=0)=>m.style(c).box(w,h,d,{x,y,z}),V=(c,r,q,h,n,x=0,y=0,z=0,o)=>m.style(c).tube(r,q,h,n,{x,y,z,top:q>.15,...o}),F=(c,...p)=>m.style(c).quad(...p),
R=(c,x,y,z,u,v,w,r=.07,q=r,n=3)=>{u-=x;v-=y;w-=z;const L=hypot(u,v,w);m.save().move(x,y,z).turn(atan2(u,w)).tilt(acos(v/L));V(c,r,q,L,n,0,0,0,{smooth:n>3,top:n>3});m.restore()},
D=(c,r,n=8,q=1)=>plate(m.style(c),rep(n,k=>{const a=k*PI*2/n,p=k%2?r*q:r;return[cos(a)*p,sin(a)*p]}),.04,{back:false,sides:false}),
house=flat=>{B(CLAY,4.2,3.8,10,0,-1.6);rep(4,k=>B(DARK,4.26,1.6,.9,0,0,k*2.6-4));if(flat){B(EARTH,4.5,.28,10.3,0,2.2);rep(10,k=>B(LOG,5.2,.16,.16,0,2,k-4.5))}else plate(m.style(REED),[[-2.8,1.95],[2.8,1.95],[0,3.6]],11)},
// figures look along +x
limb=(c,x,z,h,r)=>{V(c,r,r,h,3,x,0,z,{smooth:false});for(let k=0,n=m.m.length-47;k<12;k++)m.m[n+k*4]=k%4<2?130:0},
head=(y,hat,u=0,cloak)=>{V(SKIN,.08,.13,.24,5,0,y);V(hat,.18,.03,.24+u,5,0,y+.19);if(cloak)F(cloak,[-.5,y-.9,-.3],[-.5,y-.9,.3],[-.14,y,.2],[-.14,y,-.2])},
man=({c=FLAX,spear,shield,load,tool,cloak}={})=>{m.move(.09,0,0);two(s=>{limb(SKIN,0,s*.11,.62,.1);if(load||tool)R(SKIN,0,1.24,s*.2,load?-.1:.42,load?1.62:.95,s*.15,.06)});V(c,.27,.17,.84,5,0,.5);head(1.34,spear||shield?BRONZE:OAK,0,cloak);if(load)B(WET,.5,.36,.58,-.18,1.62);if(tool)R({...POLE,sway:.5},.1,.5,.1,.75,1.5,-.1,.05);
if(shield)at(.12,.98,-.32,2.45,()=>{D(BRONZE,.44).move(0,0,.04);D(shield,.27,6)});if(spear){m.save().move(.2,.12,.27).roll(spear>3?-.32:-.04);V(POLE,.045,.045,spear,3);V(IRON,.09,.01,.5,3,0,spear).restore()}},
steed=({c=[118,74,46],ox,rider,cloak,bow}={})=>{const hide={...SKIN,c},dark={...SKIN,c:c.map(v=>v*.45)};two(s=>{limb(dark,-.55,s*.18,1,.1);limb(dark,.52,s*.18,1,.1);if(ox)R(FLAX,1,1.25,s*.1,1.12,1.62,s*.42,.05,.02)});m.style(hide).blob(.43,{y:1.18,sx:1.7,sy:.86,sz:.74,seg:6,rows:4,lump:.04});R(dark,-.68,1.35,0,-.95,.55,0,.08,.03);
if(ox)R(hide,.55,1.3,0,1.3,1.02,0,.24,.13,5);else{R(hide,.5,1.2,0,1,1.95,0,.22,.12,5);R(hide,.9,2,0,1.42,1.7,0,.14,.08,5);R(dark,.34,1.45,0,.88,2.12,0,.08)}
if(rider){B(bow?BLUE:RED,.62,.06,.68,0,1.47);V(rider,.2,.18,.68,5,0,1.5);head(2.18,bow?REED:BRONZE,bow?.45:0,cloak);two(s=>{R(rider,0,1.62,s*.18,.16,.95,s*.38,.1,.07);if(bow){R(OAK,.75,1.95,.2,.5,1.95+s*.6,.2,.05,.03);R(rider,0,2.05,s*.15,.4+s*.3,1.95,.2)}});if(!bow){R(POLE,-.6,1.5,.36,1.7,2.5,.3,.045);R(IRON,1.7,2.5,.3,2.1,2.67,.3,.08,.01)}}},
wain=()=>{two(s=>{at(1.7,0,s*.48,0,()=>steed({ox:1,c:s>0?FLAX.c:SOIL.c}));at(-1.2,.66,s*.8,U*(1-s),()=>D(OAK,.66,12))});R(LOG,-.4,.8,0,2.3,1.2,0);B(LOG,.1,.1,1.6,2.1,1.4);B(LOG,2.5,.5,1.3,-1.2,.78);B(WET,2.1,.5,1,-1.2,1.28)},
crowd=()=>rep(6,k=>at(k%3*.9-.9,0,(k>2)*.9+k%2*.3,k,()=>man({c:[FLAX,RED,FLAX,BLUE,EARTH,PLUM][k]}))),
bolt=()=>{R(POLE,-1,.3,0,1.5,.3,0,.05);R(IRON,1.5,.3,0,2,.3,0,.11,.01)},
catapult=()=>{two(s=>two(k=>R(OAK,k,0,s*.6,.1,1.3,s*.2,.08)));m.move(0,1.3,0).roll(.2);B(LOG,3.6,.2,.3,-.3);two(s=>{B(LOG,.3,.16,1.5,1.1,.25+s*.5);V(BRONZE,.17,.17,1.2,5,1.1,-.3,s*.55);R(OAK,1.1,.3,s*.55,.5,.3,s*1.8,.09,.05);R(FLAX,.5,.3,s*1.8,-1.3,.3,0,.025)});bolt()},
// logs on stuffed hides, shield bearers kneel, a horse swims behind
raft=men=>{two(s=>two(k=>m.style(s<k?FLAX:SKIN).blob(.6,{x:k*1.1,y:.1,z:s*.75,sx:1.75,sy:.6,sz:1.1,seg:6,rows:3})));B(LOG,4.5,.14,2.8,0,.4);R(POLE,-1.7,1.5,-.7,-2.3,-.1,-2,.05);at(-1.6,.5,-.5,0,()=>man({tool:1}));if(men){rep(3,k=>at(1.7,.5,k-.9,-.6,()=>{m.scale(1,.75,1);man({shield:RED})}));two(s=>at(.2,.5,s*.6,0,()=>man({spear:2.4})));at(-3.8,-1.3,.6,0,steed);R(FLAX,-2.5,.6,.6,-1.5,1.5,-.3,.03)}};

export function build({add,puffs}){
const rnd=rng(5),T1=[],flags=[[30,31.6,.4,.1],[60,31.6,.4,.1]],crew=[],guard=[],Q=[],dust=[206,180,134],d=delay=>m.style({delay});m=new Mesh();
const go=(x,z,dx,dz,v,ph,mode=2,y=0,tint)=>({x,y,z,mode,seed:rnd(),delay:.85,path:[dx,dz,v,ph],tint});
const poles=(x,z,ry,L,h)=>on(x,z,ry,()=>{rep(4,k=>{const q=L*(k/3-.5);R(POLE,q,-.2,1.5,q,h+.7,1.5,.06);for(let l=1.7;l<h;l+=1.9){B(POLE,.1,.1,2,q,l,.7);k||B(POLE,L+.5,.08,1.15,0,l,.8)}});R(POLE,-L/2,0,1.56,L/2,h,1.56,.05)});
// the ring, clockwise from the north-west; H: towers and walls not ready yet, each with its gang
const xs=[W,-11.7,-1.3,9,19,29.5,E],H={0:[.9,.9],1:[2.1,2.3],2:[3.9,3.6],11:[10,0],12:[10,4.6],14:[6.5,4.1],15:[4.9,3.7],16:[3.6,2.4],17:[1.4,.8]},ring=[...xs.map(x=>[x,N]),[E,-2],[E,7.5],...xs.reverse().map(x=>[x,S]),[W,7.5],[W,-2]];
ring.forEach(([x,z],i)=>{const[h,w]=H[i]||[6.5,4.6],[a,b]=ring[(i+1)%18],e=2.7/hypot(a-x,b-z),q=abs(i-11.5)*.035,ry=atan2(a-x,b-z),p=t=>[lerp(x,a,t),lerp(z,b,t)],s=h>9?5.2:4.2,run=(u,v,c,...o)=>{m.style({...c,delay:q});sweep(m,resample([p(u),p(v)],3),o,{y:(x,z,y)=>(y<1.3?gy(x,z):T)+y})};
if(w)run(0,1,STONE,[1.8,-1],...w<1.3?[[1.65,w],[-1.5,w],[-1.6,-1]]:[[1.7,1],[1.2,1.12]]);
if(w>4.5){run(0,1,DRY,[1.3,1],[1.15,w],[.62,w],[.62,w-1],[-1.2,w-1],[-1.35,-1]);guard.push({...go(x,z,a-x,b-z,.06,i*.37%1,3,T+w-1),delay:q});T1.push(...teeth([p(e),p(1-e)],{pitch:1.7,off:.88,y:T+w,delay:()=>q,drop:12.5}))}
else if(w>1.3){rep(6,k=>{const h=w+((k*5+i)%4-1.5)*.25,o=p((k+.5)/6);run(k/6,(k+1)/6,WET,[1.3,1],[1.2,h],[-1.2,h],[-1.35,-1]);k==2?flags.push([...o,.4,T+h,.8,,q]):k%5&&crew.push([...o,k+i,T+h,,,q])});const[u,v]=p(.5);poles(u+cos(ry)*1.3,v-sin(ry)*1.3,ry+U,5,w+T)}
d(q);B(STONE,s+.7,gy(x,z)+1.95,s+.7,x,-.8,z);if(h>6){const y=squareTower(m,x,z,{w:s,h:h+1.1,c:DRY.c,mat:2,base:.4,taper:.94}),k=s*.4;rep(9,i=>i==4||T1.push({x:x+(i%3-1)*k,z:z+((i/3|0)-1)*k,y,ry:(i==3|i==5)*U,delay:q,drop:12.5}));flags.push([x,z,.4,y-.8,1.15,,q])}
else if(h>1){B(WET,s,h+1.1,s,x,.4,z);B(DARK,2.6,.03,2.6,x,T+h,z);rep(3,k=>{B(LOG,3.6,.2,.2,x,T+h,z+k-1);k&&crew.push([x+3*k-4.5,z+k-.5,k*2,T+h,,,q])})}});
d(.02);at(X,0,S,0,()=>{B(OAK,5.4,.6,3.2,0,6.6);B(DRY,5.4,1.6,2.8,0,7.2);rep(3,k=>{const x=k*1.6-1.6;T1.push({x:X+x,y:8.8,z:S+1.1,delay:.02,drop:12.5});at(x,8,1.46,0,()=>{D(BLUE,.66).move(0,0,.03);D(GOLD,.52,32,.36)})});
two(s=>{B(OAK,.5,7.2,2.8,s*2.4,-.4);at(s*2.1,1.2,-1.2,s*1.45,()=>B(OAK,2.2,5.2,.18,-s*1.1));m.save().move(s*5,0,2.6).tilt(.03);B(FLAX,2.1,5.4,.06,0,3.6);B(s>0?RED:BLUE,1.7,5,.08,0,3.8);m.move(0,6.8,.06);D(GOLD,.75,32,.36);m.restore()})});
// temple, altars, king's tent, houses
d(.42);at(-10.6,T,-4.6,0,()=>{const drum=(x,y,z)=>V(STONE,.34,.33,.66,9,x,y,z);rep(3,k=>B(STONE,6.6-k*.5,.3,9.4-k*.5,0,k*.28-.1));[5,3,4,2,1,2,0,1].forEach((n,k)=>rep(n,i=>drum(k%4*1.45-2.2,.75+i*.7,3.7-(k>>2)*2.2)));B(STONE,.9,.25,.9,-2.2,4.25,3.7);rep(4,k=>drum(4.4,0,k*.9))});
const altars=[[-2.8,-2.4,1.3],[-2.8,1.4,1.3],[45,31.6,1.3]];for(const[x,z]of altars)on(x,z,0,()=>{B(STONE,2.8,.3,2.2);B(STONE,1.7,.9,1.1,0,.3);B(DARK,1.3,.2,.8,0,1.2)});
d(.5);at(7,T,.4,0,()=>{rep(16,k=>{const o={from:k*PI/8,to:(k+1)*PI/8};m.style(k%2?RED:PLUM).lathe([[3.5,0],[3.5,2.3]],1,o).lathe([[3.95,2.45],[2.7,3.2],[1.5,4.3],[.6,5.7],[.12,6.5]],1,o).style(REED).lathe([[3.9,1.9],[3.97,2.5]],1,o)});B(DARK,1.8,2,.1,0,0,3.5);R(GOLD,0,6.3,0,0,7.4,0,.05,.18,6);
F(PLUM,[-1.7,2.1,6.2],[1.7,2.1,6.2],[1.7,2.6,3.4],[-1.7,2.6,3.4]);two(s=>{R(GOLD,s*1.5,0,6,s*1.5,2.2,6);R(GOLD,s*3,0,5,s*3,5,5,.06);at(s*3,5.4,5,0,()=>D(GOLD,.55,32,.36))})});
for(const[x,z,ry,L,h]of[[-17.3,-3.6,0,9,0],[-17.2,10.6,0,6,1.2],[-5.8,11.4,U,10,2.2]])at(x,T,z,ry,()=>{for(const q of[-1,.2,1])for(const[c,y,k,t]of[[STONE,-1.6,1.95,.7],[WET,.35,h,.45]])if(k){B(c,t,k,L+t,q*2,y);B(c,4,k,t,0,y,q*L/2)}if(h>2)rep(L+1,k=>two(s=>R(LOG,0,h+1.6,k-L/2,s*2.5,h+.2,k-L/2)))});
// cranes, ramps, bricks, moulds, timber
d(.6);poles(W-.2,S+2.2,0,4.6,6.2);poles(W-2.2,S,-U,4.6,6.2);poles(W-2.2,7.5,-U,4.6,6.2);
for(const[x,y,z,ry,h]of[[W,6.4,S,-.7,7],[W,5.1,7.5,-1.6,6.5],[-11.7,3.6,N,2.6,6.5],[-14.6,T,-2,1.3,6.5]])at(x,y,z,ry,()=>{const v=h*.35;two(s=>{R(POLE,s*1.3,0,0,0,h,v,.11,.08);R(POLE,s,0,-1.7,0,h,v,.03)});B(POLE,2,.2,.2,0,1,.4);R(OAK,0,h,v,0,h*.5,v,.035);B({...STONE,sway:1},1,.6,.7,0,h*.5-.6,v)});
for(const[x,y,z,ry,L,u,w]of[[-39,-.3,2.6,0,16,4.1,2],[-4.8,T,-3.4,U,6.8,2.3,1.1]])at(x,y,z,ry,()=>{two(s=>{const f=[[0,0,s*w],[L,0,s*(w+u*.65)],[L,u,s*w]];F(SOIL,...s<0?f.reverse():f,f[0])});F(EARTH,[0,0,w],[L,u,w],[L,u,-w],[0,0,-w]);for(let k=1.3;k<L;k+=1.3)B(LOG,.2,.2,w*1.8,k,k*u/L-.1)});
const heap=(c,x,z,w,h,l,y=-.12)=>B(c,w,h,l,x,gy(x,z)+y,z);rep(12,k=>heap(WET,-41+k%6*2.7,7.4+(k/6|0)*1.7,2.2,.7+k*5%4*.25,1.1));rep(4,k=>heap(DARK,-49.2+k*16,33.3,1,.25,1));rep(9,k=>heap(STONE,-33+k%3*1.9,-10.5+(k/3|0)*1.7,1.3,.7,.9));
rep(10,k=>{const x=-63.5+k%2*11,z=-.4+(k>>1)*1.75;heap(WET,x,z,9.4,.95,.55);heap(REED,x,z,9.6,.14,.9,.83)});rep(6,k=>on(-67+k*4.2,-11.8,0,()=>{two(s=>B(LOG,2.6,.2,.12,0,0,s*.32));rep(5,i=>B(LOG,.12,.2,.6,i*.6-1.2))}));
rep(15,k=>{const x=47+k%3*7,j=k/3|0,y=j<3?.3:.85,z=-12.6+(j<3?j:j-2.5)*.62;R(LOG,x-2.6,y,z,x+2.6,y,z,.31,.27,6)});
on(65,-8,-.4,()=>{two(s=>two(q=>V(LOG,.1,.1,2.6-q*.4,3,s*2.2,0,q*1.6)));F(REED,[-2.6,2.05,2.1],[2.6,2.05,2.1],[2.6,3.1,-2.1],[-2.6,3.1,-2.1]);B(STONE,1.6,.9,1.1,-.9,0,-.8)});
for(const z of[-3.4,4.4])rep(5,k=>on(46+k*5,z,0,()=>{B(LOG,.2,1.4,.2);k<4&&B(FLAX,5,.06,.06,2.5,1.3)}));
add(m,[{x:0,y:0,z:0}]);add(make(()=>m.style(DRY).box(.95,.95,.5,{bevel:.1})),T1);
// [x, z, turn, y, size, tint, delay]; y: rises with the wall below, folk without y are at work; n: how many on weak computers
const hue=()=>[[1,1,1],[.96,.86,.7],[.76,.62,.52],[1,.78,.68],[.72,.8,.94]][rnd()*5|0],coat=k=>[[1,1,1],[.55,.5,.5],[1.5,1.5,1.5],[.8,.62,.5]][k%4],grid=(x,z,dx,dz,n,k=1,...o)=>rep(n*k,i=>[x+i%n*dx,z+(i/n|0)*dz,...o]),
put=(f,l,n,folk)=>{const o=f.call?make(f):f,tall=Math.max(...o.p.filter((v,i)=>i%3==1));l=l.map(q=>{if(q.z)return q;const[x,z,ry=0,y,s=1,tint=folk&&hue(),delay=y?.55:.8]=q;return folk&&!y?go(x,z,cos(ry)*.01,-sin(ry)*.01,0,.5,2,0,tint):{x,z,ry,y:y??gy(x,z),s,tint,seed:rnd(),delay,mode:y?0:1,drop:y>2?13.4-tall*s:0}});add(o,l.slice(0,n));l[n]&&add(o,l.slice(n),{fine:true})};
put(()=>house(),[...grid(22.3,-1.8,11.1,13.2,2,2,U,T),[5.4,11.4,U,T]]);put(()=>house(1),[...grid(22.3,-7.4,11.1,0,2,1,U,T),[4,-7.4,U,T]]);
put(K.tent([246,236,214],[224,204,166]),grid(-65,26,4.1,4.2,17,4).filter(q=>abs(q[0]+30)>2.6).map(([x,z])=>[x,z<33?z:z+2,z<33?0:PI,,1,abs(x+30)<9&&abs(z-32)<3?x<-30?[.18,.34,.72]:[.8,.16,.22]:[1,.97,.86+rnd()*.14]]));
put(K.banner([255,255,255],4.6),flags.map((q,k)=>{q[5]=[[.8,.1,.16],[.12,.3,.8],[1,.95,.85]][k%3];return q}));
// the army: loops are parts of 100 s, so that columns never meet on the crossing
const march=(x,z,dx,dz,v,ph,f,r,gap,wide)=>rep(f*r,i=>{const q=(i%f-f/2+.5)*wide;return{...go(dz?x+q:x,dx?z+q:z,dx,dz,v,ph-(i/f|0)*gap/abs(dx+dz)),seed:.5}});
put(()=>man({spear:5.6,shield:BLUE,c:RED}),[[.38,.8],[.13,.3]].flatMap(([a,b])=>[...march(71,45,-142,0,.01,a,6,9,1.15,.95),...march(X,51,0,-60,.02,b,4,8,1.1,1)]),86);
put(()=>steed({rider:FLAX,cloak:PLUM}),[-1,1].flatMap(s=>[...march(-71,49.9,142,0,.02,.35+s*.25,2,4,2.7,1.3),...rep(6,k=>go(45,31.6,17,3.2+k%3*1.2,.075,s*.25+k*.012+rnd()*.008,4))]),14);
put(wain,[...[.63,.88].flatMap(p=>march(71,45,-142,0,.01,p,1,2,6.4,1)),...rep(3,k=>go(-70,11,40,0,.024,k/3)),...grid(49,12,7.5,5,3)],7);put(steed,[...grid(47,-1.9,2.5,7.8,8,2,U),...grid(48,-4.9,2.5,7.8,7,2,-U)].map((q,k)=>[...q,,1,coat(k)]),16);
const walk=(x,z,dx,dz,n)=>rep(n,k=>go(x,z,dx,dz,1.2/hypot(dx,dz),(k+rnd()*.4)/n,2,0,hue()));
put(()=>man({load:1}),[...rep(13,k=>k<10?{...go(-39.4,1.8+k%2*1.6,16,0,.07,k*.31%1,5,-.3,hue()),drop:4.1}:{...go(-4.8,-3.2,0,-6.8,.16,k/3,5,T,hue()),drop:2.3}),...walk(-58,9,20,-5.8,9),...walk(-48,-14,9,15,7),...walk(-36,13,9,-.5,4),...walk(-14,5.4,9,.4,4)],99,1);
put(()=>man({tool:1}),[...crew,[W-3.3,6.5,0,3.7],[-23,S+3.1,1.6,3.7],[-21,S+3.1,1.6,5.6],...grid(-62.8,-15,8,1.1,3,2,1),[-14.4,-9.1,3],[-5.6,.6,1],[-32,-12.4,1],[-28.4,-10.8,3.4],[-8,8.6,1.5],[64,-9.4,1],...grid(-65,-8,7,3.6,3,2,1),...grid(-37.8,-15.4,2.3,0,12,1,1.6),...grid(-66,-12.7,4.2,0,6,1,-1.6)],24,1);
put(()=>man({spear:2.5,shield:RED,cloak:RED}),[...guard,...grid(2.2,7.7,1,0,10,1,-U),...grid(11.2,21.4,5.6,0,2,1,-U),...grid(-24,-41.4,1.1,0,8,1,U)],22);put(crowd,[...rep(26,k=>[29+(k>>1)*2.7,23.6+k%2*16]),...rep(9,k=>[-60+k*7.2+(k>3)*4,33.3+k%2,k])],8,1);
// the river, the Saka on the far bank
const L=[-29.5,-16.5],lane=(x,s=1,y=0)=>{const l=riverW(x)-2.8;return{...go(x,riverZ(x)+s*l,s*3,-s*2*l,.024,x*.37%1+1,3,WATER+y),seed:.2}};
put(()=>raft(1),[-33,-26,-20,-13,-7].map(x=>lane(x)));put(()=>raft(),[...L.map(x=>lane(x)),lane(-3,-1),lane(-23,-1)]);put(catapult,[...grid(-39,-17,4.6,0,6,1,U,null,1.1),...L.map(x=>lane(x,1,.5))]);
put(bolt,rep(6,k=>{const x=-39+k*4.6,seed=k*.31%1;Q.push({x:x+4+k,y:1.6,z:-45+k,dy:2.4,rate:.5,seed,size:2,a:.9,c:dust});return go(x,-19,4+k,-26+k,.5,seed,3,3)}));
put(()=>steed({c:EARTH.c,rider:{...RED,c:[190,64,44]},bow:1}),rep(14,k=>go(24,-43.6,24,2+k%3*.7,.045,k/14+rnd()*.05,4,0,coat(k>>1))),6);
put(()=>{m.style(FELT).lathe([[1.9,0],[1.8,.75],[1.15,1.35],[.3,1.6]],9);B(DARK,.8,1,.5,0,0,1.6);two(s=>R(OAK,-s*.1,1.5,0,s*.4,2.1,s*.2,.04))},[[22,-50],[27,-52],[33,-51],[38,-49.6],[44,-52]]);
for(const[x,z,y=.3]of[...altars,[64.4,-8.6,1],[31,-49],...grid(-49.2,33.3,16,0,4)])rep(9,k=>Q.push({x,y:gy(x,z)+y,z,seed:k*.21%1,...k<6?{dx:1.6,dy:6.5,dz:-1,rate:.1,size:1.3,a:.5,c:[150,146,140]}:{dy:1.1,rate:1.2,kind:1,size:.4,a:.4}}));
rep(8,k=>Q.push({x:-14,y:15,z:-30,dx:16,dz:8,dy:2,rate:.05,kind:4,size:.6,seed:k*.035,c:[70,66,70]}));puffs(Q);
const bank=(x,s,e)=>[x,riverZ(x)+s*(riverW(x)+e+rnd()*1.5)];for(const[f,n,l]of[[K.poplar,3,[[70,22],[-70,20],[70,14],...rep(5,k=>bank(46+k*5.6,1,1.4))]],[K.roundTree,2,[[24,40],[67,40],...rep(8,k=>bank(k*8-69,-1,2)),...rep(6,k=>[-53+k*3,-31+k%3])]],[K.haystack,4,[[-66,15],[-63,16.6],[-60,14.8],[70,2],[70,5]]],[K.reeds,2,rep(76,k=>bank(k%38*3.8-71,k<38?1:-1,.2))],[K.bush,2,rep(40,k=>bank(k*3.6-70,-1,.3))]])put(f(),l.map(q=>[...q,rnd()*6,,.85+rnd()*.3]),n)
}
export const SPOTS={gate:[14,13,18],walls:[-24,9,8],bricks:[-57,5,-3],rafts:[-20,4,-28],camp:[-30,5,33],games:[45,6,31]};
