"use client";
import {useEffect,useId,useRef,useState,useMemo} from "react";
import type {CSSProperties,ReactNode,PointerEvent as PE,KeyboardEvent as KE} from "react";
import {useReducedMotion} from "motion/react";
import {useSpringVector} from "./PhysicsMotion";
import {springStep,springSettled,type SpringConfig,type SpringState} from "./spring-physics";
import {DataReadout} from "./DataReadout";
import "./signature-studies.css";
type Styled={className?:string;style?:CSSProperties};
export type StudyPoint={x:number;y:number};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const spring:SpringConfig={stiffness:300,damping:28,mass:.85};
const xy=(e:PE<SVGElement>,svg:SVGSVGElement|null)=>{const m=svg?.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):null};
const distance=(a:StudyPoint,b:StudyPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const pathOf=(points:readonly StudyPoint[])=>points.map((p,i)=>(i?"L":"M")+p.x.toFixed(3)+" "+p.y.toFixed(3)).join(" ");
function Grip(){return <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><path d="M3 4h10M3 8h10M3 12h10"/></svg>}

export type WorkspaceDock="floating"|"left"|"right";
export type FluidWorkspaceDockingProps=Styled&{dock:WorkspaceDock;onDockChange:(dock:WorkspaceDock)=>void;children:ReactNode;panel:ReactNode;navigation?:ReactNode;panelLabel?:string;label?:string;dockWidth?:number;spring?:SpringConfig};
/** A single physical panel; preview reserves real space before the panel docks. */
export function FluidWorkspaceDocking({dock,onDockChange,children,panel,navigation,panelLabel="Inspector",label="Workspace",dockWidth=.33,spring:config=spring,className="",style}:FluidWorkspaceDockingProps){
 const host=useRef<HTMLDivElement>(null),gesture=useRef<{id:number;dx:number;dy:number;start:StudyPoint;moved:boolean}|null>(null);
 const [floating,setFloating]=useState<StudyPoint>({x:.51,y:.14}),[drag,setDrag]=useState<{p:StudyPoint;zone:WorkspaceDock}|null>(null),latestDrag=useRef<{p:StudyPoint;zone:WorkspaceDock}|null>(null);
 const nav=navigation? .19:0,w=clamp(dockWidth,.25,.45),gap=.016,fw=Math.min(.43,w+.07),fh=.72,zone=drag?.zone??dock;
 const room=1-nav-gap*2,mainX=nav+gap+(zone==="left"?w+gap:0),mainW=room-(zone==="floating"?0:w+gap);
 const final=[dock==="left"?nav+gap:dock==="right"?1-w-gap:floating.x,dock==="floating"?floating.y:.035,dock==="floating"?fw:w,dock==="floating"?fh:.93];
 const targets=[mainX,mainW,...(drag?[drag.p.x,drag.p.y,fw,fh]:final)];
 const [mx,mw,px,py,pw,ph]=useSpringVector(targets,config);
 function local(e:PE){const r=host.current!.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width),y:(e.clientY-r.top)/Math.max(1,r.height)}}
 function down(e:PE<HTMLButtonElement>){if(e.button!==0||!e.isPrimary)return;e.preventDefault();e.currentTarget.focus();const p=local(e);gesture.current={id:e.pointerId,dx:p.x-px,dy:p.y-py,start:p,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE<HTMLButtonElement>){const g=gesture.current;if(g?.id!==e.pointerId)return;const p=local(e);if(!g.moved&&distance(p,g.start)<.015)return;g.moved=true;const z:WorkspaceDock=p.x>.79?"right":p.x<nav+.17?"left":"floating";const next={p:{x:clamp(p.x-g.dx,nav+.005,1-fw-gap),y:clamp(p.y-g.dy,.025,1-fh-.025)},zone:z};latestDrag.current=next;setDrag(next)}
 function end(e:PE<HTMLButtonElement>,cancel=false){const g=gesture.current;if(g?.id!==e.pointerId)return;gesture.current=null;const next=latestDrag.current;latestDrag.current=null;if(!cancel&&next&&g.moved){setFloating(next.p);onDockChange(next.zone)}setDrag(null)}
 const pos=(x:number,y:number,w:number,h:number)=>({left:x*100+"%",top:y*100+"%",width:Math.max(0,w)*100+"%",height:Math.max(0,h)*100+"%"});
 return <section className={"sig-root sig-docking "+className} style={style} data-dock={dock} data-preview={zone}><header className="sig-header"><b>{label}</b><span>Layout</span></header><div className="sig-workspace" ref={host}>
  {navigation&&<aside className="sig-workspace-nav" style={pos(gap,.035,nav-gap,.93)}>{navigation}</aside>}
  <div className="sig-workspace-main" style={pos(mx,.035,mw,.93)}>{children}</div>
  {drag&&zone!=="floating"&&<div className="sig-dock-target" style={pos(zone==="left"?nav+gap:1-w-gap,.035,w,.93)}/>}
  <aside className="sig-dock-panel" data-floating={!!drag||dock==="floating"} style={pos(px,py,pw,ph)}>
   <button type="button" className="sig-dock-handle" aria-label={panelLabel+" docking handle"} onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"||e.key==="Home"||e.key==="Escape"){e.preventDefault();onDockChange(e.key==="ArrowLeft"?"left":e.key==="ArrowRight"?"right":"floating")}}}><Grip/><span>{panelLabel}</span></button><div className="sig-dock-content">{panel}</div>
  </aside>
 </div></section>
}

export type FocusLensItem={id:string;label:string;value?:ReactNode;detail?:ReactNode};
export type FocusLensProps=Styled&{items:readonly FocusLensItem[];active:string|null;onActiveChange:(id:string|null)=>void;label?:string;height?:number;spring?:SpringConfig};
/** A fixed viewport with a weighted focus row; surrounding rows compress without vanishing. */
export function FocusLens({items,active,onActiveChange,label="Records",height=204,spring:config=spring,className="",style}:FocusLensProps){
 const hoverPoint=useRef<StudyPoint|null>(null);
 const selected=items.findIndex(i=>i.id===active),n=Math.max(1,items.length),usable=Math.max(n*14,height-(n-1)*3),base=usable/n;
 const expanded=Math.max(base,Math.min(100,usable-(n-1)*15)),others=(usable-expanded)/Math.max(1,n-1);
 const targets=items.map((_,i)=>selected<0||n===1?base:i===selected?expanded:others);
 const heights=useSpringVector(targets,config);
 return <section className={"sig-root sig-focus "+className} style={style} data-active={active??""}><header className="sig-header"><b>{label}</b><span>{items.length} records</span></header>
 <div className="sig-focus-list" style={{height:usable+(n-1)*3}} role="group" aria-label={label} onPointerLeave={e=>{hoverPoint.current=null;if(e.pointerType==="mouse"&&!e.currentTarget.contains(document.activeElement))onActiveChange(null)}}>
 {items.map((item,i)=><button type="button" className="sig-focus-row" key={item.id} data-record={item.id} aria-expanded={active===item.id} style={{height:Math.max(14,heights[i]??base)}} onPointerMove={e=>{if(e.pointerType!=="mouse")return;const pt={x:e.clientX,y:e.clientY};if(hoverPoint.current&&distance(hoverPoint.current,pt)<.5)return;hoverPoint.current=pt;onActiveChange(item.id)}} onFocus={()=>onActiveChange(item.id)} onClick={()=>onActiveChange(item.id)} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();onActiveChange(null)}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const next=e.currentTarget.parentElement?.children[clamp(i+(e.key==="ArrowDown"?1:-1),0,items.length-1)] as HTMLElement|undefined;next?.focus()}}}>
  <span className="sig-focus-line"><span>{item.label}</span><span>{item.value}</span></span><span className="sig-focus-detail" style={{opacity:clamp(((heights[i]??base)-base)/Math.max(1,expanded-base))}} aria-hidden={active!==item.id}>{item.detail}</span>
 </button>)}</div>
 </section>
}

export type ConnectorNode={id:string;label:string;x:number;y:number;width:number;height:number;detail?:string;output?:string;input?:string};
export type ConnectorLink={id:string;source:string;target:string};
type Obstacle={x:number;y:number;width:number;height:number};
/** Rectilinear visibility grid; shortest valid route with a small corner penalty.
 * Boundaries of padded obstacles are legal; their interiors are not.
 */
export function routeConnector(start:StudyPoint,end:StudyPoint,obstacles:readonly Obstacle[],padding=10):StudyPoint[]|null{
 const pad=Math.max(0,padding),rects=obstacles.map(r=>({l:r.x-pad,r:r.x+r.width+pad,t:r.y-pad,b:r.y+r.height+pad}));
 const inside=(p:StudyPoint)=>rects.some(r=>p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b);
 if(inside(start)||inside(end))return null;
 const xs=[...new Set([start.x,end.x,...rects.flatMap(r=>[r.l,r.r])])].sort((a,b)=>a-b),ys=[...new Set([start.y,end.y,...rects.flatMap(r=>[r.t,r.b])])].sort((a,b)=>a-b);
 // Bounded grid avoids quadratic explosion on unusually large editor canvases.
 if(xs.length*ys.length>16000)return null;
 const points=xs.flatMap(x=>ys.map(y=>({x,y}))),N=points.length,valid=points.map(p=>!inside(p));
 const find=(p:StudyPoint)=>xs.indexOf(p.x)*ys.length+ys.indexOf(p.y),s=find(start),t=find(end);
 const clear=(a:StudyPoint,b:StudyPoint)=>!rects.some(r=>a.x===b.x?a.x>r.l&&a.x<r.r&&Math.max(a.y,b.y)>r.t&&Math.min(a.y,b.y)<r.b:a.y>r.t&&a.y<r.b&&Math.max(a.x,b.x)>r.l&&Math.min(a.x,b.x)<r.r);
 // Direction is part of the state, so the turn penalty is exact.
 const dist=new Float64Array(N*3).fill(Infinity),prev=new Int32Array(N*3).fill(-1),done=new Uint8Array(N*3),queue:number[]=[s*3];dist[s*3]=0;let finish=-1;
 while(queue.length){queue.sort((a,b)=>dist[b]-dist[a]);const state=queue.pop()!;if(done[state])continue;done[state]=1;const i=Math.floor(state/3),dir=state%3;if(i===t){finish=state;break}const ix=Math.floor(i/ys.length),iy=i%ys.length;
  for(const [dx,dy,d] of [[-1,0,1],[1,0,1],[0,-1,2],[0,1,2]]){const nx=ix+dx,ny=iy+dy;if(nx<0||nx>=xs.length||ny<0||ny>=ys.length)continue;const j=nx*ys.length+ny;if(!valid[j]||!clear(points[i],points[j]))continue;const k=j*3+d,cost=dist[state]+distance(points[i],points[j])+(dir&&dir!==d?8:0);if(cost<dist[k]){dist[k]=cost;prev[k]=state;queue.push(k)}}
 }
 if(finish<0)return null;const route:StudyPoint[]=[];for(let k=finish;k>=0;k=prev[k])route.push(points[Math.floor(k/3)]);route.reverse();return route.filter((p,i)=>i===0||i===route.length-1||!(route[i-1].x===p.x&&route[i+1].x===p.x||route[i-1].y===p.y&&route[i+1].y===p.y));
}
function roundedRoute(points:readonly StudyPoint[],r=7){if(points.length<2)return pathOf(points);let d="M"+points[0].x+" "+points[0].y;for(let i=1;i<points.length-1;i++){const a=points[i-1],p=points[i],b=points[i+1],k=Math.min(r,distance(a,p)/2,distance(p,b)/2),u=k/Math.max(1e-6,distance(a,p)),v=k/Math.max(1e-6,distance(p,b));d+=" L"+mix(p.x,a.x,u)+" "+mix(p.y,a.y,u)+" Q"+p.x+" "+p.y+" "+mix(p.x,b.x,v)+" "+mix(p.y,b.y,v)}return d+" L"+points.at(-1)!.x+" "+points.at(-1)!.y}
export type IntelligentConnectorsProps=Styled&{nodes:readonly ConnectorNode[];links:readonly ConnectorLink[];onNodeMove:(id:string,p:StudyPoint)=>void;onConnect?:(source:string,target:string)=>void;width?:number;height?:number;clearance?:number;label?:string};
export function IntelligentConnectors({nodes,links,onNodeMove,onConnect,width=520,height=232,clearance=12,label="Connection graph",className="",style}:IntelligentConnectorsProps){
 const svg=useRef<SVGSVGElement>(null),[pending,setPending]=useState<string|null>(null),[pointer,setPointer]=useState<StudyPoint|null>(null),gesture=useRef<{id:number;node?:string;offset:StudyPoint;source?:string}|null>(null),grid=useId().replace(/[^\w-]/g,"");
 const input=(n:ConnectorNode)=>({x:n.x,y:n.y+n.height/2}),output=(n:ConnectorNode)=>({x:n.x+n.width,y:n.y+n.height/2});
 const compatible=(a:ConnectorNode,b:ConnectorNode)=>a.id!==b.id&&!!a.output&&a.output===b.input;
 const source=nodes.find(n=>n.id===pending),snap=source&&pointer?nodes.find(n=>compatible(source,n)&&distance(input(n),pointer)<19):undefined;
 function bounded(n:ConnectorNode,p:StudyPoint){return {x:clamp(p.x,clearance+2,Math.max(clearance+2,width-n.width-clearance-2)),y:clamp(p.y,clearance+2,Math.max(clearance+2,height-n.height-clearance-2))}}
 function route(a:ConnectorNode,b:ConnectorNode){const from=output(a),to=input(b),start={x:from.x+clearance,y:from.y},end={x:to.x-clearance,y:to.y};const path=routeConnector(start,end,nodes,clearance);return path?[from,...path,to]:null}
 const routes=links.map(l=>{const a=nodes.find(n=>n.id===l.source),b=nodes.find(n=>n.id===l.target);return {l,path:a&&b&&compatible(a,b)?route(a,b):null}});
 const preview=source&&pointer?(snap?route(source,snap):(()=>{const a=output(source),s={x:a.x+clearance,y:a.y},p=routeConnector(s,pointer,nodes,clearance);return p?[a,...p]:null})()):null;
 function nodeDown(e:PE<SVGGElement>,n:ConnectorNode){if(e.button!==0||!e.isPrimary)return;const p=xy(e,svg.current);if(!p)return;e.preventDefault();e.currentTarget.focus();setPending(null);gesture.current={id:e.pointerId,node:n.id,offset:{x:p.x-n.x,y:p.y-n.y}};svg.current?.setPointerCapture(e.pointerId)}
 function connectDown(e:PE<SVGCircleElement>,n:ConnectorNode){if(!onConnect||!e.isPrimary||e.button!==0)return;e.stopPropagation();e.preventDefault();e.currentTarget.focus();gesture.current={id:e.pointerId,source:n.id,offset:{x:0,y:0}};setPending(n.id);setPointer(output(n));svg.current?.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const g=gesture.current,p=xy(e,svg.current);if(!g||g.id!==e.pointerId||!p)return;if(g.source)setPointer({x:clamp(p.x,0,width),y:clamp(p.y,0,height)});else{const n=nodes.find(n=>n.id===g.node);if(n)onNodeMove(n.id,bounded(n,{x:p.x-g.offset.x,y:p.y-g.offset.y}))}}
 function end(e:PE<SVGSVGElement>,cancel=false){const g=gesture.current;if(!g||g.id!==e.pointerId)return;gesture.current=null;if(g.source&&!cancel){const a=nodes.find(n=>n.id===g.source),p=xy(e,svg.current),b=a&&p?nodes.find(n=>compatible(a,n)&&distance(input(n),p)<19):undefined;if(a&&b&&route(a,b))onConnect?.(a.id,b.id)}setPending(null);setPointer(null)}
 return <section className={"sig-root sig-connectors "+className} style={style} data-connected={routes.filter(r=>r.path).length} data-pending={pending??""}><header className="sig-header"><b>{label}</b><span>Auto-route</span></header>
 <svg ref={svg} viewBox={"0 0 "+width+" "+height} className="sig-graph" role="group" aria-label={label} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>{if(e.key==="Escape"){gesture.current=null;setPending(null);setPointer(null)}}}>
 <defs><pattern id={grid} width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r=".6" fill="light-dark(var(--color-border-strong,#c7c8ce),#45454a)"/></pattern></defs><rect width={width} height={height} fill={"url(#"+grid+")"}/>
 {routes.map(({l,path})=>path&&<path key={l.id} className="sig-wire" data-link={l.id} data-route={JSON.stringify(path)} d={roundedRoute(path,Math.min(7,clearance/2))}/>)}
 {preview&&<path className="sig-wire sig-wire-preview" d={roundedRoute(preview)}/>}
 {nodes.map(n=><g key={n.id} data-node={n.id} data-x={n.x} data-y={n.y} transform={"translate("+n.x+" "+n.y+")"}>
  <g role="button" tabIndex={0} aria-label={n.label+", move node"} className="sig-node" onPointerDown={e=>nodeDown(e,n)} onKeyDown={e=>{const delta=e.shiftKey?12:4,dx=e.key==="ArrowLeft"?-delta:e.key==="ArrowRight"?delta:0,dy=e.key==="ArrowUp"?-delta:e.key==="ArrowDown"?delta:0;if(dx||dy){e.preventDefault();onNodeMove(n.id,bounded(n,{x:n.x+dx,y:n.y+dy}))}}}><rect width={n.width} height={n.height} rx="7"/><text x="12" y={n.height*.42}>{n.label}</text><text x="12" y={n.height*.69} className="sig-svg-muted">{n.detail}</text></g>
  {n.input&&<circle className="sig-port" data-port="input" data-compatible={source?compatible(source,n):false} data-snap={snap?.id===n.id} cx="0" cy={n.height/2} r="5" tabIndex={0} role="button" aria-label={n.label+" input"} onKeyDown={e=>{if((e.key==="Enter"||e.key===" ")&&source&&compatible(source,n)&&route(source,n)){e.preventDefault();onConnect?.(source.id,n.id);setPending(null);setPointer(null)}}}/>}
  {n.output&&<circle className="sig-port" data-port="output" cx={n.width} cy={n.height/2} r="5" tabIndex={0} role="button" aria-label={n.label+" output"} onPointerDown={e=>connectDown(e,n)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setPending(n.id);setPointer(output(n))}}}/>}
 </g>)}
 </svg></section>
}

export type MomentumHandoffProps=Styled&{expanded:boolean;onExpandedChange:(expanded:boolean)=>void;title:ReactNode;subtitle?:ReactNode;artwork:ReactNode;children?:ReactNode;spring?:SpringConfig;label?:string};
/** One integrator handles drag and release. Initial release velocity is carried into expansion. */
export function MomentumHandoff({expanded,onExpandedChange,title,subtitle,artwork,children,spring:config={stiffness:180,damping:20,mass:1},label="Reading queue",className="",style}:MomentumHandoffProps){
 const root=useRef<HTMLDivElement>(null),[size,setSize]=useState(380),state=useRef<SpringState>({position:expanded?1:0,velocity:0}),[pose,setPose]=useState(state.current),frame=useRef(0),drag=useRef<{id:number;y:number;p:number;lastY:number;time:number;v:number;moved:boolean}|null>(null),still=useReducedMotion(),[held,setHeld]=useState(false);
 const nextTarget=expanded?1:0,travel=108;
 function paint(s:SpringState){state.current=s;setPose(s)}
 function stop(){cancelAnimationFrame(frame.current);frame.current=0}
 function settle(target:number,velocity=state.current.velocity){stop();state.current.velocity=velocity;if(still){paint({position:target,velocity:0});return}let last=performance.now();const tick=(now:number)=>{const s=springStep(state.current,target,Math.min(.05,(now-last)/1000),config);last=now;if(springSettled(s,target)){paint({position:target,velocity:0});frame.current=0}else{paint(s);frame.current=requestAnimationFrame(tick)}};frame.current=requestAnimationFrame(tick)}
 useEffect(()=>{if(!drag.current)settle(nextTarget);return stop},[nextTarget,still,config.stiffness,config.damping,config.mass]);
 useEffect(()=>{const el=root.current;if(!el)return;const ro=new ResizeObserver(()=>setSize(el.clientWidth));ro.observe(el);setSize(el.clientWidth);return()=>ro.disconnect()},[]);
 function down(e:PE<HTMLButtonElement>){if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus();stop();drag.current={id:e.pointerId,y:e.clientY,p:state.current.position,lastY:e.clientY,time:performance.now(),v:0,moved:false};setHeld(true);e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE<HTMLButtonElement>){const d=drag.current;if(d?.id!==e.pointerId)return;if(Math.abs(e.clientY-d.y)>3)d.moved=true;const now=performance.now(),v=(d.lastY-e.clientY)/travel/Math.max(.008,(now-d.time)/1000);d.v=.55*d.v+.45*v;d.lastY=e.clientY;d.time=now;const raw=d.p+(d.y-e.clientY)/travel;paint({position:raw<0?raw*.24:raw>1?1+(raw-1)*.24:raw,velocity:d.v})}
 function end(e:PE<HTMLButtonElement>,cancel=false){const d=drag.current;if(d?.id!==e.pointerId)return;drag.current=null;setHeld(false);const v=cancel||performance.now()-d.time>110?0:clamp(d.v,-7,7),to=cancel?nextTarget:d.moved?Number(state.current.position+v*.16>.5):1-nextTarget;onExpandedChange(!!to);settle(to,v)}
 const t=clamp(pose.position),width=mix(Math.min(118,size*.35),Math.min(300,size*.82),t),height=mix(72,196,t),top=mix(153,22,t)+(t-pose.position)*travel;
 return <section className={"sig-root sig-momentum "+className} style={style} data-progress={pose.position.toFixed(4)} data-velocity={pose.velocity.toFixed(4)} data-held={held}><header className="sig-header"><b>{label}</b><span>{Math.round(pose.velocity*travel)} px/s</span></header><div className="sig-momentum-body" ref={root}><div className="sig-momentum-target"/><div className="sig-queue-ghosts" aria-hidden="true"><i/><i/><i/></div><div className="sig-momentum-card" style={{width,height,top,left:"50%",transform:"translateX(-50%)",borderRadius:mix(7,10,t)}}>
 <button type="button" className="sig-momentum-grab" aria-label={expanded?"Collapse card":"Expand card"} aria-expanded={expanded} onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onClick={e=>{if(e.detail===0)onExpandedChange(!expanded)}}><span className="sig-momentum-art" style={{height:mix(38,131,t)}}>{artwork}</span><span className="sig-momentum-title">{title}</span>{subtitle&&<small style={{opacity:t}}>{subtitle}</small>}</button>{children&&<div inert={!expanded} style={{opacity:t}}>{children}</div>}</div></div></section>
}

export type FittedStroke={kind:"line"|"circle"|"rectangle"|"freeform";points:StudyPoint[];original:StudyPoint[];error:number};
/** Arc-length resampling avoids weighting the fit toward slow pointer movement. */
export function fitInkStroke(stroke:readonly StudyPoint[],count=96):FittedStroke{
 const clean=stroke.filter((p,i)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&(i===0||distance(p,stroke[i-1])>.01));
 if(clean.length<2)return {kind:"freeform",points:[...clean],original:[...clean],error:0};
 const cum=[0];for(let i=1;i<clean.length;i++)cum.push(cum[i-1]+distance(clean[i-1],clean[i]));
 const length=cum.at(-1)!,n=clamp(Math.floor(count),12,256);let j=1;
 const original=Array.from({length:n},(_,i)=>{const d=length*i/(n-1);while(j<cum.length-1&&cum[j]<d)j++;const t=(d-cum[j-1])/Math.max(.00001,cum[j]-cum[j-1]);return {x:mix(clean[j-1].x,clean[j].x,t),y:mix(clean[j-1].y,clean[j].y,t)}});
 const xs=original.map(p=>p.x),ys=original.map(p=>p.y),l=Math.min(...xs),r=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys),diag=Math.max(1,Math.hypot(r-l,bottom-top)),a=original[0],b=original.at(-1)!;
 const error=(pts:StudyPoint[])=>Math.sqrt(pts.reduce((s,p,i)=>s+distance(p,original[i])**2,0)/n)/diag;
 if(distance(a,b)>diag*.33){const line=original.map((_,i)=>({x:mix(a.x,b.x,i/(n-1)),y:mix(a.y,b.y,i/(n-1))})),e=error(line);return e<.09?{kind:"line",points:line,original,error:e}:{kind:"freeform",points:original,original,error:e}}
 // Algebraic least-squares circle center from uniformly sampled points.
 const mean={x:xs.reduce((a,b)=>a+b,0)/n,y:ys.reduce((a,b)=>a+b,0)/n};let xx=0,yy=0,xy=0,xz=0,yz=0;
 for(const p of original){const x=p.x-mean.x,y=p.y-mean.y,z=x*x+y*y;xx+=x*x;yy+=y*y;xy+=x*y;xz+=x*z;yz+=y*z}
 const det=xx*yy-xy*xy,c=det>1e-6?{x:mean.x+(yy*xz-xy*yz)/(2*det),y:mean.y+(xx*yz-xy*xz)/(2*det)}:mean,radius=original.reduce((s,p)=>s+distance(p,c),0)/n;
 const circle=original.map(p=>{const angle=Math.atan2(p.y-c.y,p.x-c.x);return {x:c.x+radius*Math.cos(angle),y:c.y+radius*Math.sin(angle)}});
 const rect=original.map(p=>[{x:l,y:clamp(p.y,top,bottom)},{x:r,y:clamp(p.y,top,bottom)},{x:clamp(p.x,l,r),y:top},{x:clamp(p.x,l,r),y:bottom}].sort((a,b)=>distance(a,p)-distance(b,p))[0]);
 // Keep traversal direction. Close the recognized path with its exact first point.
 circle[circle.length-1]=circle[0];rect[rect.length-1]=rect[0];const ce=error(circle),re=error(rect),kind=ce<=re?"circle":"rectangle",e=Math.min(ce,re);
 return e>.095?{kind:"freeform",points:original,original,error:e}:{kind,points:kind==="circle"?circle:rect,original,error:e}
}
export type InkToGeometryProps=Styled&{stroke:readonly StudyPoint[];onStrokeChange:(points:StudyPoint[])=>void;refined:boolean;onRefineChange:(refined:boolean)=>void;onFit?:(fit:FittedStroke)=>void;width?:number;height?:number;color?:string;spring?:SpringConfig;label?:string};
export function InkToGeometry({stroke,onStrokeChange,refined,onRefineChange,onFit,width=520,height=220,color="var(--color-text-primary,#e6e6e9)",spring:config=spring,label="Sketch recognition",className="",style}:InkToGeometryProps){
 const svg=useRef<SVGSVGElement>(null),drawing=useRef<{id:number;points:StudyPoint[]}|null>(null),id=useId().replace(/[^\w-]/g,""),fit=useMemo(()=>fitInkStroke(stroke),[stroke]),[p]=useSpringVector([refined?1:0],config,!refined),t=refined?clamp(p):0;
 const shape=refined?fit.original.map((s,i)=>({x:mix(s.x,fit.points[i].x,t),y:mix(s.y,fit.points[i].y,t)})):stroke;
 function at(e:PE<SVGSVGElement>){const p=xy(e,svg.current);return p?{x:clamp(p.x,4,width-4),y:clamp(p.y,4,height-4)}:null}
 function down(e:PE<SVGSVGElement>){if(e.button!==0||!e.isPrimary)return;const pt=at(e);if(!pt)return;e.preventDefault();e.currentTarget.focus();drawing.current={id:e.pointerId,points:[pt]};onRefineChange(false);onStrokeChange([pt]);e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const d=drawing.current,pt=at(e);if(d?.id!==e.pointerId||!pt||distance(d.points.at(-1)!,pt)<1||d.points.length>=4096)return;d.points.push(pt);onStrokeChange([...d.points])}
 function end(e:PE<SVGSVGElement>,cancel=false){const d=drawing.current;if(d?.id!==e.pointerId)return;drawing.current=null;if(cancel)return;const f=fitInkStroke(d.points);onFit?.(f);onRefineChange(d.points.length>3)}
 const kind=refined?fit.kind:"freeform",bounds=shape.length?{x:Math.min(...shape.map(p=>p.x)),y:Math.min(...shape.map(p=>p.y)),w:Math.max(...shape.map(p=>p.x))-Math.min(...shape.map(p=>p.x)),h:Math.max(...shape.map(p=>p.y))-Math.min(...shape.map(p=>p.y))}:null;
 return <section className={"sig-root sig-ink "+className} style={style} data-kind={kind} data-progress={t.toFixed(4)}><header className="sig-header"><b>{label}</b><span>{refined&&kind!=="freeform"?kind[0].toUpperCase()+kind.slice(1):"Draw a shape"}</span></header><svg ref={svg} viewBox={"0 0 "+width+" "+height} className="sig-graph sig-ink-canvas" role="group" aria-label="Drawing canvas. Draw a circle, rectangle or line. Escape clears." tabIndex={0} onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>{if(e.key==="Escape"){onStrokeChange([]);onRefineChange(false)}}}><defs><pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r=".6" fill="light-dark(var(--color-border-strong,#c7c8ce),#45454a)"/></pattern></defs><rect width={width} height={height} fill={"url(#"+id+")"}/>{refined&&bounds&&kind!=="freeform"&&<rect x={bounds.x-5} y={bounds.y-5} width={bounds.w+10} height={bounds.h+10} rx="2" stroke="var(--color-text-tertiary,#818188)" strokeDasharray="3 4" fill="none" opacity={t}/>}<path d={pathOf(shape)} stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" data-stroke="true"/>{shape.length===1&&<circle cx={shape[0].x} cy={shape[0].y} r="1.2" fill={color}/>}</svg></section>
}

export type ComparisonDatum={id:string;label:string;before:number;after:number};
export type ComparisonMode="before"|"compare"|"after";
export type TemporalComparisonProps=Styled&{data:readonly ComparisonDatum[];active:string|null;onActiveChange:(id:string|null)=>void;mode?:ComparisonMode;beforeLabel?:string;afterLabel?:string;beforeColor?:string;afterColor?:string;format?:(value:number)=>string;label?:string};
export function TemporalComparison({data,active,onActiveChange,mode="compare",beforeLabel="Before",afterLabel="After",beforeColor="var(--color-brand-primary,#3bc7e8)",afterColor="var(--color-brand-secondary,#ff4fa1)",format=n=>Number(n.toFixed(2)).toString(),label="Version comparison",className="",style}:TemporalComparisonProps){
 const points=data.filter(d=>Number.isFinite(d.before)&&Number.isFinite(d.after)),svg=useRef<SVGSVGElement>(null),id=useId(),W=480,H=208,X=34,Y=12,P=434,Q=164,lo=Math.min(0,...points.flatMap(d=>[d.before,d.after])),hi=Math.max(lo+1,...points.flatMap(d=>[d.before,d.after]));
 const x=(i:number)=>X+P*(points.length===1?.5:i/Math.max(1,points.length-1)),y=(n:number)=>Y+(hi-n)/(hi-lo)*Q;
 const prev=points.map((d,i)=>({x:x(i),y:y(d.before)})),next=points.map((d,i)=>({x:x(i),y:y(d.after)})),index=points.findIndex(d=>d.id===active),d=points[index];
 const select=(i:number)=>onActiveChange(points[clamp(i,0,Math.max(0,points.length-1))]?.id??null);
 function seek(e:PE<SVGSVGElement>){const p=xy(e,svg.current);if(p&&points.length)select(Math.round(clamp((p.x-X)/P)*Math.max(0,points.length-1)))}
 return <section className={"sig-root sig-comparison "+className} style={style} data-active={active??""} data-mode={mode}><header className="sig-header"><b>{label}</b><span>{points.length} samples</span></header><div className="q-data-readout-host sig-comparison-plot"><svg ref={svg} viewBox={"0 0 "+W+" "+H} role="group" aria-label={label+". Use arrow keys to inspect dates."} tabIndex={0} onPointerMove={seek} onPointerDown={e=>{seek(e);if(e.pointerType==="touch")e.currentTarget.setPointerCapture(e.pointerId)}} onPointerLeave={e=>{if(e.pointerType==="mouse")onActiveChange(null)}} onFocus={()=>{if(!d)select(Math.floor(points.length/2))}} onBlur={()=>onActiveChange(null)} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"||e.key==="Home"||e.key==="End"){e.preventDefault();select(e.key==="Home"?0:e.key==="End"?points.length-1:Math.max(0,index)+(e.key==="ArrowLeft"?-1:1))}else if(e.key==="Escape"){onActiveChange(null)}}}>
 {[0,.25,.5,.75,1].map(t=>{const v=lo+(hi-lo)*t;return <g key={t}><line x1={X} x2={W-12} y1={y(v)} y2={y(v)} stroke="var(--color-border-default,#ffffff13)" strokeDasharray="3 5"/><text x={X-6} y={y(v)+3} textAnchor="end" className="sig-tick">{format(v)}</text></g>})}
 {mode==="compare"&&points.length>1&&<path d={pathOf(prev)+" "+pathOf([...next].reverse()).replace(/^M/,"L")+" Z"} fill="var(--color-text-secondary,#9999a0)" opacity=".085"/>}
 {mode!=="after"&&<path d={pathOf(prev)} stroke={beforeColor} strokeWidth="1.65" strokeLinejoin="round" fill="none"/>}{mode!=="before"&&<path d={pathOf(next)} stroke={afterColor} strokeWidth="1.65" strokeLinejoin="round" fill="none"/>}
 {points.map((a,i)=><g key={a.id} data-sample={a.id} data-before={a.before} data-after={a.after}>{mode!=="after"&&<circle cx={x(i)} cy={y(a.before)} r="2.2" fill={beforeColor}/>} {mode!=="before"&&<circle cx={x(i)} cy={y(a.after)} r="2.2" fill={afterColor}/>} {(i===0||i===points.length-1||i===Math.floor(points.length/2))&&<text x={x(i)} y={H-11} textAnchor={i===0?"start":i===points.length-1?"end":"middle"} className="sig-tick">{a.label}</text>}</g>)}
 {d&&<g pointerEvents="none"><line x1={x(index)} x2={x(index)} y1={Y} y2={Y+Q} stroke="var(--color-text-tertiary,#c9c9cf)" strokeWidth="1" opacity=".7"/>{(mode==="after"?[[d.after,afterColor]]:mode==="before"?[[d.before,beforeColor]]:[[d.before,beforeColor],[d.after,afterColor]]).map(([value,color],i)=><g key={i}><circle cx={x(index)} cy={y(Number(value))} r="10" fill={String(color)} opacity=".18"/><circle cx={x(index)} cy={y(Number(value))} r="4" fill={String(color)}/></g>)}</g>}
 </svg>{d&&<DataReadout size="compact" anchorViewBox title={d.label} anchor={{x:x(index)/W,y:Math.min(y(d.before),y(d.after))/H}} rows={[...(mode!=="after"?[{id:"before",label:beforeLabel,value:format(d.before),color:beforeColor}]:[]),...(mode!=="before"?[{id:"after",label:afterLabel,value:format(d.after),color:afterColor}]:[])]}>{mode==="compare"&&<div className="q-data-readout-delta"><span>Difference</span><strong data-delta={d.after-d.before}>{d.after>=d.before?"+":""}{format(d.after-d.before)}</strong></div>}</DataReadout>}</div>
 <div className="sig-legend">{mode!=="after"&&<span><i style={{background:beforeColor}}/>{beforeLabel}</span>}{mode!=="before"&&<span><i style={{background:afterColor}}/>{afterLabel}</span>}</div></section>
}
