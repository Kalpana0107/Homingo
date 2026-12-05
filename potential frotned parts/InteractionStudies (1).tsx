"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {CSSProperties,ReactNode,PointerEvent as PE,KeyboardEvent as KE} from "react";
import {motion} from "motion/react";
import {useSpringVector} from "./PhysicsMotion";
import {springStep,springSettled,DEFAULT_SPRING,type SpringConfig,type SpringState} from "./spring-physics";
import "./interaction-studies.css";
import {DataReadout} from "./DataReadout";
type Styled={className?:string;style?:CSSProperties};
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const fastSpring:SpringConfig={stiffness:270,damping:26,mass:.85};
const transition={type:"spring" as const,stiffness:370,damping:32,mass:.75};
function useReducedMotionPreference(){
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{const mq=matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setReduced(mq.matches);sync();mq.addEventListener("change",sync);return()=>mq.removeEventListener("change",sync)},[]);
 return reduced;
}
function useSize<T extends HTMLElement>(){
 const ref=useRef<T>(null),[size,setSize]=useState({width:320,height:240});
 useEffect(()=>{const el=ref.current;if(!el)return;const measure=()=>{const r=el.getBoundingClientRect();if(r.width>0&&r.height>0)setSize({width:r.width,height:r.height})};measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[]);
 return [ref,size] as const;
}
function Icon({kind}:{kind:"minus"|"plus"|"close"|"chevron"}){
 return <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d={kind==="minus"?"M5 10h10":kind==="plus"?"M5 10h10M10 5v10":kind==="close"?"m6 6 8 8m0-8-8 8":"m6 8 4 4 4-4"}/></svg>
}

export type ElasticDrawerProps=Styled&{value:number;onSnapChange:(value:number)=>void;snapPoints?:readonly number[];spring?:SpringConfig;backdrop?:ReactNode;children:ReactNode;label?:string;handleLabel?:string;handleHeight?:number;topInset?:number};
/** Container-local bottom sheet. Snap points are normalized fractions of available height. */
export function ElasticDrawer({value,onSnapChange,snapPoints=[0,.5,1],spring=DEFAULT_SPRING,backdrop,children,label="Drawer",handleLabel="Drawer position",handleHeight=24,topInset=0,className="",style}:ElasticDrawerProps){
 const points=[...new Set(snapPoints.filter(Number.isFinite).map(n=>clamp(n)))].sort((a,b)=>a-b);
 if(!points.length)points.push(0);
 const nearest=(n:number)=>points.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a,points[0]);
 const target=nearest(Number.isFinite(value)?value:0),[root,size]=useSize<HTMLDivElement>(),reduced=useReducedMotionPreference(),id=useId();
 const state=useRef<SpringState>({position:target,velocity:0}),[position,setPosition]=useState(target),frame=useRef(0),drag=useRef<{id:number;startY:number;start:number;lastY:number;lastTime:number;velocity:number}|null>(null);
 const config=useRef(spring);config.current=spring;
 const paint=(n:number,v=0)=>{state.current={position:n,velocity:v};setPosition(n)};
 function stop(){cancelAnimationFrame(frame.current);frame.current=0}
 function settle(to:number,velocity=state.current.velocity){
  stop();state.current.velocity=velocity;
  if(reduced){paint(to);return}
  let last=performance.now();
  function run(now:number){const dt=Math.max(0,(now-last)/1000);last=now;const next=springStep(state.current,to,dt,config.current);
   if(springSettled(next,to)){paint(to);frame.current=0;return}paint(next.position,next.velocity);frame.current=requestAnimationFrame(run)}
  frame.current=requestAnimationFrame(run);
 }
 useEffect(()=>{if(!drag.current)settle(target);return stop},[target,reduced,spring.stiffness,spring.damping,spring.mass]);
 const inset=clamp(topInset,0,Math.max(0,size.height-handleHeight)),range=Math.max(1,size.height-handleHeight-inset);
 function choose(n:number){const next=nearest(n);onSnapChange(next);settle(next)}
 function down(e:PE<HTMLDivElement>){if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus({preventScroll:true});stop();drag.current={id:e.pointerId,startY:e.clientY,start:state.current.position,lastY:e.clientY,lastTime:performance.now(),velocity:0};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE<HTMLDivElement>){const d=drag.current;if(d?.id!==e.pointerId)return;const now=performance.now(),dt=Math.max(8,now-d.lastTime)/1000;d.velocity=.6*d.velocity+.4*(d.lastY-e.clientY)/range/dt;d.lastY=e.clientY;d.lastTime=now;
  const raw=d.start+(d.startY-e.clientY)/range,lo=points[0],hi=points.at(-1)!;
  const rubber=raw<lo?lo+(raw-lo)*.2:raw>hi?hi+(raw-hi)*.2:raw;paint(clamp(rubber,-.09,1.09),d.velocity)}
 function end(e:PE<HTMLDivElement>,cancel=false){const d=drag.current;if(d?.id!==e.pointerId)return;drag.current=null;const velocity=performance.now()-d.lastTime>100?0:clamp(d.velocity,-5,5),next=cancel?target:nearest(state.current.position+velocity*.18);onSnapChange(next);settle(next,cancel?0:velocity)}
 function key(e:KE<HTMLDivElement>){const index=points.indexOf(target);if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End","Escape"].includes(e.key))return;e.preventDefault();choose(e.key==="Home"||e.key==="Escape"?points[0]:e.key==="End"?points.at(-1)!:points[clamp(index+(e.key==="ArrowUp"||e.key==="ArrowRight"?1:-1),0,points.length-1)])}
 const closed=target===0&&position<.04;
 return <div ref={root} className={"is-root is-drawer "+className} style={style} data-snap={target} data-position={position.toFixed(4)}>
  <div className="is-drawer-backdrop">{backdrop}</div>
  <div className="is-drawer-sheet" style={{height:"calc("+handleHeight+"px + "+position+" * (100% - "+(handleHeight+inset)+"px))"}} role="region" aria-label={label}>
   <div className="is-drawer-handle" role="slider" aria-label={handleLabel} aria-controls={id} aria-orientation="vertical" aria-valuemin={Math.round(points[0]*100)} aria-valuemax={Math.round(points.at(-1)!*100)} aria-valuenow={Math.round(target*100)} aria-valuetext={Math.round(target*100)+" percent"} tabIndex={0} style={{height:handleHeight}} onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={key}><span/></div>
   <div id={id} className="is-drawer-content" inert={closed} aria-hidden={closed}>{children}</div>
  </div>
 </div>
}

export type ReorderItem={id:string;label:string;content:ReactNode;disabled?:boolean};
export type FluidReorderGridProps=Styled&{items:readonly ReorderItem[];onReorder:(ids:string[])=>void;columns?:number;gap?:number;label?:string};
/** Stable item identity; the active tile follows the pointer while its neighbors spring to new slots. */
export function FluidReorderGrid({items,onReorder,columns=3,gap=7,label="Reorder items",className="",style}:FluidReorderGridProps){
 const [root,size]=useSize<HTMLDivElement>(),reduced=useReducedMotionPreference(),hint=useId(),[draft,setDraft]=useState<string[]|null>(null),[active,setActive]=useState<string|null>(null),[point,setPoint]=useState<{x:number;y:number}|null>(null),[announcement,setAnnouncement]=useState("");
 const order=draft??items.map(i=>i.id),n=clamp(Math.floor(columns),1,Math.max(1,items.length)),cell=Math.max(1,(size.width-gap*(n-1))/n),pitch=cell+gap,rows=Math.ceil(items.length/n);
 const orderRef=useRef(order);orderRef.current=order;
 const drag=useRef<{id:string;pointer:number;dx:number;dy:number;startX:number;startY:number;original:string[];moved:boolean}|null>(null);
 const at=(i:number)=>({x:(i%n)*pitch,y:Math.floor(i/n)*pitch});
 function coords(e:PE){const r=root.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function down(e:PE<HTMLButtonElement>,item:ReorderItem){if(item.disabled||!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus({preventScroll:true});const p=coords(e),s=at(order.indexOf(item.id));drag.current={id:item.id,pointer:e.pointerId,dx:p.x-s.x,dy:p.y-s.y,startX:p.x,startY:p.y,original:[...order],moved:false};setActive(item.id);setPoint(s);setDraft([...order]);e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE){const d=drag.current;if(d?.pointer!==e.pointerId)return;const p=coords(e);if(!d.moved&&Math.hypot(p.x-d.startX,p.y-d.startY)<4)return;d.moved=true;
  const x=clamp(p.x-d.dx,-cell*.18,size.width-cell+cell*.18),y=clamp(p.y-d.dy,-cell*.18,Math.max(0,rows*pitch-gap-cell)+cell*.18);setPoint({x,y});
  const current=orderRef.current,from=current.indexOf(d.id),to=clamp(Math.round(y/pitch)*n+clamp(Math.round(x/pitch),0,n-1),0,current.length-1);
  if(from!==to){const next=[...current];next.splice(from,1);next.splice(to,0,d.id);orderRef.current=next;setDraft(next)}
 }
 function end(e:PE,cancel=false){const d=drag.current;if(d?.pointer!==e.pointerId)return;drag.current=null;const next=cancel?d.original:orderRef.current;setDraft(null);setActive(null);setPoint(null);if(!cancel&&d.moved){onReorder([...next]);setAnnouncement((items.find(i=>i.id===d.id)?.label??"Item")+" moved to position "+(next.indexOf(d.id)+1))}}
 function keys(e:KE<HTMLButtonElement>,item:ReorderItem){const offsets:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-n,ArrowDown:n};if(e.key==="Escape"&&drag.current){e.preventDefault();const d=drag.current;drag.current=null;setActive(null);setPoint(null);setDraft(null);orderRef.current=d.original;return}if(!(e.key in offsets)&&e.key!=="Home"&&e.key!=="End")return;e.preventDefault();const from=order.indexOf(item.id),to=e.key==="Home"?0:e.key==="End"?order.length-1:clamp(from+offsets[e.key],0,order.length-1);if(from===to)return;const next=[...order];next.splice(from,1);next.splice(to,0,item.id);onReorder(next);setAnnouncement(item.label+" moved to position "+(to+1))}
 return <div className={"is-root is-grid-wrap "+className} style={style}><span id={hint} className="is-sr">Drag a tile or focus it and use arrow keys to change its position.</span>
  <div ref={root} className="is-reorder-grid" role="group" aria-label={label} aria-describedby={hint} data-order={order.join(",")} style={{height:Math.max(0,rows*pitch-gap)}}>
   {items.map(item=>{const index=order.indexOf(item.id);if(index<0)return null;const picked=active===item.id,s=picked&&point?point:at(index);return <motion.div key={item.id} className="is-reorder-slot" initial={false} animate={{x:s.x,y:s.y,scale:picked&&!reduced?1.085:1,rotate:picked&&!reduced?-3:0}} transition={picked||reduced?{duration:0}:transition} style={{width:cell,height:cell,zIndex:picked?3:1}}>
    <button type="button" className="is-reorder-tile" aria-label={item.label} aria-roledescription="reorderable item" aria-pressed={picked} disabled={item.disabled} data-id={item.id} onPointerDown={e=>down(e,item)} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>keys(e,item)}>{item.content}</button>
   </motion.div>})}
  </div><span className="is-sr" role="status">{announcement}</span>
 </div>
}

export type CanvasViewport={x:number;y:number;zoom:number};
export type SpatialMinimapProps=Styled&{world:{width:number;height:number};viewport:CanvasViewport;onViewportChange:(value:CanvasViewport)=>void;children:ReactNode;overview?:ReactNode;label?:string;minZoom?:number;maxZoom?:number};
/** One world coordinate system for both canvas and overview. The minimap rectangle is the actual viewport. */
export function SpatialMinimap({world,viewport,onViewportChange,children,overview,label="Workspace",minZoom=.75,maxZoom=2.5,className="",style}:SpatialMinimapProps){
 const [main,size]=useSize<HTMLDivElement>(),map=useRef<SVGSVGElement>(null),drag=useRef<{id:number;kind:"main"|"map";x:number;y:number;vx:number;vy:number;w:number;h:number;clientW:number;clientH:number;offsetX:number;offsetY:number}|null>(null);
 const ww=Math.max(1,world.width),wh=Math.max(1,world.height),aspect=size.width/Math.max(1,size.height),base=Math.min(ww,wh*aspect)*.72,lo=Math.max(.01,minZoom,base/ww,base/(aspect*wh)),hi=Math.max(lo,maxZoom);
 function normalize(v:CanvasViewport){const zoom=clamp(Number.isFinite(v.zoom)?v.zoom:1,lo,hi),w=base/zoom,h=w/aspect;return {x:clamp(Number.isFinite(v.x)?v.x:0,0,Math.max(0,ww-w)),y:clamp(Number.isFinite(v.y)?v.y:0,0,Math.max(0,wh-h)),zoom,w,h}}
 const v=normalize(viewport);
 function change(next:CanvasViewport){const {x,y,zoom}=normalize(next);onViewportChange({x,y,zoom})}
 function zoomBy(factor:number){const z=clamp(v.zoom*factor,lo,hi),w=base/z,h=w/aspect;change({x:v.x+v.w/2-w/2,y:v.y+v.h/2-h/2,zoom:z})}
 function mapPoint(e:PE<SVGSVGElement>){const matrix=map.current?.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null}
 function down(e:PE<SVGSVGElement>,kind:"main"|"map"){if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus({preventScroll:true});const bounds=e.currentTarget.getBoundingClientRect();let offsetX=0,offsetY=0;
  if(kind==="map"){const p=mapPoint(e);if(!p)return;const inside=p.x>=v.x&&p.x<=v.x+v.w&&p.y>=v.y&&p.y<=v.y+v.h;offsetX=inside?p.x-v.x:v.w/2;offsetY=inside?p.y-v.y:v.h/2;change({x:p.x-offsetX,y:p.y-offsetY,zoom:v.zoom})}
  drag.current={id:e.pointerId,kind,x:e.clientX,y:e.clientY,vx:v.x,vy:v.y,w:v.w,h:v.h,clientW:bounds.width,clientH:bounds.height,offsetX,offsetY};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const d=drag.current;if(d?.id!==e.pointerId)return;if(d.kind==="map"){const p=mapPoint(e);if(p)change({x:p.x-d.offsetX,y:p.y-d.offsetY,zoom:v.zoom})}else change({x:d.vx-(e.clientX-d.x)*d.w/Math.max(1,d.clientW),y:d.vy-(e.clientY-d.y)*d.h/Math.max(1,d.clientH),zoom:v.zoom})}
 function end(e:PE<SVGSVGElement>){if(drag.current?.id===e.pointerId)drag.current=null}
 function keys(e:KE<SVGSVGElement>){const step=32/v.zoom,dx=e.key==="ArrowLeft"?-step:e.key==="ArrowRight"?step:0,dy=e.key==="ArrowUp"?-step:e.key==="ArrowDown"?step:0;if(dx||dy){e.preventDefault();change({x:v.x+dx,y:v.y+dy,zoom:v.zoom})}else if(e.key==="+"||e.key==="="||e.key==="-"){e.preventDefault();zoomBy(e.key==="-"?1/1.2:1.2)}else if(e.key==="Home"){e.preventDefault();change({x:0,y:0,zoom:1})}}
 const handlers={onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end,onKeyDown:keys};
 return <div className={"is-root is-map "+className} style={style} data-x={v.x.toFixed(3)} data-y={v.y.toFixed(3)} data-zoom={v.zoom.toFixed(3)}>
  <div className="is-map-top"><span className="is-window-dots" aria-hidden="true"><i/><i/><i/></span><span>{label}</span><span>{Math.round(v.zoom*100)}%</span></div>
  <div className="is-map-body"><div className="is-map-tools" aria-label="Canvas zoom"><button type="button" aria-label="Zoom in" disabled={v.zoom>=hi-.001} onClick={()=>zoomBy(1.2)}><Icon kind="plus"/></button><button type="button" aria-label="Zoom out" disabled={v.zoom<=lo+.001} onClick={()=>zoomBy(1/1.2)}><Icon kind="minus"/></button><button type="button" aria-label="Reset viewport" onClick={()=>change({x:0,y:0,zoom:1})}><svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg></button></div>
   <div ref={main} className="is-map-main"><svg viewBox={[v.x,v.y,v.w,v.h].join(" ")} role="img" aria-label={label+" canvas. Drag or use arrow keys to pan."} tabIndex={0} onPointerDown={e=>down(e,"main")} {...handlers}>{children}</svg></div>
   <div className="is-map-overview"><svg ref={map} viewBox={"0 0 "+ww+" "+wh} role="img" aria-label="Minimap. Drag or use arrow keys to navigate." tabIndex={0} onPointerDown={e=>down(e,"map")} {...handlers}><g opacity=".6" pointerEvents="none">{overview??children}</g><rect className="is-map-viewport" x={v.x} y={v.y} width={v.w} height={v.h} fill="var(--color-text-primary,#fff)" fillOpacity=".075" stroke="var(--color-text-primary,#e8e8e8)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" rx="5"/></svg></div>
  </div>
 </div>
}

export type CursorMode="pointer"|"magnetic"|"text"|"grab"|"resize";
export type AdaptiveCursorProps=Styled&{children:ReactNode;enabled?:boolean;onModeChange?:(mode:CursorMode)=>void};
const cursorModes:CursorMode[]=["pointer","magnetic","text","grab","resize"];
// Same closed polygon topology, so a pointer, text caret and resize arrow can interpolate.
const shapes:Record<"pointer"|"text"|"resize",number[]>={pointer:[5,3,19,13,12,14,9,21,8,15,7,12,6,8,5,3,5,3,5,3,5,3,5,3],text:[7,4,17,4,17,6,13,6,13,18,17,18,17,20,7,20,7,18,11,18,11,6,7,6],resize:[2,12,8,6,8,10,16,10,16,6,22,12,16,18,16,14,8,14,8,18,2,12,2,12]};
const pathFor=(points:number[])=>points.reduce((s,n,i)=>s+(i%2?","+n:(i===0?"M":" L")+n),"")+" Z";
/** Scope the custom cursor to one surface; native cursors remain on touch and reduced motion. */
export function AdaptiveCursor({children,enabled=true,onModeChange,className="",style}:AdaptiveCursorProps){
 const root=useRef<HTMLDivElement>(null),[fine,setFine]=useState(false),reduced=useReducedMotionPreference(),[active,setActive]=useState(false),[mode,setMode]=useState<CursorMode>("pointer");
 const [pose,setPose]=useState({x:0,y:0,w:24,h:24,r:8}),lastMode=useRef<CursorMode>("pointer");
 useEffect(()=>{const mq=matchMedia("(any-hover: hover) and (any-pointer: fine)");const sync=()=>setFine(mq.matches);sync();mq.addEventListener("change",sync);return()=>mq.removeEventListener("change",sync)},[]);
 const show=enabled&&fine&&!reduced&&active;
 function reset(){setActive(false);setMode("pointer");if(lastMode.current!=="pointer"){lastMode.current="pointer";onModeChange?.("pointer")}}
 useEffect(()=>{if(!enabled||!fine||reduced)reset()},[enabled,fine,reduced]);
 function move(e:PE<HTMLDivElement>){if(!enabled||!fine||reduced||e.pointerType!=="mouse"){reset();return}const b=root.current?.getBoundingClientRect();if(!b)return;
  const target=(e.target as Element).closest<HTMLElement>("[data-cursor]"),kind=target?.dataset.cursor as CursorMode|undefined,next=target&&root.current?.contains(target)&&kind&&cursorModes.includes(kind)?kind:"pointer",r=target?.getBoundingClientRect();
  let x=e.clientX-b.left,y=e.clientY-b.top,w=24,h=24,rad=8;
  if(next==="magnetic"&&r){x=r.left-b.left+r.width/2;y=r.top-b.top+r.height/2;w=r.width+8;h=r.height+8;rad=h/2}
  else if(next==="grab"&&r){x=r.left-b.left+r.width/2;y=r.top-b.top+r.height/2;w=h=Math.max(r.width,r.height)+7;rad=w/2}
  else if(next==="pointer"){x+=7;y+=8}
  setPose({x,y,w,h,r:rad});setActive(true);setMode(next);if(lastMode.current!==next){lastMode.current=next;onModeChange?.(next)}
 }
 const ring=mode==="magnetic"||mode==="grab",shape=shapes[mode==="text"||mode==="resize"?mode:"pointer"];
 return <div ref={root} className={"is-root is-cursor "+className} style={style} data-active={show} data-mode={mode} onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}>
  {children}
  {show&&<motion.div aria-hidden="true" className="is-cursor-overlay" initial={false} animate={{x:pose.x-pose.w/2,y:pose.y-pose.h/2,width:pose.w,height:pose.h,borderRadius:pose.r}} transition={transition}>
   <motion.span className="is-cursor-outline" initial={false} animate={{opacity:ring?1:0,borderRadius:pose.r}} transition={{duration:.13}}/>
   <motion.svg viewBox="0 0 24 24" width="24" height="24" className="is-cursor-glyph" initial={false} animate={{opacity:ring?0:1}} transition={{duration:.11}}><motion.path initial={false} animate={{d:pathFor(shape)}} transition={{duration:.15}} fill="currentColor" stroke="var(--color-action-on-primary,#101011)" strokeWidth=".65" strokeLinejoin="round"/></motion.svg>
  </motion.div>}
 </div>
}

export type MorphDatum={id:string;label:string;value:number};
export type ChartMorphProps=Styled&{data:readonly MorphDatum[];mode:"bar"|"line";title?:string;caption?:string;color?:string;spring?:SpringConfig;format?:(value:number)=>string;label?:string};
/** A stable datum maps to one rect throughout the morph: bar top -> point. */
export function ChartMorph({data,mode,title="Activity",caption,color="var(--color-text-primary,#d3d3d8)",spring=fastSpring,format=String,label="Chart",className="",style}:ChartMorphProps){
 const entries=data.filter(d=>Number.isFinite(d.value)),[p]=useSpringVector([mode==="line"?1:0],spring),t=clamp(p),[active,setActive]=useState<string|null>(null),uid=useId();
 const values=entries.map(d=>d.value),min=Math.min(0,...values),max=Math.max(1,...values),span=max-min||1,w=320,h=180,left=35,right=12,top=12,bottom=24,plotW=w-left-right,plotH=h-top-bottom;
 const y=(n:number)=>top+(max-n)/span*plotH,baseline=y(0),unit=plotW/Math.max(1,entries.length),barW=Math.min(27,unit*.55),pts=entries.map((d,i)=>({d,x:left+unit*(i+.5),y:y(d.value)}));
 const line=pts.map((d,i)=>(i?"L":"M")+d.x+" "+d.y).join(" ");
 const selected=pts.find(pt=>pt.d.id===active);
 return <div className={"is-root is-chart "+className} style={{...style,"--is-chart-color":color} as CSSProperties} data-progress={p.toFixed(5)} data-mode={mode}>
  <div className="is-chart-head"><b>{title}</b><span>{caption}</span></div>
  <div className="q-data-readout-host is-chart-plot"><svg viewBox={"0 0 "+w+" "+h} role="img" aria-labelledby={uid+"-title"} aria-describedby={uid+"-desc"}>
   <title id={uid+"-title"}>{label+" — "+(mode==="bar"?"bar":"line")+" chart"}</title><desc id={uid+"-desc"}>{entries.map(d=>d.label+": "+format(d.value)).join(", ")}</desc>
   {Array.from({length:4},(_,i)=>min+span*i/3).map((n,i)=><g key={i}><line x1={left} x2={w-right} y1={y(n)} y2={y(n)} stroke="currentColor" opacity=".09"/><text x={left-8} y={y(n)+3} textAnchor="end" fill="currentColor" opacity=".45" fontSize="8">{format(Math.round(n*10)/10)}</text></g>)}
   <path d={line} fill="none" stroke={color} strokeWidth="1.5" opacity={clamp((t-.18)/.82)} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none"/>
   {pts.map(({d,x,y:pointY})=>{const y0=Math.min(pointY,baseline),height=Math.max(1,Math.abs(baseline-pointY)),size=5.5,bw=mix(barW,size,t),bh=mix(height,size,t),by=mix(y0,pointY-size/2,t);return <g key={d.id} data-datum={d.id} data-value={d.value} onPointerEnter={()=>setActive(d.id)} onPointerLeave={()=>setActive(null)}>
    <rect x={x-bw/2} y={by} width={bw} height={bh} rx={mix(2,size/2,t)} fill={color} opacity={active===d.id?1:mix(.6,1,t)} className="is-chart-mark"/>
    <rect x={x-unit/2} y={top} width={unit} height={plotH} fill="transparent" tabIndex={0} role="img" aria-label={d.label+": "+format(d.value)} onFocus={()=>setActive(d.id)} onBlur={()=>setActive(null)}/>
    <text x={x} y={h-7} fontSize="9" fill="currentColor" textAnchor="middle" opacity=".5">{d.label}</text>
   </g>})}
   {selected&&<g pointerEvents="none"><line x1={selected.x} x2={selected.x} y1={top} y2={baseline} stroke={color} opacity=".35" strokeDasharray="3 4"/></g>}
  </svg>{selected&&<DataReadout anchorViewBox title={selected.d.label} anchor={{x:selected.x/w,y:selected.y/h}} rows={[{id:selected.d.id,label:title,value:format(selected.d.value),color}]}/>}</div>
 </div>
}
