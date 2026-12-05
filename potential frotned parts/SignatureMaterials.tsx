"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import type {CSSProperties,PointerEvent as PE} from "react";
import {useReducedMotion} from "motion/react";
import {useSpringVector} from "./PhysicsMotion";
import type {StudyPoint} from "./SignatureStudies";
import "./signature-studies.css";
type Styled={className?:string;style?:CSSProperties};
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(t:number)=>{const v=clamp(t);return v*v*(3-2*v)};
function roundedBox(x:number,y:number,cx:number,cy:number,w:number,h:number,r:number){const qx=Math.abs(x-cx)-w/2+r,qy=Math.abs(y-cy)-h/2+r;return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r}
export type HeightField=(x:number,y:number)=>number;
/** Height in world pixels; an embossed plate with rounded bevels and recessed grooves. */
export const defaultRelief:HeightField=(x,y)=>{
 const px=x*440,py=y*222,plate=smooth(-roundedBox(px,py,220,111,420,205,13)/7),inside=smooth(-roundedBox(px,py,220,111,397,178,6)/4),ridge=.5+.5*Math.cos(px*.37),groove=Math.pow(ridge,6)*2.8*inside;
 const raised=smooth(-roundedBox(px,py,220,111,156,82,13)/8),inset=smooth(-roundedBox(px,py,220,111,130,57,8)/5);
 const symbol=[-15,0,15].reduce((s,dy)=>s+smooth(-roundedBox(px,py,220,111+dy,41-Math.abs(dy)*.52,3.8,1.8)/1.9),0);
 return plate*7-groove*(1-raised)+raised*12-inset*1.7-symbol*1.8*inset
};
export type DynamicReliefLightingProps=Styled&{light:StudyPoint;onLightChange:(p:StudyPoint)=>void;heightField?:HeightField;tint?:readonly [number,number,number];intensity?:number;ambient?:number;lightHeight?:number;label?:string};
/** Rasterized height field, central-difference normals, Blinn-Phong specular and occlusion rays. */
export function DynamicReliefLighting({light,onLightChange,heightField=defaultRelief,tint=[76,76,79],intensity=1.1,ambient=0,lightHeight=100,label="Relief study",className="",style}:DynamicReliefLightingProps){
 const canvas=useRef<HTMLCanvasElement>(null),[lx,ly]=useSpringVector([clamp(light.x),clamp(light.y)],{stiffness:310,damping:30,mass:.8}),W=440,H=222;
 const field=useMemo(()=>{const z=new Float32Array(W*H),nx=new Float32Array(W*H),ny=new Float32Array(W*H),nz=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=heightField(x/(W-1),y/(H-1));z[y*W+x]=Number.isFinite(v)?clamp(v,-50,50):0}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,dx=(z[y*W+Math.min(W-1,x+1)]-z[y*W+Math.max(0,x-1)])*.5,dy=(z[Math.min(H-1,y+1)*W+x]-z[Math.max(0,y-1)*W+x])*.5,n=Math.hypot(dx,dy,1);nx[i]=-dx/n;ny[i]=-dy/n;nz[i]=1/n}return {z,nx,ny,nz}
 },[heightField]);
 useEffect(()=>{const el=canvas.current,ctx=el?.getContext("2d");if(!el||!ctx)return;const im=ctx.createImageData(W,H),{z,nx,ny,nz}=field,px=lx*W,py=ly*H,pz=clamp(lightHeight,35,350),power=clamp(intensity,0,3),rgb=tint,shadowSteps=[3,7,12,20,32];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,dx=px-x,dy=py-y,dz=pz-z[i],dist=Math.hypot(dx,dy,dz),ux=dx/dist,uy=dy/dist,uz=dz/dist,diff=Math.max(0,nx[i]*ux+ny[i]*uy+nz[i]*uz),half=Math.hypot(ux,uy,uz+1),spec=Math.max(0,(nx[i]*ux+ny[i]*uy+nz[i]*(uz+1))/half)**23;
   let shadow=1;for(const k of shadowSteps){const a=k/Math.max(1,dist),sx=Math.round(x+dx*a),sy=Math.round(y+dy*a);if(sx<0||sx>=W||sy<0||sy>=H)continue;if(z[sy*W+sx]>z[i]+dz*a+.75){shadow=.38;break}}
   const attenuation=1/(1+((dx*dx+dy*dy)/(135*135))),lit=.31+power*diff*attenuation*shadow*1.25,glint=power*spec*attenuation*shadow*100,base=z[i]<.05?.48:1;for(let j=0;j<3;j++)im.data[i*4+j]=clamp(ambient+rgb[j]*base*lit+glint,0,255);im.data[i*4+3]=255
  }ctx.putImageData(im,0,0);el.dataset.lightX=lx.toFixed(3);el.dataset.lightY=ly.toFixed(3)
 },[field,lx,ly,intensity,ambient,lightHeight,tint[0],tint[1],tint[2]]);
 function point(e:PE<HTMLCanvasElement>){const b=e.currentTarget.getBoundingClientRect();onLightChange({x:clamp((e.clientX-b.left)/Math.max(1,b.width)),y:clamp((e.clientY-b.top)/Math.max(1,b.height))})}
 return <section className={"sig-root sig-relief "+className} style={style}><header className="sig-header"><b>{label}</b><span>Height field</span></header><div className="sig-material-surface"><canvas ref={canvas} width={W} height={H} aria-label="Light position. Move pointer or use arrow keys." tabIndex={0} onPointerMove={e=>{if(e.pointerType!=="touch"||e.buttons)point(e)}} onPointerDown={e=>{if(e.pointerType==="touch")e.currentTarget.setPointerCapture(e.pointerId);point(e)}} onKeyDown={e=>{const dx=e.key==="ArrowLeft"?-.05:e.key==="ArrowRight"?.05:0,dy=e.key==="ArrowUp"?-.05:e.key==="ArrowDown"?.05:0;if(dx||dy){e.preventDefault();onLightChange({x:clamp(light.x+dx),y:clamp(light.y+dy)})}}}/><span className="sig-light-marker" style={{left:lx*100+"%",top:ly*100+"%"}} aria-hidden="true"/></div></section>
}

type Particle={x:number;y:number;rx:number;ry:number;vx:number;vy:number};
export type ParticleTypographyProps=Styled&{text:string;fontFamily?:string;fontWeight?:number;spacing?:number;radius?:number;force?:number;stiffness?:number;damping?:number;color?:string;disturbance?:StudyPoint|null;label?:string};
/** Real rasterized glyph samples, each with a fixed rest position and damped spring. */
export function ParticleTypography({text,fontFamily="system-ui, sans-serif",fontWeight=650,spacing=4,radius=52,force=1300,stiffness=78,damping=15,color="#dadade",disturbance=null,label="Particle typography",className="",style}:ParticleTypographyProps){
 const canvas=useRef<HTMLCanvasElement>(null),wake=useRef<()=>void>(()=>{}),driver=useRef<StudyPoint|null>(null),external=useRef(disturbance),keyPos=useRef<StudyPoint>({x:.5,y:.5}),still=!!useReducedMotion(),[count,setCount]=useState(0);
 external.current=disturbance;
 useEffect(()=>{
  const el=canvas.current,ctx=el?.getContext("2d");if(!el||!ctx)return;let w=400,h=205,particles:Particle[]=[],frame=0,last=0,acc=0,visible=true,dead=false;
  const gap=clamp(spacing,2,12),k=clamp(stiffness,10,240),d=clamp(damping,3,40),range=clamp(radius,12,180),f=clamp(force,0,6000);
  function draw(){ctx!.clearRect(0,0,w,h);ctx!.fillStyle=color;for(const p of particles){ctx!.globalAlpha=.65+.35*clamp(1-Math.hypot(p.x-p.rx,p.y-p.ry)/80);ctx!.fillRect(p.x-gap*.19,p.y-gap*.19,Math.max(1,gap*.38),Math.max(1,gap*.38))}ctx!.globalAlpha=1}
  function step(dt:number){const target=driver.current??external.current;let energy=0;for(const p of particles){let ax=(p.rx-p.x)*k-d*p.vx,ay=(p.ry-p.y)*k-d*p.vy;if(target){const dx=p.x-target.x*w,dy=p.y-target.y*h,dist=Math.hypot(dx,dy);if(dist<range){const m=f*(1-dist/range)**2,angle=dist<.01?(p.rx+p.ry)*.17:Math.atan2(dy,dx);ax+=Math.cos(angle)*m;ay+=Math.sin(angle)*m}}p.vx+=ax*dt;p.vy+=ay*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;energy=Math.max(energy,Math.hypot(p.x-p.rx,p.y-p.ry),Math.hypot(p.vx,p.vy)*.08)}return energy}
  function tick(now:number){frame=0;if(dead||!visible||still)return;acc+=Math.min(.05,(now-last)/1000);last=now;let energy=0;while(acc>=.008){energy=step(.008);acc-=.008}draw();el!.dataset.energy=energy.toFixed(3);if(driver.current||external.current||energy>.08||particles.some(p=>Math.abs(p.x-p.rx)+Math.abs(p.y-p.ry)>.1))frame=requestAnimationFrame(tick);else{for(const p of particles){p.x=p.rx;p.y=p.ry;p.vx=p.vy=0}el!.dataset.energy="0";draw()}}
  function start(){if(dead||frame||still||!visible)return;last=performance.now();acc=.008;frame=requestAnimationFrame(tick)}
  function rebuild(){if(dead)return;const r=el!.getBoundingClientRect();if(!r.width||!r.height)return;w=Math.round(r.width);h=Math.round(r.height);const pixelRatio=Math.min(2,window.devicePixelRatio||1);el!.width=Math.round(w*pixelRatio);el!.height=Math.round(h*pixelRatio);ctx!.setTransform(pixelRatio,0,0,pixelRatio,0,0);
   const mask=document.createElement("canvas");mask.width=w;mask.height=h;const m=mask.getContext("2d",{willReadFrequently:true});if(!m)return;const sample=text.slice(0,120);let size=Math.min(h*.64,126);m.font=fontWeight+" "+size+"px "+fontFamily;const measured=m.measureText(sample).width;if(measured>w*.88){size*=w*.88/Math.max(1,measured);m.font=fontWeight+" "+size+"px "+fontFamily}m.textAlign="center";m.textBaseline="middle";m.fillStyle="#fff";m.fillText(sample,w/2,h/2);const rgba=m.getImageData(0,0,w,h).data;particles=[];
   for(let y=0;y<h;y+=gap)for(let x=0;x<w;x+=gap){const j=(Math.round(y)*w+Math.round(x))*4+3;if(rgba[j]>155)particles.push({x,y,rx:x,ry:y,vx:0,vy:0})}setCount(particles.length);el!.dataset.energy="0";draw();start()
  }
  const ro=new ResizeObserver(rebuild),io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible){cancelAnimationFrame(frame);frame=0;driver.current=null}else start()});ro.observe(el);io.observe(el);wake.current=start;rebuild();document.fonts.ready.then(()=>{if(!dead)rebuild()});return()=>{dead=true;cancelAnimationFrame(frame);ro.disconnect();io.disconnect();wake.current=()=>{}}
 },[text,fontFamily,fontWeight,spacing,radius,force,stiffness,damping,color,still]);
 useEffect(()=>{wake.current()},[disturbance?.x,disturbance?.y]);
 function move(e:PE<HTMLCanvasElement>){if(still)return;const b=e.currentTarget.getBoundingClientRect();driver.current={x:clamp((e.clientX-b.left)/Math.max(1,b.width)),y:clamp((e.clientY-b.top)/Math.max(1,b.height))};wake.current()}
 function release(){driver.current=null;wake.current()}
 return <section className={"sig-root sig-particles "+className} style={style}><header className="sig-header"><b>{label}</b><span>{count} particles</span></header><canvas ref={canvas} data-count={count} role="img" aria-label={text+". Move pointer or use arrow keys to disturb particles; Escape releases."} tabIndex={0} onPointerMove={e=>{if(e.pointerType!=="touch"||e.buttons)move(e)}} onPointerDown={e=>{if(e.pointerType==="touch")e.currentTarget.setPointerCapture(e.pointerId);move(e)}} onPointerLeave={release} onPointerUp={e=>{if(e.pointerType==="touch")release()}} onPointerCancel={release} onLostPointerCapture={release} onBlur={release} onKeyDown={e=>{if(e.key==="Escape"){release();return}const dx=e.key==="ArrowLeft"?-.07:e.key==="ArrowRight"?.07:0,dy=e.key==="ArrowUp"?-.07:e.key==="ArrowDown"?.07:0;if((dx||dy)&&!still){e.preventDefault();keyPos.current={x:clamp(keyPos.current.x+dx),y:clamp(keyPos.current.y+dy)};driver.current=keyPos.current;wake.current()}}}/></section>
}
