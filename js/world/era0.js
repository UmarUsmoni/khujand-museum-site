/* Sogdiana, 6th to 4th century BC. Materials: 0 plain, 1 clay, 3 stone, 4 timber, 5 leaves, 6 cloth, 7 glow, 11 skin. */
import{lerp,Mesh,rng}from'./geo.js?v=5.0';
import{height as H,inside,riverW,riverZ}from'./land.js?v=5.0';
import{resample,sweep,teeth}from'./forts.js?v=5.0';
import*as P from'./props.js?v=5.0';
const{atan2,hypot}=Math,T=(n,f)=>{for(let k=0;k<n;k++)f(k)},dim=(c,k)=>c.map(v=>v*k),bank=x=>riverZ(x)+riverW(x);
// f(...n numbers of s, index)
const N=(n,s,f=(...a)=>a.slice(0,n))=>{const a=s.split(' ').map(Number),o=[];while(a.length)o.push(f(...a.splice(0,n),o.length));return o};
const[CLAY,SAND,PALE,BEAM,RED,BLUE,GOLD,WOOL,POT,HAY,GREEN,DARK,BARK,PLUM]=N(3,'200 160 112 208 168 118 238 216 178 112 76 48 172 46 38 44 74 128 222 156 56 228 216 192 186 104 64 212 176 92 128 158 66 44 32 25 98 76 58 150 120 176'),DYES=[RED,BLUE,GOLD,WOOL];
// [width, 1 = houses beside it], then points with cut corners
const LINES=s=>s.split('/').map(q=>{const[w,...p]=N(2,q);return[w,...p.flatMap((c,k)=>(p[k-1]&&p[k+1]?[p[k-1],p[k+1]].map(q=>c.map((v,i)=>lerp(v,q[i],.2))):[c]))]});
const ROADS=LINES('4.4 1 72 35 14 33.5 -9 36 -28 32.5 -50 36 -72 32/2.6 1 14 25 -8 25.5 -20 20 -35 13 -52 12 -71 8/2.4 1 -20 20 -21 2 -25 -19/2 1 -35 13 -37 -2 -38 -17/2 1 -28 32.5 -35 13/2 1 -52 12 -53 -17/2 1 -50 36 -52 12/2 1 -9 36 -12 51/2 1 -28 32.5 -30 51/2 1 -50 36 -47 51/5 0 14 34 14 4/2.8 0 14 26 32 24 37 15 35.5 -16/2.4 0 37 3 52 2 71 -3');
const CANALS=LINES('1.3 0 63 -19.5 60 -4 64 12 61 28 63 52/.8 0 63 11 50 13 40 11 37.5 20 39 29 50 28 61 29/.8 0 62 44 40 43.6 21 45 17 52/1.3 0 -29.5 -20.5 -28 -4 -29 10 -43 23 -41 44 -60 44.5 -61 52/.8 0 -43 23 -60 23 -72 20');
const FIELDS=N(3,'26 40 0 38 40 1 50 39.5 2 29 48.4 2 42 48.4 0 55 48 3 10 48.5 2 45 6.4 2 56 6.4 0 -66 28 0 -66 15 2 -66 39 1 -66 2 0 -66 -7 2');
const rect=(x,z,a,b)=>[[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]];
// f(x, z, angle) beside a line
const along=(L,step,off,f)=>resample(L.slice(1),step).map(([x,z],k,a)=>{const[p,q]=a[k+1]||a[k-1],s=(a[k+1]?off:-off)/hypot(p-x,q-z),u=(z-q)*s,v=(p-x)*s;f(x+u,z+v,atan2(-u,-v))});
// free() takes a circle of open land
const PATHS=[...ROADS,...CANALS].map(L=>[L[0][0]/2,resample(L.slice(1),2)]),HOMES=[],TAKEN=N(3,'-3 30 4 7 29 6 22 28 8 14 22 5 5 44 7 46 -8 8');for(const[x,z]of FIELDS)TAKEN.push([x-3,z,3],[x+3,z,3]);
const free=(x,z,r,lane)=>inside(x*1.04,z*1.06)&&z>bank(x)+r&&(x<-17-r||x>33+r||z>20+r)&&TAKEN.every(([a,b,q])=>hypot(x-a,z-b)>q+r)&&PATHS.every(([w,p])=>p.every(([a,b])=>hypot(a-x,b-z)>w+lane))&&TAKEN.push([x,z,r]);
// houses along the lanes, others in the gaps
for(const L of ROADS)if(L[0][1])for(const s of[-1,1])along(L,5.3,s*(L[0][0]/2+3.1),(x,z,a)=>x<9&&free(x,z,2.5,1.9)&&HOMES.push([x,z,a+x%1*.3,0,1]));
T(600,k=>{const x=-70+k*7.3%78,z=-17+k*4.7%68,r=k<200?2.6:2;free(x,z,r,1.7)&&HOMES.push([x,z,k,0,r>2])});
export function paint(g){
const line=(L,w,c,a)=>g.path(L.slice(1),L[0][0]+w,c,a),wild=(x,z)=>z>riverZ(x)-riverW(x)-6&&HOMES.every(([a,b])=>hypot(a-x,b-z)>5);
g.speckle(4600,5,['#8fa650','#7f9c48','#a3aa5c'],.8,4,.28,wild);g.speckle(5000,8,['#c23a2a','#e0b030','#e9e2cf'],.08,.2,.9,wild);
N(5,'0 2 16 2 33 4 26 28 26 15 42 -7 52 -6 14',(x,z,p,q,w)=>g.path([[x,z],[p,q]],w,'#c9ab7e'));
for(const L of CANALS)line(L,4,'#66803e',.7);
for(const[x,z]of FIELDS)g.field(rect(x,z,5,2.6),'#86673f','#5e412b',0,.8);
for(const L of ROADS){line(L,1.2,'#b89a69',.6);line(L,0,'#cfb185')}
}
let m,Q;const mesh=f=>{m=new Mesh();f();return m};
const S=(c,mat=1,sway=0,jitter=0,gloss=0)=>m.style({c,mat,sway,jitter,gloss}),W=()=>S(BEAM,4),D=v=>m.s.delay=v;
const b=(w,h,d,x=0,y=0,z=0)=>m.box(w,h,d,{x,y,z,bottom:y>2}),t=(r,q,h,n,x=0,y=0,z=0,top=0)=>m.tube(r,q,h,n,{x,y,z,top});
const at=(x,y,z,a,f)=>{m.save().move(x,y,z).turn(a);f();m.restore()},on=(x,z,a,f)=>at(x,H(x,z)-.1,z,a,f),set=(f,s)=>N(3,s,(x,z,a)=>on(x,z,a,f));
const face=(x,y,z,w,h,c=DARK,k=0,s=0)=>S(c,k,s).quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]);
// battered clay block with a parapet
const block=(x,y,z,w,d,h,c,k=.16,p=.35,t=.24)=>{const R=(y,k)=>({y,pts:rect(x,z,w/2-k,d/2-k)});S(c).loft([R(y,0),R(y+h+p,k),R(y+h+p,k+t),R(y+h,k+t)])};
const awning=(w,d,h,c)=>{W();rect(0,0,w/2,d/2).map(([x,z])=>t(.06,.05,h-(z>0?.4:0),3,x,0,z));m.tilt(.2);S(WOOL,6);b(w*1.12,.04,d*1.2,0,h-.2,-h*.2);S(c,6);b(w*.84,.07,d*1.22,0,h-.21,-h*.2)};
const heap=(c,x,y,z,r,h)=>S(c,6).tube(r,r*.25,h,6,{x,y,z});
// leaves: radius, x, y, z, stretch
const tree=(c,h,s)=>{S(BARK,4);t(.17,.1,h,4);N(5,s,(r,x,y,z,sy,k)=>S(c,5,.25,.12).blob(r,{x,y,z,sy,seg:6,rows:Q,seed:k}))};
const folk=(c,hat,h=.36,y=.28)=>{for(const s of[-1,1]){S(BARK,11,.3);t(.07,.07,.7,3,.08,0,s*.11);S(dim(c,.85),6,.1);t(.05,.08,.62,3,0,.68,s*.27)}S(c,6).lathe([[.31,y],...N(2,'.2 .85 .25 1.28 .08 1.47')],6);S(CLAY,11).lathe(N(2,'.07 1.42 .15 1.56 .1 1.72'),5);S(hat,6);t(.18,.03,h,5,0,1.6)};
// animal: colour, legs (height, half gap), rings of the body (x, belly, back, half width)
const hide=(c,h,g,s)=>{S(dim(c,.75),11,.3);rect(0,0,.55,g).map(([x,z])=>t(.06,.1,h,4,x,0,z));S(c,11);m.roll(-1.57).loft(N(4,s,(y,a,b,w)=>({y,pts:[[-b,-w/2],[-(a+b)/2,-w],[-a,-w/2],[-a,w/2],[-(a+b)/2,w],[-b,w/2]]})),{smooth:1})};
const ox=c=>hide(c,.7,.2,'-1 1.05 1.1 .03 -.85 .7 1.35 .3 -.3 .62 1.32 .36 .3 .62 1.4 .36 .6 .75 1.5 .28 .9 .95 1.4 .18 1.15 1 1.45 .16 1.6 .92 1.08 .08');
const steed=c=>hide(c,.9,.15,'-.9 1.1 1.15 .03 -.75 .88 1.42 .22 -.3 .8 1.36 .27 .25 .8 1.38 .26 .55 .88 1.5 .2 .8 1.1 1.85 .12 .98 1.45 2.12 .09 1.1 1.72 2.1 .09 1.55 1.55 1.72 .05');
const camel=(c,q)=>{for(const s of[-1,1]){S(c,6).blob(.42,{x:-.1,y:1.45,z:s*.5,sx:1.25,sz:.6,seg:6,rows:4});S(q,6);b(.12,.8,.1,-.1,1.05,s*.74)}S(c,6);b(.45,.1,1.1,-.1,1.9);hide([190,146,96],1.2,.2,'-1.15 1.5 1.55 .03 -.95 1.2 1.9 .32 -.5 1.08 2.5 .3 -.12 1.05 1.95 .42 .3 1.05 2.5 .32 .62 1.1 1.95 .38 1 1.25 1.8 .26 1.3 1.2 1.7 .17 1.55 1.3 2.2 .14 1.7 1.7 2.6 .13 1.85 2.2 2.66 .13 2.2 2.25 2.5 .08')};
const M={
P:()=>tree(GREEN,1.4,'.85 0 3.1 0 2.4 .55 .1 5.4 0 3.6'),B:()=>tree([250,208,214],1.5,'.85 .55 2.3 .3 .75 .8 -.6 2.4 -.4 .75 .7 0 3 -.1 .75 .6 -.2 2.3 .7 .8 .55 .4 2.5 -.7 .8 .5 -.7 2.9 .4 .8'),W:()=>tree([146,162,80],1.9,'1.3 0 3.1 0 .7 .6 .9 2 .2 1.8 .6 .1 2 1 1.8 .6 -.9 2 .3 1.8 .6 0 2 -1 1.8'), // poplar, apricot, willow
b:()=>S(dim(GREEN,.85),5,.2).blob(.7,{y:.3,sy:.8,seg:6,rows:3}),p:()=>S(POT,0,0,0,.1).lathe(N(2,'.2 0 .46 .5 .2 1.02 .28 1.16'),7),
x:()=>folk(RED,DARK),z:()=>folk(CLAY,BARK),y:()=>folk(GOLD,BLUE),w:()=>{folk([72,100,136],HAY);m.move(0,1.86).scale(.45);M.p()}, // men, a woman with a jar
G:()=>{folk(BEAM,GOLD,.4,.5);W();b(.06,2.5,.06,.36)},k:()=>{folk(BARK,HAY,.8,.6);S(RED,6);b(.16,.7,.1,-.22,.6,.2)}, // guard, Saka with a bow case
f:()=>{m.scale(.55);ox(dim(WOOL,.85))},g:()=>{m.scale(.5,.5,.4);ox(BEAM)},d:()=>{S(HAY,6);b(.5,.4,1,0,.85);m.scale(.75);steed(dim(WOOL,.65))}, // sheep, goat, donkey
X:()=>{for(const z of[-.5,.5])at(0,0,z,0,()=>ox(PALE));W();b(.12,.12,1.7,.7,1.25);b(3.2,.08,.08,-1,.75);m.move(-3.2);M.z()}, // oxen, plough
1:()=>camel(RED,GOLD),2:()=>camel(BLUE,WOOL),3:()=>camel(GOLD,RED),h:()=>steed(BEAM),r:()=>{at(0,.72,0,0,M.k);steed(BARK)},
o:()=>{m.add(P.boat({cargo:[RED,HAY]})).move(-1.2,.3);M.z()},R:()=>{W();T(6,k=>b(6,.35,.55,k%2*.3,-.05,k*.6-1.5));m.move(-1.8,.3,-.6);M.z();m.move(2.4,0,1);M[1]()} // boat, raft
};
export function build({add,puffs,tier}){
Q=tier+2;
const R=rng(5),pick=a=>a[R()*a.length|0],who=()=>pick('xyzzwwd'),I={},U=[],V=[],air=[],O=[{x:0,z:0}];
// go: k walks from (x, z) to (p, q), v m/s
const put=(k,x,z,o)=>(I[k]||=[]).push({x,z,y:H(x,z)-.08,ry:R()*6.3,mode:1,delay:.6+R()*.3,s:.87+R()*.26,tint:[1,1,1].map(c=>c+(R()-.5)*(k>'v'?.4:.14)),...o});
const go=(k,x,z,p,q,v,f=R(),o)=>put(k,x,z,{mode:2,delay:.85,path:[p-x,q-z,v/hypot(p-x,q-z),f],...o});
const here=k=>put(k,m.t[3],m.t[11]),crowd=(x,z,p,q)=>{const l=hypot(p-x,q-z),n=l/9;T(n,i=>{const f=(.7+R()*.9)/l,u=(z-q)*f,v=(p-x)*f;go(who(),x+u,z+v,p+u,q+v,1.1,(i+R()*.7)/n)})};
const plume=(x,y,z,s)=>T(8,k=>air.push({x,y,z,dx:-1.6-s,dy:5+s*2.4,dz:-.8,rate:.09,seed:k/8,size:s,c:[215,230,255],a:1}));
const crown=(l,p,y,delay,off,pitch,closed)=>l.push(...teeth(p,{pitch,off,y,drop:13.8,first:0,last:0,delay,closed}));
// door to +z, a court behind
const home=(x,z,a,k,court)=>at(x,H(x,z)-.5,z,a,()=>{
const w=4+R()*1.2,d=3+R()*.5,h=2.9+R()*.6,r=R(),u=w*(R()<.5?.2:-.2),c=dim(R()<.16?PALE:CLAY,.88+R()*.24),f=d/2+(court?1.4:0),y=f-d;
block(0,0,f-d/2,w,d,h,c);face(-u,.5,f+.02,1.1,1.85,BEAM,4);face(-u,.5,f+.04,.8,1.65);for(const q of[.7,1.6])face(u*q,1.7,f,.36,.5);
if(tier>1){W();T(5,k=>b(.13,.13,.5,w*(k*.18-.36),h-.3,f+.1))}
if(r<.4){block(-u,h,f-d/2-.1,w*.56,d-.5,2,c);face(-u,h+.7,f-.32,.4,.6)}else if(r<.6)heap(HAY,u,h,y+1.5,1,.8);else if(r<.8)face(u,h-.7,f+.46,1.2,1,pick(DYES),6);
R()<.2&&plume(x,4,z,1.7);if(!court)return;S(c);for(const v of[-1,1])b(.26,1.9,3.2,v*(w/2-.12),0,y-1.6);b(w,1.9,.26,0,0,y-3.2);
if(r<.4)at(u,.4,y-1.1,3.14,()=>awning(w*.5,1.7,2.1,pick(DYES)));else{t(.5,.34,.9,6,u*1.5,.4,y-.7);heap(HAY,-u,.4,y-2.2,.85,1.2)}
m.move(u,0,y-1.6);R()<.6&&here('B');m.move(-2*u);here('p');m.move(0,0,1);here(who())
});
add(mesh(()=>{
const path=resample(N(2,'8 17 -14 17 -15 2 -13 -13 8 -14 30 -13 31 3 30 17 20 17'),3),delay=u=>.3-.26*(u*2-1)**2;
S(SAND);sweep(m,path,N(2,'2.7 -2.6 1.15 7 .6 7 .58 6.1 -1.2 6.1 -1.8 -.6'),{y:(x,z,p)=>1.5+p,delay});crown(U,path,8.5,delay,.88,1.8);crown(V,path,5.2,delay,1.62,3.2);
N(4,'-13.6 17 6.6 9 30 17 6.6 9 30 -12.6 6.6 9 -13 -12.6 6.6 9 -3 18 5 8 32 3 5 8 -16 2 5 8 1 -14 5 8 16 -14 5 8 8.7 17.7 6.2 10.8 19.3 17.7 6.2 10.8',(x,z,w,h)=>{const p=rect(x,z,w/2-.6,w/2-.6),d=.08+hypot(x-14,z-17)/130,e=()=>d;D(d);block(x,-1,z,w,w,h+2.5,SAND,.6,.4,.5);crown(U,p,h+1.9,e,-.26,1.8,1);crown(V,p,h*.84,e,.08,w/2,1);crown(V,p,h*.45,e,.28,w,1)});
// gate
D(.14);crown(U,[[16.4,19.2],[11.6,19.2]],9.1,()=>.14,0,1.6);at(14,0,17.3,0,()=>{
S(SAND);b(5.8,4.2,4.4,0,4.9);W();N(6,'5.4 .5 4.3 0 4.45 .1 5 .14 1.4 0 5.76 2.9 5 .12 .12 0 6.75 3.5',b);T(5,k=>{b(.26,.26,2,k*1.05-2.1,5.5,2.7);b(.12,1,.12,k*1.2-2.4,5.8,3.5)});
for(const s of[-1,1]){W();b(.46,4.6,4.3,s*2.3,0,.1);at(s*2,1.2,1.4,s*1.35,()=>{S(POT,4);b(2,3.2,.16,-s);W();T(3,y=>b(1.9,.16,.24,-s,y+.5))});face(s*5.3,4.4,3.65,1.8,4.6,GOLD,6,.1);face(s*5.3,4.8,3.67,1.8,3.8,RED,6,.1)}});
// manor on its platform
D(.4);block(-5,0,-4,15.4,13.6,5.6,SAND,.7,.3,.4);T(6,k=>{b(1,5.2,.7,-11+k*2.4,.4,2.7);b(.7,5.2,1,2.6,.4,-9.4+k*1.8)});T(11,k=>b(.62,.8+k*.46,2.6,9-k*.6,.6,1.4));
N(6,'-6.6 5.4 -6.6 9.8 5.4 4.2 -10 9.4 -8 4 4 5 .3 5.4 -6.4 3 6.6 3',(...q)=>block(...q.slice(0,6),PALE));crown(U,rect(-10,-8,1.8,1.8),14.7,()=>.4,-.25,1.2,1);
N(5,'-10 -8 1.9 1.9 12.4 .3 -6.4 1.5 3.3 6.8 -6.6 -6.6 4.9 2.7 7.6',(x,z,a,b,y)=>crown(V,rect(x,z,a,b),y,()=>.4,.03,1.4,1));
b(10.4,.34,3.4,-6.6,9,-2.2);T(5,k=>{const x=k*2.3-11.2;k<4&&face(x+.8,6,-3.86,1.1,2.3);S(RED,4);t(.2,.15,3.2,7,x,5.9,-.75)});for(const x of[-10,-3.1])face(x,6.1,-.8,1.8,2.7,BLUE,6,.1);
// fire altar
S(PALE,3);N(3,'5.2 .62 1.4 3.9 .62 2 2.6 .62 2.6 1.3 .3 3.2 .75 .8 3.5 1.4 .3 4.3',(w,h,y)=>b(w,h,w,7,y,-4.6));
// storeroom: big jars set into the floor
S(PALE);b(11,.5,9.6,18.6,1,-6.6);S(CLAY);N(6,'11.6 2.7 .5 18.6 1 -11.5 .5 2.7 9.6 12.9 1 -6.6 .5 2.2 9.6 24.3 1 -6.6 4 1.3 .5 15 1 -1.8 4 1.3 .5 22.4 1 -1.8',b);W();T(3,k=>b(11.8,.24,.24,18.6,3.4,-10.2+k*3.4));
T(24,i=>{const x=14.6+i%6*1.6,z=-9.6+(i/6|0)*1.9;S(POT,0,0,.12,.1).lathe(N(2,'.74 0 .7 .4 .42 .7 .48 .84 .34 .84'),3+tier*3,{x,y:1.5,z});S(DARK,0);t(.35,.35,.01,6,x,2.3,z,1)});
N(3,'-10.4 12.6 3.1 -5.6 13 3.2 -1 12.5 3.1 4 12.8 3.2 -10 6.8 0 -5 6.6 .1 -.2 7 -.1 22 12.6 3.1 26.4 12.4 3.2 26.6 7.4 -1.6 26.8 2.4 -1.5 20.6 7 1.7',home)
}),O);
add(mesh(()=>{
// canals, crops
D(.3);for(const L of CANALS){const p=L.slice(1),w=L[0][0]/2;S(dim(GREEN,.8),5);sweep(m,p,[[w+1,-.25],[w+.2,.2],[w,.1],[-w,.1],[-w-.2,.2],[-w-1,-.25]]);S([74,108,112],0,0,0,.6);sweep(m,p,[[w,.16],[-w,.16]])}
for(const[x,z,k]of FIELDS)if(k!==1)for(let q=z-2;q<z+2.6;q+=k?1.15:3-tier){S([GREEN,0,dim(GREEN,.8),PLUM][k],5,0,.12);sweep(m,[[x-4.7,q],[x+4.7,q]],[[.3,-.05],[0,k?.5:.34],[-.3,-.05]])}
for(const q of HOMES){D(.38-q[0]/260);home(...q)}
// potters
D(.6);N(4,'42.5 -9 1.1 .5 48.5 -12.5 1 .2 46.5 -3.4 .85 1.1',(x,z,s,a)=>{on(x,z,a,()=>{m.scale(s);S(CLAY).lathe(N(2,'2.3 0 2.35 .9 2.05 1.9 1.4 2.8 .62 3.3 .55 3.7 .3 3.6'),11);b(1.7,1.5,1.6,0,0,2.4);face(0,.15,3.22,.9,.95,GOLD,7)});plume(x,3.5*s,z,1.3*s)});
set(()=>{T(3,j=>{W();b(3,.07,.5,0,j/2,-1);S(POT,0,0,.2);T(8,k=>t(.08,.16,.3,3+tier,k*.37-1.3,j/2+.07,-1))});awning(3.4,2.6,2.5,HAY)},'41 -2.5 .3 54 -8 -.4 52 -2 0');
// dyers
N(2,'6.6 39 3 42.4 3.4 47',(x,z,k)=>on(x,z,1.1,()=>{W();for(const s of[-2,2])t(.07,.05,2.3,3,s);T(4,j=>{const h=1.2+j*5%3*.4;S(dim(DYES[k],1-j*.1),6,.2);b(.86,h,.03,j*.98-1.47,2.3-h)})}));
// bridges, well, bazaar
S(CLAY,4);b(2.6,.16,7.5,35.4,-.35,-17.6);set(()=>b(3,.16,3.6,0,.32),'61.9 34.8 0 61 -.4 .2 -42 34.6 .1 -31 11.5 .4 -38 18.2 .2');set(()=>m.add(P.well(),{delay:.6}),'-3 30 .5');set(()=>m.add(P.tent(PALE,CLAY),{delay:.7}),'31 29.5 .8 34.5 27 .2');
N(3,'6 22.5 0 2.5 22.7 0 9.3 29.5 3.1 5.8 30 3.1 2.2 30.2 3.2 19.8 22.8 0 23.2 22.5 -.1 18.8 29.6 3.1 27 21.9 -.2',(x,z,a,k)=>{on(x,z,a,()=>{W();b(2.3,.7,.8,0,0,.3);[GOLD,RED,GREEN,WOOL].map((q,k)=>heap(q,k*.55-.82,.7,.3,.26,.3));awning(2.7,2,2.4,DYES[k%3])});for(const o of[-.6,2.2,2.6])put(who(),x+R()*o,z+(a>1?-o:o))});
T(9,k=>on(20+k%5*1.1,29.5+(k>>2)*.8,k,()=>{S(pick(DYES),6);b(.9,.6,.6)}));
// straw huts, Saka camp
set(()=>S(HAY,5).lathe(N(2,'1.8 0 .1 2.8'),8),'-48 -33 0 -44.5 -31.6 1 -40.5 -33.4 2 67.4 43.6 0');
set(()=>{S(WOOL,6).lathe(N(2,'2.1 0 2 .7 1.5 1.4 .75 1.8 .4 1.85'),10);W();t(.42,.3,.16,6,0,1.8,0,1);face(0,0,2.12,1,1.15,RED,6)},'24 -41 .3 29.5 -43.5 0 35.5 -42 -.3 41 -44.5 .2 46.5 -42.5 -.2 20 -44 .5');
set(()=>{S(WOOL,6).blob(1.1,{y:1.1,sx:1.6,sz:.85,seg:8,rows:4,lump:.04});W();b(3.2,.2,1.7,0,.7);rect(0,0,1,1).map(([x,z])=>at(x,.55,z,0,()=>{m.tilt(1.57);t(.55,.55,.14,9,0,-.07,0,1)}))},'27 -38.4 .4 51 -41 -.5')
}),O);
add(mesh(()=>{S(SAND);b(1,1,.5)}),U);add(mesh(()=>{m.tilt(-.16);face(0,0,.12,.24,1)}),V);
// trees
T(15,i=>put('B',41.5+i%5*4.1+R(),16.5+(i/5|0)*4+R()));N(2,'0 2.2 3 -2 4 1.8',(k,o)=>along(CANALS[k],3.6,o,(x,z)=>z<27&&free(x,z,.5,.7)&&put('P',x,z)));
T(20,k=>{const x=k*7-66,z=bank(x)+1.6+R();free(x,z,1,1)&&put('W',x,z)});T(300,()=>{const x=-70+R()*140,z=-46+R()*96,d=riverZ(x)-riverW(x)-z;if(d>1?d<7&&hypot(x-35,z+43)>14:free(x,z,.7,.7))put(R()<.1?'B':'b',x,z)});
// caravan
T(15,k=>{const c=k>9,a=c?[14,34.2,14,5.5]:[71.4,35,14,33.5],f=c?k/5+.075:k/10;go('123'[k%5%3],...a,1.15,f,{s:1.12});k&1&&go('x',...a.map((v,i)=>(i%2==c?v:v+1.4)),1.15,f)});
// people at their places, lying camels
N(3,'3 -4.6 29.5 3 -3.2 31.8 3 -1.4 29.6 2 5 -1.8 2 9.6 -3 2 8.4 -7.4 0 43 -4.8 0 41.5 -5 1 6 42 1 6 45.6 3 0 44 10 5 45 10 5.6 46.4 8 28 -40.4 8 29.6 -40 8 34 -38.8 9 11.6 19.6 9 16.4 19.6 0 17 -.4 1 19 1 5 24.5 27 6 27.6 27.4 7 25.4 24.8 5 16 1.4 7 19.4 2.4 2 31 48 1 27 49.6 3 44 49 3 51 40 2 57 49',(k,x,z)=>put('xyzwg123kGp'[k],x,z,k>4&&k<8&&{y:H(x,z)-1.05}));
// all who walk
for(const L of ROADS)for(let k=2;k<L.length;k+=2){const[a,c]=L.slice(k-1);crowd(...a,...c);crowd(...c,...a)}N(4,'10 9.8 -12 9.6 17 9 23 5 11 3 11 -10',crowd);
T(27,k=>k>17?go('g',9+R()*3,37+R()*5,16+R()*3,38+R()*4,.3):go('f',66.5+R()*3.4,32,68,2,.5,R()*.5));go('z',68,33.6,68,3.6,.5,.5);go('X',33.5,40.4,43,40.4,.6);T(7,k=>put('h',27+k*2.6,-39.6-k%2*.8,{ry:1.4+R()}));T(5,k=>go('r',12,-39.5-R(),62,-41+R(),4.5,k/7));
N(6,'-10 16.6 7 16.6 .8 .2 29 -9 29.6 14 .8 .6 20 16.6 28 16.6 .7 .4',(x,z,p,q,v,f)=>go('G',x,z,p,q,v,f,{mode:3,y:7.6,delay:.25}));
// rafts, boats, birds, smoke
N(7,'0 34 -21 33 -36 .55 .3 0 40 -36 39 -21 .55 .1 1 -70 -26 -10 -26 1.2 .3 1 -8 -33 -66 -41 1.2 .6 1 70 -30 45 -28 1.2 .2 1 28 -27 -6 -25 1.2 .5',(k,x,z,p,q,v,f)=>go(k?'o':'R',x,z,p,q,v,f,{y:-1.05,mode:3,s:1}));
T(20,k=>air.push({x:12,y:15,z:-18,dx:14+R()*14,dz:10,dy:R()*4,rate:.04,kind:4,size:.6,seed:k*.02}));
T(9,k=>air.push({x:6.8+R()*.4,y:4.6,z:-4.8+R()*.4,dy:1.5,rate:1.3,kind:1,size:.5,a:.9,seed:k/9}));plume(7,6,-4.6,.9);plume(33,1,-41.5,.8);
// weaker computers: 3 of 8
for(const k in I)add(mesh(M[k]),I[k].filter((q,i)=>tier>1||i%8<3+(k=='B')));puffs(air)
}
export const SPOTS={gate:[14,13,18],manor:[-8,17,-6],store:[18.6,5,-6],altar:[7,8,-4.6],kilns:[45,7,-8],camp:[34,5,-43]};
