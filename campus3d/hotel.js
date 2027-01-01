/* SpaceMe 園區 3D：第四館「旗艦酒店」的入夜場景。
   The fourth place, the flagship hotel, is the East block after dark with a new tower on the main plot. This file turns the loaded East
   scene into that: the old main building is taken out and the tower put in, daylight goes down to the last glow after sunset, the blocks
   around get glass fronts with rooms lit in groups, taller towers stand on some of them and the city runs on to the horizon, street lamps,
   garden lights, headlights and a slow aircraft are added. It only runs for ?site=hotel; the page reloads when moving between this place
   and the daytime ones, so nothing set here has to be undone. */
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";

const HAZE="vec3(.04,.042,.1)";
const KS=.74;                                   /* the blocks around stand at three quarters of their height, so the hotel clearly leads */
const low=sh=>{sh.vertexShader=sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed.y*="+KS.toFixed(2)+";")};
const NKU={value:1};
const NF=`#ifdef USE_FOG
{float fd=length(vFogWp-cameraPosition);float air=1.-exp(-fd*.00078);
 NIGHTGLOW
 gl_FragColor.rgb=mix(gl_FragColor.rgb,${HAZE},air);}
#endif`;
function wrap(m,extra,glow){if(!m||m.userData.night)return;m.userData.night=1;const prev=m.onBeforeCompile,k0=m.customProgramCacheKey;
  m.onBeforeCompile=(sh,rr)=>{prev&&prev.call(m,sh,rr);sh.fragmentShader=sh.fragmentShader.replace("#include <fog_fragment>",NF.replace("NIGHTGLOW",glow||""));if(glow&&glow.indexOf("uNK")>=0){sh.uniforms.uNK=NKU;sh.fragmentShader="uniform float uNK;\n"+sh.fragmentShader}if(extra)extra(sh)};
  m.customProgramCacheKey=()=>"night|"+(m.name||m.type)+"|"+m.uuid+"|"+(k0?k0.call(m):"");m.needsUpdate=true}

/* the blocks around: dark glass in a fine grid; rooms light up in groups that shift from floor to floor, some buildings busy and some
   nearly dark; about half the lights yellow and half white, a few blue; blinds at different heights. Far away, where a pane is smaller
   than a pixel, the wall takes the average glow instead so it does not sparkle as the view turns. */
const wall=sh=>{low(sh);sh.fragmentShader=sh.fragmentShader.split("vF.y").join("(vF.y*"+KS.toFixed(2)+")").replace("H=vF.w,","H=vF.w*"+KS.toFixed(2)+",")
  .replace("float fW=0.;","float fW=0.;vec3 nEm=vec3(0.);")
  .replace("floor((H-g-top)/(st==2.?3.7:3.35))","floor((H-g-top)/3.)")
  .replace("bw0=st==0.?3.3:st==1.?2.5:st==2.?1.7:2.9;","bw0=st==0.?.8:st==1.?.7:st==2.?.85:.95;")
  .replace("vec4 r=st==0.?vec4(.2,.8,.3,.8):st==1.?vec4(.04,.96,.3,.78):st==2.?vec4(.06,.94,.1,.9):vec4(.27,.73,.14,.86);","vec4 r=st==3.?vec4(.26,.74,.52,.8):st==2.?vec4(.24,.76,.5,.8):st==1.?vec4(.26,.74,.5,.78):vec4(.25,.75,.5,.8);")
  .replace("vec3 glass=vec3(.125,.19,.255)*(.92+.16*id);","vec3 glass=vec3(.05,.075,.11)*(.8+.4*id);")
  .replace("vec3 wall=diffuseColor.rgb;","vec3 wall=diffuseColor.rgb*vec3(.11,.12,.15);")
  .replace("fW=max(w,sw);",`fW=max(w,sw);
  {float flh=fh1(vec2(floor(fv)+sd*.37,7.)),rw_=st==1.?2.:st==3.?1.:st==2.?1.:2.;
   float rid=floor((floor(bu)+floor(flh*rw_))/rw_);
   float rr=fh1(vec2(rid+mod(sd,61.)*3.,floor(fv)+mod(sd,37.)*5.+11.)),c1=fract(rr*7.31),c2=fract(rr*13.7),c3=fract(rr*29.3);
   float occ=fh1(vec2(sd,3.)),pl=.27+.42*occ+.12*step(.76,flh);
   float lit=max(step(rr,pl)*step(.16,id),step(.968,id));
   vec3 yel=mix(vec3(1.,.5,.12),vec3(1.,.72,.3),c2),wht=mix(vec3(1.,.9,.74),vec3(.8,.9,1.),c2);
   vec3 lc=mix(yel,wht,step(.52,c1));lc=mix(lc,vec3(.3,.65,1.),step(.965,c1));
   vec3 near_=w*lit*lc*(.5+.85*c3);vec2 mp=vec2(bu*.16+sd,fv*.3),mq=floor(mp),mf=fract(mp);mf=mf*mf*(3.-2.*mf);
   vec3 mean_=(r.y-r.x)*(r.w-r.z)*inU*inV*pl*vec3(1.,.74,.45)*.75*(.7+.6*mix(mix(fh1(mq),fh1(mq+vec2(1.,0.)),mf.x),mix(fh1(mq+vec2(0.,1.)),fh1(mq+vec2(1.,1.)),mf.x),mf.y));
   nEm=mix(near_,mean_,clamp((max(au,av)-.6)/.6,0.,1.)*.85)+sw*vec3(1.,.72,.42)*.45*step(.3,rr);}`)
  .replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=min(nEm,vec3(1.25));")};
const tree=sh=>{sh.fragmentShader=sh.fragmentShader.replace("gl_FragColor=vec4(tc,","{vec3 t0=tc;tc=t0*vec3(.13,.18,.26);tc+=t0*vec3(1.,.6,.22)*smoothstep(.62,.02,vC.y)*.7*step(.35,fract(vTint*91.7+vCol*.37));}gl_FragColor=vec4(tc,")};
const carL=sh=>{sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vLp;").replace("#include <begin_vertex>","#include <begin_vertex>\nvLp=position;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vLp;").replace("#include <emissivemap_fragment>",
  "#include <emissivemap_fragment>\n{float lo=step(vLp.y,.98)*step(.3,abs(vLp.z));totalEmissiveRadiance+=vec3(1.,.9,.72)*9.*smoothstep(2.12,2.19,vLp.x)*lo+vec3(1.,.05,.03)*5.*smoothstep(-2.12,-2.19,vLp.x)*lo;}")};
const near_=(a,b)=>"{float nd=length(vFogWp.xz-cameraPosition.xz),nt=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);if(nd<("+a.toFixed(1)+"+"+(b-a).toFixed(1)+"*nt)*uNK)discard;}";
const NEARW=near_(66,92),NEARR=near_(96,128);
const SPILL=NEARW+"gl_FragColor.rgb+=diffuseColor.rgb*vec3(1.,.58,.25)*exp(-max(vFogWp.y,0.)/5.)*.5;";
/* ---- the hotel: a slab tower, modelled and lit in Blender. What each surface receives from the floodlights was traced there and comes in as
   one picture (hotel_lm.webp, light stored as sqrt(v/8)); here each material only says what the surface is made of. ---- */
const FACE="vec3 wn=cross(dFdx(vFogWp),dFdy(vFogWp));wn=dot(wn,wn)>1e-16?normalize(wn):vec3(0.,1.,0.);if(dot(wn,cameraPosition-vFogWp)<0.)wn=-wn;float ax=step(.5,abs(wn.x)),side=1.-step(.5,abs(wn.y)),u=mix(vFogWp.x,vFogWp.z,ax),y=vFogWp.y;vec3 vd=normalize(vFogWp-cameraPosition),Ua=ax>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),L=lmv()*uLK;";
const HCOM=`uniform sampler2D tLm,tStone;uniform samplerCube tEnv;uniform float uLK,uEK;varying vec2 vLm;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 lmv(){vec3 s=texture2D(tLm,vLm).rgb;s=s*s*8.;return s/(1.+.36*dot(s,vec3(.33)));}
/* a room seen through its window: o = where the sight line enters (0..1 across, 0..1 up), d = its direction in room units (z runs into the room).
   Finds which of the back wall, a side wall, the ceiling or the floor it reaches first, so the room shifts behind the glass as the view turns. */
vec3 room(vec2 o,vec3 d,float sd,vec3 lc){
 float tx=((d.x>0.?1.:0.)-o.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?1.:0.)-o.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=1./max(d.z,1e-3),t=min(tz,min(tx,ty));
 vec3 h=vec3(o,0.)+d*t,c;
 if(t==tz){c=vec3(.4,.35,.29)*(.45+.55*h.y);float px=.3+.4*fract(sd*7.);c=mix(c,vec3(.16,.22,.32)+.3*fract(sd*vec3(3.,5.,9.)),step(abs(h.x-px),.11)*step(abs(h.y-.58),.12));
  c=mix(c,vec3(.2,.13,.08),step(abs(h.x-.9),.07)*step(h.y,.7)*step(.5,fract(sd*11.)));c+=vec3(1.7,1.15,.6)*smoothstep(.24,0.,length(vec2(h.x-(.18+.6*fract(sd*23.)),(h.y-.3)*1.3)));}
 else if(t==ty){if(d.y>0.){c=vec3(.6,.56,.5);c+=vec3(2.8)*smoothstep(.1,.03,length(vec2(h.x-.5,h.z-.4)));}else c=vec3(.15,.11,.09)*(1.+1.1*exp(-h.z*3.));}
 else c=vec3(.38,.33,.28)*(.5+.5*h.y);
 return c*lc*(1.-.45*h.z);}`;
/* curtain wall: dark glass that mirrors the sky and the city round it, more strongly the flatter the view; a solid band at each floor;
   about one room in six lit, each a real room behind the glass, some with a curtain part drawn; a blue point of light on every fourth bay of every second storey */
const GLASS="{"+FACE+`if(side>.5){vec2 gp=vec2(u/1.5,(y-15.)/3.375),gc=floor(gp),gf=fract(gp),aw=min(fwidth(gp),vec2(.5));
 float h=hh(gc+ax*37.),fr=.2+.8*pow(clamp(1.-abs(dot(vd,wn)),0.,1.),4.);
 vec3 rf=reflect(vd,normalize(wn+vec3(h-.5,fract(h*7.3)-.5,fract(h*13.1)-.5)*.02)),env=textureLod(tEnv,rf,1.).rgb*uEK;
 float sp=1.-smoothstep(.2-aw.y,.2+aw.y,gf.y);
 vec2 rc=vec2(floor(gc.x*.5),gc.y);float rh=hh(rc+ax*91.),lit=step(.7,rh)*step(y,96.);
 vec3 lc=mix(vec3(1.,.6,.28),vec3(1.,.8,.56),fract(rh*17.));vec2 o=vec2(fract(gp.x*.5),gf.y);
 vec3 in_=room(o,vec3(dot(vd,Ua)/3.,vd.y/3.375,dot(vd,-wn)/4.6),rh,lc)*(.6+.5*fract(rh*29.));
 float cu=fract(rh*53.),lx=.2+.6*fract(rh*23.);vec3 sheer=lc*vec3(.5,.41,.3)*(.5+.22*sin(o.x*58.+rh*40.))*(.45+1.1*exp(-abs(o.x-lx)*3.)*(1.-.5*o.y));      /* half the lit rooms have the sheer curtain drawn, glowing most near the lamp */
 in_=mix(in_,sheer,step(cu,.5));in_=mix(in_,lc*vec3(.16,.12,.09)*(.8+.2*sin(o.x*90.)),step(.5,cu)*step(cu,.8)*step(o.x,.12+.2*fract(rh*71.)));
 in_=mix(in_,lc*.28,clamp((max(aw.x,aw.y)-.22)/.25,0.,1.));
 vec3 c=vec3(.004,.007,.014)+in_*lit*(1.-sp)*vec3(.8,.9,.95);c=mix(c,vec3(.004,.006,.01),sp);
 c=c*(1.-fr)+env*fr+L*(vec3(.022,.026,.034)+fr*.12);
 float dm=step(mod(gc.x+floor(gc.y*.5)*2.,4.),.5)*step(mod(gc.y,2.),.5)*step(y,84.),dd=length((gf-vec2(.5,.1))*vec2(1.5,3.375));c+=vec3(1.,.58,.18)*dm*smoothstep(.33,.09,dd)*6.5;
 gl_FragColor.rgb=c;}else gl_FragColor.rgb=vec3(.01);}`;
/* stone: its colour and joints are drawn here, the light on it is the traced light */
const STN=(tint,jy,ju)=>"{"+FACE+`vec3 tp=side>.5?texture2D(tStone,(ax>.5?vFogWp.zy:vFogWp.xy)/5.).rgb:texture2D(tStone,vFogWp.xz/5.).rgb;
 vec2 jp=vec2(y/${jy},u/${ju}),jw=fwidth(jp);float j=side>.5?1.-.26*(1.-smoothstep(0.,.03+jw.x,fract(jp.x)))*clamp(1.-jw.x*2.,0.,1.)-.16*(1.-smoothstep(0.,.04+jw.y,fract(jp.y)))*clamp(1.-jw.y*2.,0.,1.):1.;
 gl_FragColor.rgb=${tint}*(.52+.66*tp.g)*j*(L+vec3(.012,.016,.035));}`;
const PIER=STN("vec3(.86,.82,.72)","1.6875","1.2"),BASE=STN("1.75*vec3(.86,.8,.68)","1.6","2.4");      /* the base is lit harder than the bake has it */
/* windows of the base: a lit room behind each, or dark glass */
const PWIN=lit=>"{"+FACE+`float b=ax>.5?2.4444:2.4,s=ax>.5?vFogWp.z+31.:vFogWp.x+26.,fr=.12+.88*pow(clamp(1.-abs(dot(vd,wn)),0.,1.),4.);
 vec2 o=vec2((fract(s/b)-.24)/.52,(mod(y-5.4,3.2)-.75)/1.8);float rh=hh(vec2(floor(s/b)+ax*50.,floor((y-5.4)/3.2)));
 vec3 env=textureLod(tEnv,reflect(vd,wn),1.).rgb*uEK,c=vec3(.005,.008,.014);
 ${lit?"c=room(vec2(.5+(o.x-.5)*.6,o.y),vec3(dot(vd,Ua)/2.1,vd.y/1.8,dot(vd,-wn)/3.6),rh,mix(vec3(1.,.62,.3),vec3(1.,.8,.55),fract(rh*17.)))*(.8+.5*fract(rh*29.));c*=1.-.85*step(abs(o.x-.5),.035);":""}
 gl_FragColor.rgb=c*(1.-fr)+env*fr+L*.03;}`;
/* the glazed ground storey: one long lobby seen through the glass, a panelled back wall, a ceiling with rows of downlights, a polished floor */
const LOBBY="{"+FACE+`float du=dot(vd,Ua),dw=max(dot(vd,-wn),.03),tb=8./dw,tc=vd.y>0.?(4.5-y)/max(vd.y,1e-4):(y-.3)/max(-vd.y,1e-4),t=min(tb,tc),fr=.1+.9*pow(clamp(1.-abs(dot(vd,wn)),0.,1.),4.);
 vec3 h=vec3(u+du*t,y+vd.y*t,dw*t),c;
 if(t==tb){float pn=fract(h.x/1.2);c=vec3(.8,.52,.3)*(.72+.28*step(.05,pn))*(.65+.5*hh(vec2(floor(h.x/1.2),3.)))*(.6+.5*smoothstep(.3,4.5,h.y));
  c=mix(c,vec3(1.6,1.2,.8),step(abs(fract(h.x/9.6)-.5),.09)*step(abs(h.y-2.5),1.1));}
 else if(vd.y>0.){c=vec3(.75,.66,.54);vec2 q=fract(vec2(h.x,h.z)/1.6)-.5;c+=vec3(3.2,2.7,2.)*smoothstep(.15,.05,length(q));}
 else c=vec3(.4,.3,.22)*(1.+1.6*exp(-h.z*.45));
 c*=vec3(1.,.82,.58)*1.25;c*=1.-.8*step(abs(fract(u/(ax>.5?2.4444:2.4)*2.+.5)-.5),.012);
 gl_FragColor.rgb=c*(1.-fr)+textureLod(tEnv,reflect(vd,wn),1.).rgb*uEK*fr;}`;
const FRAME="{vec3 L=lmv()*uLK;gl_FragColor.rgb=vec3(.01,.012,.018)+L*vec3(.13,.13,.14);}";
const MATTE=a=>"{vec3 L=lmv()*uLK;gl_FragColor.rgb=(L+vec3(.012,.016,.035))*"+a+";}";
const EMIT=c=>"gl_FragColor.rgb="+c+";";
const OLD="if(vFogWp.x>-29.&&vFogWp.x<21.&&vFogWp.z>-32.5&&vFogWp.z<19.)discard;";       /* where the old main building stood */
const ROOF=NEARR+"{vec2 rq=floor(vFogWp.xz/2.6);float rk=fract(sin(dot(rq,vec2(12.9898,78.233)))*43758.5453);gl_FragColor.rgb*=.4+.45*step(.78,rk);gl_FragColor.rgb+=vec3(1.,.7,.4)*step(.992,rk)*.3;}";
const GLOW={ctxroof:ROOF,ctxroof2:ROOF,ctxroof3:ROOF,ctxroofg:ROOF,ctxequip:ROOF,ctxwallA:SPILL,ctxwallB:SPILL,ctxwallC:SPILL,ctxwallP:SPILL,paint:"gl_FragColor.rgb*=.5;",
  ctxpave:"if(abs(vFogWp.x)>403.||abs(vFogWp.z)>343.)discard;",campave:"gl_FragColor.rgb+=vec3(1.,.7,.42)*.02;",path:"gl_FragColor.rgb+=vec3(1.,.7,.42)*.02;"};
const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const base={};

export async function setup(ctx){
const {scene:sc,root,renderer:r,cam,sun,hemi,BK}=ctx,D=ctx.D.inst,H=ctx.D.hotel||{},T=THREE;
const N=new T.Group();N.name="night";root.add(N);          /* everything added here hangs off the model root, so it goes when another place is loaded */
const [mm,gg]=root.children;

/* ---- materials already in the scene ---- */
const seen=new Set(),inModel=new Set();mm.traverse(o=>{if(o.isMesh)inModel.add(o.material)});
root.traverse(o=>{if(!(o.isMesh||o.isInstancedMesh)||o===N)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(seen.has(m))return;seen.add(m);const n=m.name||"";
  if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){if(m.userData.env0==null)m.userData.env0=m.envMapIntensity;m.envMapIntensity=m.userData.env0*.1}
  if(/^ctxwall/.test(n))wrap(m,wall,GLOW[n]);else if(m.isShaderMaterial&&m.uniforms&&m.uniforms.uTint)wrap(m,tree);
  else wrap(m,inModel.has(m)&&/^ctx/.test(n)?low:null,(inModel.has(m)&&!/^ctx|^lampglass/.test(n)?OLD:"")+(GLOW[n]||""));
  if(n==="lampglass"){m.emissive.setRGB(1,.82,.55);m.emissiveIntensity=5}
  if(n==="water"&&!m.userData.nw){m.userData.nw=1;m.color.multiplyScalar(.25);m.envMapIntensity=.06;m.emissive.setRGB(.16,.1,.2);m.emissiveIntensity=.5}
  if(m.isMeshBasicMaterial&&!n&&m.color&&m.color.r+m.color.g+m.color.b>0&&!m.userData.dim){m.userData.dim=1;m.color.multiplyScalar(.3)}})});
BK.grounds.forEach(o=>{[o.userData.m0,o.userData.m1].forEach(m=>{if(m&&!seen.has(m)){seen.add(m);wrap(m,null,GLOW[m.name||""])}})});
const mvs=ctx.movers;if(mvs&&mvs.mesh&&!mvs.mesh.material.userData.lit){const m=mvs.mesh.material.clone();m.userData={lit:1};m.envMapIntensity=.1;wrap(m,carL);mvs.mesh.material=m}
if(base.uLs==null){base.uLs=BK.u.uLs.value;base.uBk=BK.u.uBk.value}
sun.intensity=.2;sun.color.setRGB(.6,.6,1);sun.castShadow=false;hemi.intensity=.15;hemi.color.setRGB(.4,.46,1);if(hemi.groundColor)hemi.groundColor.setRGB(.5,.3,.24);BK.u.uLs.value=base.uLs*.12;BK.u.uBk.value=base.uBk*.09;
sc.fog.color.setRGB(.04,.042,.1);if(sc.background&&sc.background.isColor)sc.background.setRGB(.04,.042,.1);document.body.style.background="#14132a";

/* ---- the tower ---- */
const G=new T.Group();G.name="tower";N.add(G);
const HU={tLm:{value:null},tStone:{value:null},tEnv:{value:null},uLK:{value:.45},uEK:{value:1.15}};
{const lt=(f,rep)=>{const t=new T.TextureLoader().load(f);t.flipY=false;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace}else{t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.colorSpace=T.NoColorSpace}return t};
 HU.tLm.value=lt("hotel_lm.webp");HU.tStone.value=lt("stone.jpg",1);
 const hx=sh=>{Object.assign(sh.uniforms,HU);sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec2 vLm;").replace("#include <begin_vertex>","#include <begin_vertex>\nvLm=uv;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+HCOM)};
 const SAFE="if(any(isnan(gl_FragColor.rgb))||any(isinf(gl_FragColor.rgb)))gl_FragColor.rgb=vec3(0.);gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,40.);";      /* one bad pixel would spread through the glow pass and black out the frame */
 const mk=(name,glow)=>{const m=new T.MeshStandardMaterial({color:new T.Color(.5,.5,.5),roughness:.6,envMapIntensity:0});m.name="ht"+name;wrap(m,hx,glow+SAFE);return m};
 const MM={glass:mk("glass",GLASS),stone:mk("stone",PIER),pstone:mk("pstone",BASE),pwin1:mk("pwin1",PWIN(1)),pwin0:mk("pwin0",PWIN(0)),lobby:mk("lobby",LOBBY),frame:mk("frame",FRAME),
  dark:mk("dark",MATTE("vec3(.07,.07,.08)")),terrace:mk("terrace",MATTE("vec3(.8,.72,.6)")),slot:mk("slot",MATTE("vec3(.05,.05,.06)")),
  led:mk("led",EMIT("vec3(2.3,1.2,.3)")),crown:mk("crown",EMIT("vec3(2.4,1.3,.34)")),gline:mk("gline",EMIT("vec3(1.55,.82,.2)")),lantern:mk("lantern","{"+FACE+"gl_FragColor.rgb=side>.5?vec3(1.5,.85,.22)*(.7+.3*step(.1,fract(u/1.2))):vec3(.03,.025,.02)+L*.08;}"),soffit:mk("soffit",EMIT("vec3(3.2,2.3,1.25)"))};
 const bin=atob(H.glb||""),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);      /* the model travels inside the data file, like the other places' models */
 const gl=await new Promise((ok,no)=>{const Ld=new GLTFLoader();Ld.setMeshoptDecoder(MeshoptDecoder);Ld.parse(buf.buffer,"",ok,no)});
 gl.scene.traverse(o=>{if(!o.isMesh)return;o.material=MM[o.material.name]||MM.dark;o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false});G.add(gl.scene);
 /* the ground round the tower: the traced light multiplies whatever is drawn there (lawn, paving, road), so each keeps its own colour */
 const gt=lt("hotel_gl.webp"),x0=-75,x1=59,y0=-58,y1=76,gg=new T.BufferGeometry();
 gg.setAttribute("position",new T.Float32BufferAttribute([x0,.34,-y0,x1,.34,-y0,x1,.34,-y1,x0,.34,-y1],3));gg.setAttribute("uv",new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));gg.setIndex([0,1,2,0,2,3]);
 const gm=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,uniforms:{t:{value:gt},uK:{value:14}},
  vertexShader:"varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:"varying vec2 vU;uniform sampler2D t;uniform float uK;void main(){vec3 s=texture2D(t,vU).rgb;vec2 e=min(vU,1.-vU);gl_FragColor=vec4(s*s*8.*uK*smoothstep(0.,.06,min(e.x,e.y)),1.);}"});
 const go=new T.Mesh(gg,gm);go.renderOrder=1;go.frustumCulled=false;N.add(go);ctx.info.hotel={lk:HU.uLK,ek:HU.uEK,gk:gm.uniforms.uK}}

/* ---- taller towers on some of the wide low blocks, and the city carried on beyond the model: boxes wearing painted night fronts
   (fac0..3.webp from mkfacade.py; one picture = 24 m across, 32 storeys up). Far off the pictures blend down by themselves into an even glow. ---- */
{const FM=[0,1,2,3].map(i=>{const t=new T.TextureLoader().load("fac"+i+".webp");t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
   const m=new T.MeshBasicMaterial({map:t,vertexColors:true});m.name="fac"+i;
   wrap(m,null,"{vec3 fn=cross(dFdx(vFogWp),dFdy(vFogWp));gl_FragColor.rgb*=1.2;if(abs(fn.y)>length(fn)*.7){vec2 rq=floor(vFogWp.xz/2.6);float rk=fract(sin(dot(rq,vec2(12.9898,78.233)))*43758.5453);gl_FragColor.rgb=vec3(.011,.013,.021)*(.7+.8*step(.78,rk))+vec3(1.,.7,.4)*step(.992,rk)*.3;}}");return m});
 {const B=FM.map(()=>({p:[],u:[],c:[],i:[]}));
  const quad=(b,P,U,col)=>{const k=b.p.length/3;P.forEach((v,q)=>{b.p.push(v[0],v[1],v[2]);b.u.push(U[q][0],U[q][1]);b.c.push(col[0],col[1],col[2])});b.i.push(k,k+1,k+2,k,k+2,k+3)};
  /* a box in scene axes. Each wall starts its picture on a whole bay and a whole storey, so windows are never cut at a corner or at the ground; each building has its own brightness and a slight tint. */
  const box=(bi,x0,x1,y0,y1,z0,z1,seed)=>{const b=B[bi%B.length],Lx=x1-x0,Lz=z1-z0,Hh=y1-y0,uo=(seed*5%16)/16,vo=(seed*7%32)/32,su=1/24,sv=1/105.6,k=.7+.55*((seed*37%100)/100),w=((seed*53%100)/100-.5)*.18,col=[k*(1+w),k,k*(1-w)];
   const side=(P,L)=>quad(b,P,[[uo,vo],[uo+L*su,vo],[uo+L*su,vo+Hh*sv],[uo,vo+Hh*sv]],col);
   side([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],Lx);side([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],Lx);
   side([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],Lz);side([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],Lz);
   quad(b,[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[[0,0],[0,0],[0,0],[0,0]],col)};
  const wm=FM;
  const R=rng(23),hero=[-8,-9];let nt=0,nf=0;
  (H.roofs||[]).forEach(q=>{const x0=q[0],x1=q[2],z0=-q[3],z1=-q[1],zt=q[4],w=x1-x0,d=z1-z0,hb=zt-q[5];if(w<20||d<20||hb>40||R()>.5)return;
   const dist=Math.hypot((x0+x1)/2-hero[0],(z0+z1)/2-hero[1]);if(dist<140)return;
   const ix=w*(.2+.1*R()),iz=d*(.2+.1*R()),top=Math.min(zt+[10,13,16,20,24,30][Math.floor(R()*6)],.27*dist+14);if(top<zt+8)return;      /* never tall enough to stand between the view and the tower's foot */
   const bi=Math.floor(R()*wm.length),seed=1+Math.floor(R()*999);box(bi,x0+ix,x1-ix,zt,top,z0+iz,z1-iz,seed);box(bi,x0+ix+2,x1-ix-2,top,top+2.6,z0+iz+2,z1-iz-2,seed);nt++});
  const Rb=rng(17),e=D.ext;
  for(let gx=-1500;gx<1500;gx+=47)for(let gz=-1500;gz<1500;gz+=47){if(gx>e[0]-14&&gx<e[1]+14&&gz>e[2]-14&&gz<e[3]+14)continue;if(Rb()>.62)continue;
   const w=18+18*Rb(),d=18+18*Rb(),h=[10,12,14,16,18,20,22,24,27,30,33,36,40,46,54][Math.floor(Rb()*15)],cx=gx+10*Rb()-5,cz=gz+10*Rb()-5,bi=Math.floor(Rb()*wm.length),seed=1+Math.floor(Rb()*999),ty=Rb();
   const X0=cx-w/2,X1=cx+w/2,Z0=cz-d/2,Z1=cz+d/2;nf++;
   if(ty<.35){box(bi,X0,X1,.05,h,Z0,Z1,seed);box(bi,X0+w*.2,X1-w*.2,h,h+3.3,Z0+d*.2,Z1-d*.2,seed)}
   else if(ty<.65){const hh=h+[6,10,15][Math.floor(Rb()*3)];box(bi,X0,X1,.05,8,Z0,Z1,seed);box(bi,X0+w*.18,X1-w*.3,8,hh,Z0+d*.22,Z1-d*.22,seed);box(bi,X0+w*.3,X1-w*.42,hh,hh+4,Z0+d*.32,Z1-d*.32,seed)}
   else if(ty<.85){box(bi,X0,X1,.05,h*.6,Z0,Z1,seed);box(bi,X0+w*.15,X1-w*.15,h*.6,h*.85,Z0+d*.15,Z1-d*.15,seed);box(bi,X0+w*.3,X1-w*.3,h*.85,h*1.05,Z0+d*.3,Z1-d*.3,seed)}
   else{box(bi,X0,X0+w*.42,.05,h,Z0,Z1,seed);box(bi,X0,X1,.05,h*.8,Z0,Z0+d*.42,seed)}}
  B.forEach((b,k)=>{if(!b.i.length)return;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(b.p,3));g.setAttribute("uv",new T.Float32BufferAttribute(b.u,2));g.setAttribute("color",new T.Float32BufferAttribute(b.c,3));g.setIndex(b.i);
   const o=new T.Mesh(g,FM[k]);o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;N.add(o)});
  ctx.info.towers=nt;ctx.info.far=nf}}

/* ---- sky: the sun has gone, a thin band of afterglow is left; a ring of mountains (mount.webp, painted by mkmount.py) and the lights of the city out to them ---- */
const MT=new T.TextureLoader().load("mount.webp");MT.wrapS=T.RepeatWrapping;MT.generateMipmaps=false;MT.minFilter=T.LinearFilter;MT.colorSpace=T.NoColorSpace;
const az=ctx.VIEW.hotel.az,sunDir=new T.Vector2(-Math.sin(az+.35),-Math.cos(az+.35)).normalize();
const sky=new T.Mesh(new T.SphereGeometry(4800,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uSun:{value:sunDir},uCam:{value:new T.Vector3()},tM:{value:MT}},
  vertexShader:"varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:`varying vec3 vD;uniform vec2 uSun;uniform vec3 uCam;uniform sampler2D tM;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
  float fb(vec2 p){return .5*n2(p)+.25*n2(p*2.1+3.)+.125*n2(p*4.3+7.)+.0625*n2(p*8.7+11.);}
  void main(){vec3 d=normalize(vD);float e=d.y,a=atan(-d.x,-d.z),g=pow(max(dot(normalize(d.xz),uSun),0.),3.);
   vec3 c=mix(vec3(1.3,.5,.17),vec3(.8,.22,.2),smoothstep(.0,.05,e));c=mix(c,vec3(.2,.085,.24),smoothstep(.035,.13,e));c=mix(c,vec3(.03,.04,.15),smoothstep(.09,.26,e));c=mix(c,vec3(.008,.013,.055),smoothstep(.16,.5,e));
   c=mix(mix(vec3(.014,.022,.09),vec3(.06,.05,.15),smoothstep(.12,.0,e)),c,.12+.88*g);
   float cl=fb(vec2(a*3.2,e*34.)+5.);cl=smoothstep(.46,.66,cl)*smoothstep(.03,.08,e)*(1.-smoothstep(.24,.46,e));
   c=mix(c,mix(vec3(.03,.028,.08),vec3(.7,.22,.2),(.15+.85*g)*(1.-smoothstep(.05,.2,e))),cl*.8);
   float st=step(.9985,h1(floor(vec2(a*420.,e*420.))))*smoothstep(.12,.4,e)*(1.-cl);c+=vec3(.5,.55,.7)*st*.6;      /* a few stars high up */
   vec3 hz=${HAZE};
   if(e<.203){vec4 mt=texture2D(tM,vec2(a/6.2831853+.5,(e+.01)/.215));      /* r lit slope, g haze in front, b house lights, a mountain */
    vec3 air=mix(vec3(.05,.045,.13),vec3(.5,.17,.16),g*.75)*.55+hz*.45;      /* the colour distance turns things: the sky low down on that side, mixed with the city haze */
    vec3 rock=mix(vec3(.008,.01,.026),vec3(.045,.04,.085),mt.r)+vec3(.4,.13,.08)*g*mt.r*mt.r*.1;
    c=mix(c,mix(mix(rock,air,mt.g),hz,smoothstep(.022,0.,e)*.85),mt.a);c+=vec3(1.,.62,.28)*mt.b*mt.a*.9;}
   if(e<0.){float sd=uCam.y/max(-e,1e-4);vec2 p=uCam.xz+d.xz*sd;float air=1.-exp(-sd*.00078);
    vec3 b=vec3(.018,.02,.04)*(.75+.5*n2(p/70.));
    vec2 q=floor(vec2(a*1000.,e*1000.));float k=h1(q),mk=smoothstep(.3,.6,n2(p/240.+3.));
    vec3 li=mix(vec3(1.,.58,.24),vec3(.9,.9,1.),step(.7,fract(k*53.)))*step(.96,k)*(.25+1.2*fract(k*17.))*(.12+.88*mk*mk);
    vec2 rd=abs(fract(p/vec2(118.,98.)+.5)-.5)*vec2(118.,98.);float rl=step(min(rd.x,rd.y),9.);li+=vec3(1.,.5,.18)*rl*step(.84,h1(q+7.))*.6;
    c=mix(b,hz,air)+li*exp(-sd*.0005);}
   gl_FragColor=vec4(c,1.);}`}));
sky.renderOrder=-10;sky.frustumCulled=false;sky.onBeforeRender=()=>{sky.position.copy(cam.position);sky.material.uniforms.uCam.value.copy(cam.position)};N.add(sky);

/* ---- lamps ---- */
const street=[],garden=[];
{const K=7.6,X=D.xr,Y=D.yr,ex=D.ext;let k=0;
 X.forEach(x=>{for(let y=ex[2]+12;y<ex[3];y+=29){if(Y.some(v=>Math.abs(v-y)<11))continue;const sd=(k++%2)?1:-1;street.push([x+sd*K,y,-sd,0])}});
 Y.forEach(y=>{for(let x=ex[0]+12;x<ex[1];x+=29){if(X.some(v=>Math.abs(v-x)<11))continue;const sd=(k++%2)?1:-1;street.push([x,y+sd*K,0,-sd])}});
 D.trees.forEach((t,i)=>{if(t[3]>1)return;if(t[1]>-36&&t[1]<20&&t[2]>-22&&t[2]<36)return;const near=Math.abs(t[1])<62&&Math.abs(t[2])<48;if(i%(near?2:5))return;const a=i*2.399;garden.push([t[1]+Math.cos(a)*2.2,t[2]+Math.sin(a)*2.2])})}
const poolMat=(col)=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{uCol:{value:new T.Vector3(...col)}},
  vertexShader:"varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
  fragmentShader:"varying vec2 vU;varying vec3 vW;uniform vec3 uCol;void main(){float d=length(vU-.5)*2.;float a=pow(max(1.-d,0.),2.)+.5*exp(-d*d*14.);gl_FragColor=vec4(uCol*a*exp(-length(vW-cameraPosition)*.00075),1.);}"});
const pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);const m4=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),sv=new T.Vector3();
function pools(L,rad,col,y){const im=new T.InstancedMesh(pg,poolMat(col),L.length);L.forEach((p,i)=>{v.set(p[0]+(p[2]||0)*2.5,y,-p[1]-(p[3]||0)*2.5);sv.set(rad*2,1,rad*2);m4.compose(v,q,sv);im.setMatrixAt(i,m4)});im.frustumCulled=false;im.renderOrder=2;N.add(im);return im}
pools(street,17,[.66,.36,.13],.32);pools(garden,6.5,[.5,.3,.11],.34);
{const cg=new T.CylinderGeometry(.09,.13,8.6,6);cg.translate(0,4.3,0);const im=new T.InstancedMesh(cg,new T.MeshBasicMaterial({color:0x0b0c10}),street.length);
 street.forEach((p,i)=>{v.set(p[0],0,-p[1]);sv.set(1,1,1);m4.compose(v,q,sv);im.setMatrixAt(i,m4)});im.frustumCulled=false;N.add(im)}
/* points of light that always face the camera: lamp heads, garden lights, red lights on the tall towers, and the aircraft */
const ptMat=()=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{uS:{value:1}},
  vertexShader:"attribute float aS;attribute vec3 aC;uniform float uS;varying float vF;varying vec3 vC;void main(){vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float px=aS*uS/-mv.z;vF=min(1.,px/3.);gl_PointSize=clamp(px,2.5,90.);}",
  fragmentShader:"varying float vF;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*40.)*1.5+pow(max(1.-d,0.),2.5)*.3;gl_FragColor=vec4(vC*a*(.35+.65*vF),1.);}"});
const buf=new T.Vector2(),scale=m=>{r.getDrawingBufferSize(buf);m.uniforms.uS.value=(cam.view&&cam.view.enabled?cam.view.fullHeight*buf.y/cam.view.height:buf.y)/(2*Math.tan(cam.fov*Math.PI/360))};
function points(L){const n=L.length,pos=new Float32Array(n*3),sz=new Float32Array(n),cl=new Float32Array(n*3);L.forEach((p,i)=>{pos.set([p[0],p[1],p[2]],i*3);sz[i]=p[3];cl.set(p[4],i*3)});
  const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("aS",new T.BufferAttribute(sz,1));g.setAttribute("aC",new T.BufferAttribute(cl,3));
  const m=ptMat(),o=new T.Points(g,m);o.frustumCulled=false;o.renderOrder=4;o.onBeforeRender=()=>scale(m);N.add(o);return o}
const WARM=[1,.72,.4];
points(street.map(p=>[p[0]+p[2]*1.4,8.6,-p[1]-p[3]*1.4,6.5,WARM]).concat(garden.map(p=>[p[0],1.5,-p[1],3.2,WARM])));
points([[-19.6,102.5,-26.6],[3.6,102.5,-26.6],[-19.6,102.5,8.6],[3.6,102.5,8.6],[-8,109.1,-25.8],[-8,109.1,7.8]].map(p=>[p[0],p[1],p[2],5,[1,.06,.04]]));      /* red lights on the roof */
points((H.lamps||[]).filter(p=>!p[3]||p[1]<2).map(p=>[p[0],p[1],p[2],p[3]?1.9:2.8,p[3]?[1,.66,.32]:[1,.78,.45]]));      /* the heads of the floodlights, where the traced beams start */
/* headlight beams on the road in front of each moving car */
if(mvs&&mvs.mesh){const mv=mvs.mesh,bm=new T.InstancedMesh(pg,poolMat([.27,.25,.2]),mv.count),a=new T.Matrix4(),o=new T.Matrix4().compose(new T.Vector3(8.5,.3,0),new T.Quaternion(),new T.Vector3(15,1,5.5));
 bm.frustumCulled=false;bm.renderOrder=2;bm.userData.noenv=1;bm.onBeforeRender=()=>{for(let i=0;i<mv.count;i++){mv.getMatrixAt(i,a);a.multiply(o);bm.setMatrixAt(i,a)}bm.instanceMatrix.needsUpdate=true};N.add(bm)}
/* seen from above a car is its lights: a white point at the nose, a red one at the tail, and a red smear on the road behind it */
if(mvs&&mvs.mesh){const mv=mvs.mesh,n=mv.count,pos=new Float32Array(n*6),col=new Float32Array(n*6),g=new T.BufferGeometry(),a=new T.Matrix4(),v=new T.Vector3();
 for(let i=0;i<n;i++)col.set([1,.93,.78,1,.09,.04],i*6);
 g.setAttribute("position",new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute("color",new T.BufferAttribute(col,3));
 const dc=document.createElement("canvas");dc.width=dc.height=32;{const dx=dc.getContext("2d"),dg=dx.createRadialGradient(16,16,0,16,16,16);dg.addColorStop(0,"rgba(255,255,255,1)");dg.addColorStop(.3,"rgba(255,255,255,.6)");dg.addColorStop(1,"rgba(255,255,255,0)");dx.fillStyle=dg;dx.fillRect(0,0,32,32)}
 const pm=new T.PointsMaterial({size:5.5,map:new T.CanvasTexture(dc),sizeAttenuation:false,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});pm.color.setRGB(2.6,2.6,2.6);      /* round, soft-edged points */
 const pts=new T.Points(g,pm);pts.frustumCulled=false;pts.renderOrder=3;
 pts.onBeforeRender=()=>{for(let i=0;i<n;i++){mv.getMatrixAt(i,a);v.set(2.25,.75,0).applyMatrix4(a);pos[i*6]=v.x;pos[i*6+1]=v.y;pos[i*6+2]=v.z;v.set(-2.25,.8,0).applyMatrix4(a);pos[i*6+3]=v.x;pos[i*6+4]=v.y;pos[i*6+5]=v.z}g.attributes.position.needsUpdate=true};N.add(pts);
 const tm=new T.InstancedMesh(pg,poolMat([.5,.05,.025]),n),o=new T.Matrix4().compose(new T.Vector3(-4.6,.3,0),new T.Quaternion(),new T.Vector3(6.5,1,3.4));
 tm.frustumCulled=false;tm.renderOrder=2;tm.userData.noenv=pts.userData.noenv=1;tm.onBeforeRender=()=>{for(let i=0;i<n;i++){mv.getMatrixAt(i,a);a.multiply(o);tm.setMatrixAt(i,a)}tm.instanceMatrix.needsUpdate=true};N.add(tm);ctx.info.cars=n}
/* aircraft: three of them a long way off, each a white, a red and a green light, crossing the sky very slowly */
{const L=[],P=[[0,3600,330,.0035],[2.2,4100,420,-.0028],[4.3,3300,300,.0031]];P.forEach(()=>{L.push([0,0,0,26,[1,.97,.9]],[0,0,0,17,[1,.06,.04]],[0,0,0,17,[.1,1,.3]])});
 const o=points(L),pa=o.geometry.attributes.position,t0=performance.now(),old=o.onBeforeRender;
 o.onBeforeRender=()=>{old();const t=(performance.now()-t0)/1000;P.forEach((p,i)=>{const a=p[0]+p[3]*t,x=Math.sin(a)*p[1],z=Math.cos(a)*p[1],dx=Math.cos(a)*Math.sign(p[3]),dz=-Math.sin(a)*Math.sign(p[3]);
   pa.setXYZ(i*3,x-dx*18,p[2]+6,z-dz*18);pa.setXYZ(i*3+1,x+dz*16,p[2],z-dx*16);pa.setXYZ(i*3+2,x-dz*16,p[2],z+dx*16)});pa.needsUpdate=true}}

{const crt=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),cc=new T.CubeCamera(2,6000,crt);cc.position.set(-8,52,-9);
 const shoot=()=>{const tm=r.toneMapping,cp=r.clippingPlanes,hid=N.children.filter(o=>o.userData.noenv&&o.visible);hid.forEach(o=>{o.visible=false});      /* car lights are left out: mirrored in the glass they read as pink smears */
  r.toneMapping=T.NoToneMapping;r.clippingPlanes=[];G.visible=false;NKU.value=0;cc.update(r,sc);NKU.value=1;G.visible=true;hid.forEach(o=>{o.visible=true});r.toneMapping=tm;r.clippingPlanes=cp;HU.tEnv.value=crt.texture};
 shoot();setTimeout(()=>{if(N.parent)shoot()},2500);ctx.info.shoot=shoot}
if(BK.post&&BK.post.passes[1]){const bl=BK.post.passes[1];bl.strength=.42;bl.threshold=1.7;bl.radius=.5}
if(BK.grade){BK.grade.uniforms.uCon.value=1.1;BK.grade.uniforms.uVeil.value=0;BK.grade.uniforms.uWarm.value=.15}
if(ctx.BIRDS&&ctx.BIRDS.mesh)ctx.BIRDS.mesh.visible=false;
if(base.ars==null)base.ars=ctx.ctl.autoRotateSpeed;ctx.ctl.autoRotateSpeed=base.ars*.5;      /* turns at half the pace of the daytime places: down here the near blocks pass quickly */
ctx.info.street=street.length;ctx.info.garden=garden.length;ctx.info.materials=seen.size;
}
