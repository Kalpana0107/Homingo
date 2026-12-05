"use client";
import {useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from "react";
import type {CSSProperties,ReactNode,PointerEvent as PE,KeyboardEvent as KE} from "react";
import {motion,LayoutGroup,useReducedMotion} from "motion/react";
import {useSpringVector} from "./PhysicsMotion";
import type {SpringConfig} from "./spring-physics";
import "./physical-studies.css";
type Styled={className?:string;style?:CSSProperties};
type Point={x:number;y:number};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const spring:SpringConfig={stiffness:340,damping:30,mass:.85};
const transition={type:"spring" as const,stiffness:340,damping:30,mass:.85};
function point(e:PE<SVGElement>,svg:SVGSVGElement|null){const m=svg?.getScreenCTM();if(!m)return null;return new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())}
function truncate(s:string,n:number){return s.length>n?s.slice(0,n-1)+"…":s}
function Grip({x,y}:{x:number;y:number}){return <path d={"M"+x+" "+y+"h9m-9 4h9m-9 4h9"} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity=".65"/>}
function FileGlyph({x,y}:{x:number;y:number}){return <path d={"M"+x+" "+y+"h8l5 5v13h-13z m8 0v5h5 m-10 4h6m-6 4h6"} fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round"/>}
function FolderGlyph({x,y}:{x:number;y:number}){return <path d={"M"+x+" "+y+"h8l3 3h10v13h-21z"} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/>}
function Artwork({id,children}:{id:string;children?:ReactNode}){const n=[...id].reduce((a,c)=>a+c.charCodeAt(0),0)%3;return <svg viewBox="0 0 100 64" preserveAspectRatio="xMidYMid slice" width="100%" height="100%"><rect width="100" height="64" fill="light-dark(var(--color-surface-section,#eceef2),#45454a)"/>{children??(n===0?Array.from({length:7},(_,i)=><path key={i} d={"M-5 "+(i*10+4)+"L40 "+(i*10-8)+"L105 "+(i*10+12)} fill="none" stroke="var(--color-text-tertiary,#9a9aa1)" strokeOpacity={.45+i*.045} strokeWidth="1.3"/>):n===1?[26,20,14,8].map((r,i)=><circle key={r} cx="50" cy="32" r={r} fill={["var(--color-border-strong,#5b5b61)","var(--color-border-control,#707077)","var(--color-text-tertiary,#898990)","var(--color-text-secondary,#b0b0b6)"][i]}/>):[0,1,2,3,4].map(i=><rect key={i} x={12+i*17} y={12+(i%2)*10} width="11" height={40-(i%2)*15} rx="2" fill="var(--color-text-tertiary,#93939b)" opacity={.6+i*.08}/>))}</svg>}
export type CollectiveItem={id:string;label:string;lane:string};
export type CollectiveDragProps=Styled&{items:readonly CollectiveItem[];lanes:readonly {id:string;label:string}[];selected:readonly string[];onSelectionChange:(ids:string[])=>void;onMove:(ids:string[],lane:string)=>void;label?:string;spring?:SpringConfig};
/** One set of stable SVG cards; selected cards physically gather and disperse. */
export function CollectiveDrag({items,lanes,selected,onSelectionChange,onMove,label="Collective drag",spring:config=spring,className="",style}:CollectiveDragProps){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<{id:number;origin:Point;anchor:Point;ids:string[];lane:string;moved:boolean}|null>(null);
 const [drag,setDrag]=useState<{ids:string[];p:Point;lane:string}|null>(null);
 const n=Math.max(1,lanes.length),W=600,pitch=580/n,cw=pitch-20,rowH=42;
 const height=Math.max(300,60+Math.max(0,...lanes.map(l=>items.filter(i=>i.lane===l.id).length))*rowH+12);
 const selectedSet=new Set(selected),slot=(i:CollectiveItem)=>({x:20+Math.max(0,lanes.findIndex(l=>l.id===i.lane))*pitch,y:53+items.filter(j=>j.lane===i.lane).findIndex(j=>j.id===i.id)*rowH});
 const target=items.flatMap(i=>{const p=slot(i),k=drag?.ids.indexOf(i.id)??-1;return k>=0&&drag?[clamp(drag.p.x-cw/2-k*3,8,W-cw-8),clamp(drag.p.y-18+k*5,40,height-42),1]:[p.x,p.y,0]});
 const positions=useSpringVector(target,config);
 const laneAt=(p:Point)=>lanes[clamp(Math.floor((p.x-10)/pitch),0,n-1)]?.id;
 function toggle(id:string){onSelectionChange(selectedSet.has(id)?selected.filter(x=>x!==id):[...selected,id])}
 function down(e:PE<SVGGElement>,item:CollectiveItem){if(!e.isPrimary||e.button!==0)return;const p=point(e,svg.current);if(!p)return;e.preventDefault();e.currentTarget.focus();const ids=selectedSet.has(item.id)?items.filter(i=>selectedSet.has(i.id)&&i.lane===item.lane).map(i=>i.id):[item.id];gesture.current={id:e.pointerId,origin:p,anchor:p,ids,lane:item.lane,moved:false};svg.current?.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const g=gesture.current,p=point(e,svg.current);if(!g||!p||e.pointerId!==g.id)return;if(!g.moved&&Math.hypot(p.x-g.origin.x,p.y-g.origin.y)<5)return;g.moved=true;setDrag({ids:g.ids,p,lane:laneAt(p)??g.lane})}
 function end(e:PE<SVGSVGElement>,cancel=false){const g=gesture.current;if(!g||g.id!==e.pointerId)return;gesture.current=null;const p=point(e,svg.current);if(!cancel){if(g.moved&&p&&p.x>=10&&p.x<=590&&p.y>=12&&p.y<=height){const dest=laneAt(p);if(dest&&dest!==g.lane){onMove(g.ids,dest);onSelectionChange([])}}else if(!g.moved)toggle(g.ids.length===1?g.ids[0]:items.find(i=>{const s=slot(i);return g.origin.x>=s.x&&g.origin.x<=s.x+cw&&g.origin.y>=s.y&&g.origin.y<=s.y+34})?.id??g.ids[0])}setDrag(null)}
 function keys(e:KE<SVGGElement>,item:CollectiveItem){if(e.key===" "||e.key==="Enter"){e.preventDefault();toggle(item.id)}else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();const k=lanes.findIndex(l=>l.id===item.lane)+(e.key==="ArrowRight"?1:-1),dest=lanes[k];if(dest){const ids=selectedSet.has(item.id)?items.filter(i=>selectedSet.has(i.id)&&i.lane===item.lane).map(i=>i.id):[item.id];onMove(ids,dest.id);onSelectionChange([])}}else if(e.key==="Escape"){gesture.current=null;setDrag(null);onSelectionChange([])}}
 const order=items.map((item,i)=>({item,i})).sort((a,b)=>Number(!!drag?.ids.includes(a.item.id))-Number(!!drag?.ids.includes(b.item.id)));
 return <div className={"ps-root ps-collective "+className} style={style} data-selected={selected.length} data-dragging={drag?.ids.length??0}><svg ref={svg} viewBox={"0 0 "+W+" "+height} aria-label={label} role="group" className="ps-canvas" onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}>
 {lanes.map((l,i)=>{const x=10+i*pitch;return <g key={l.id}><rect x={x} y="9" width={pitch-10} height={height-18} rx="10" className="ps-panel"/><text x={x+12} y="32" className="ps-title">{l.label}</text><rect x={x+pitch-45} y="17" width="23" height="20" rx="5" fill="light-dark(var(--color-surface-section,#eceef2),#3b3b3f)"/><text x={x+pitch-33.5} y="31" textAnchor="middle" className="ps-small">{items.filter(it=>it.lane===l.id).length}</text><path d={"M"+(x+10)+" 42H"+(x+pitch-20)} className="ps-rule"/>{drag?.lane===l.id&&<rect x={x+8} y="48" width={pitch-26} height={Math.min(height-65,drag.ids.length*rowH)} rx="7" className="ps-target"/>}</g>})}
 {order.map(({item,i})=>{const [x,y,lift]=positions.slice(i*3,i*3+3),on=selectedSet.has(item.id),picked=!!drag?.ids.includes(item.id),p=slot(item);return <g key={item.id} data-item={item.id} data-lane={item.lane} role="button" tabIndex={0} aria-label={item.label+", "+(lanes.find(l=>l.id===item.lane)?.label??item.lane)} aria-pressed={on} transform={"translate("+(x??p.x)+" "+(y??p.y)+")"} onPointerDown={e=>down(e,item)} onKeyDown={e=>keys(e,item)} className="ps-drag-card"><rect width={cw} height="34" rx="6" className={on||picked?"ps-card ps-active":"ps-card"} style={{filter:lift>.1?"drop-shadow(0 6px 6px #0008)":undefined}}/><Grip x={11} y={12}/><text x="29" y="21" className="ps-label">{truncate(item.label,Math.max(8,Math.floor((cw-55)/7)))}</text>{on&&<g><circle cx={cw-13} cy="17" r="6" fill="var(--color-action-primary,#e3e3e6)"/><path d={"M"+(cw-16)+" 17l2 2 4-4"} fill="none" stroke="var(--color-action-on-primary,#252527)" strokeWidth="1.1"/></g>}{picked&&drag?.ids[0]===item.id&&<g><circle cx={cw-4} cy="-3" r="10" fill="var(--color-action-primary,#e7e7ea)"/><text x={cw-4} y=".5" fill="var(--color-action-on-primary,#222)" fontSize="10" textAnchor="middle">{drag.ids.length}</text></g>}</g>})}
 </svg></div>
}

export type HandoffAsset={id:string;label:string;detail?:string;surface:"list"|"grid";artwork?:ReactNode};
export type CrossSurfaceHandoffProps=Styled&{items:readonly HandoffAsset[];onMove:(id:string,surface:"list"|"grid")=>void;listLabel?:string;gridLabel?:string;spring?:SpringConfig};
export function CrossSurfaceHandoff({items,onMove,listLabel="Assets",gridLabel="Canvas",spring:config=spring,className="",style}:CrossSurfaceHandoffProps){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<{id:number;asset:HandoffAsset;start:Point;offset:Point;moved:boolean}|null>(null),[drag,setDrag]=useState<{id:string;p:Point}|null>(null);
 const W=600,lc=items.filter(a=>a.surface==="list"),gc=items.filter(a=>a.surface==="grid"),H=Math.max(296,58+lc.length*47,58+Math.ceil(gc.length/2)*99);
 function layout(a:HandoffAsset){const i=(a.surface==="list"?lc:gc).findIndex(x=>x.id===a.id);return a.surface==="list"?[23,53+i*47,220,40,0]:[283+i%2*151,53+Math.floor(i/2)*99,140,90,1]}
 const target=items.flatMap(a=>{const s=layout(a);if(drag?.id!==a.id)return s;const f=clamp((drag.p.x-180)/220),w=mix(220,140,f),h=mix(40,90,f);return [clamp(drag.p.x-w/2,8,W-w-8),clamp(drag.p.y-h/2,45,H-h-8),w,h,f]});
 const geom=useSpringVector(target,config);
 function down(e:PE<SVGGElement>,asset:HandoffAsset){if(!e.isPrimary||e.button!==0)return;const p=point(e,svg.current);if(!p)return;e.preventDefault();e.currentTarget.focus();gesture.current={id:e.pointerId,asset,start:p,offset:{x:0,y:0},moved:false};svg.current?.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const g=gesture.current,p=point(e,svg.current);if(!g||g.id!==e.pointerId||!p)return;if(!g.moved&&Math.hypot(p.x-g.start.x,p.y-g.start.y)<5)return;g.moved=true;setDrag({id:g.asset.id,p})}
 function end(e:PE<SVGSVGElement>,cancel=false){const g=gesture.current;if(!g||g.id!==e.pointerId)return;gesture.current=null;const p=point(e,svg.current);if(!cancel&&g.moved&&p&&p.x>=10&&p.x<=590&&p.y>=10&&p.y<=H){const dest=p.x<263?"list":"grid";if(dest!==g.asset.surface)onMove(g.asset.id,dest)}setDrag(null)}
 return <div className={"ps-root ps-handoff "+className} style={style} data-dragging={drag?.id??""}><svg ref={svg} viewBox={"0 0 600 "+H} role="group" aria-label="Cross-surface asset transfer" className="ps-canvas" onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}>
 {[[10,245,listLabel,lc.length],[268,322,gridLabel,gc.length]].map(([x,w,title,count])=><g key={String(title)}><rect x={Number(x)} y="9" width={Number(w)} height={H-18} rx="10" className="ps-panel"/><text x={Number(x)+13} y="31" className="ps-title">{title}</text><text x={Number(x)+Number(w)-13} y="31" className="ps-small" textAnchor="end">{count}</text><path d={"M"+(Number(x)+10)+" 42h"+(Number(w)-20)} className="ps-rule"/></g>)}
 {gc.length<4&&<rect x={283+gc.length%2*151} y={53+Math.floor(gc.length/2)*99} width="140" height="90" rx="8" className="ps-target" opacity={drag?1:.55}/>}
 {items.map((a,i)=>({a,i})).sort((u,v)=>Number(drag?.id===u.a.id)-Number(drag?.id===v.a.id)).map(({a,i})=>{const [x,y,w,h,raw]=geom.slice(i*5,i*5+5),f=clamp(raw),aw=mix(28,w-16,f),ah=mix(28,h-34,f),tx=mix(44,9,f),ty=mix(17,h-12,f);return <g key={a.id} data-asset={a.id} data-surface={a.surface} data-form={f.toFixed(3)} transform={"translate("+x+" "+y+")"} role="button" aria-label={a.label+", "+a.surface} tabIndex={0} className="ps-drag-card" onPointerDown={e=>down(e,a)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "||e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();onMove(a.id,e.key==="ArrowLeft"?"list":e.key==="ArrowRight"?"grid":a.surface==="list"?"grid":"list")}else if(e.key==="Escape"){gesture.current=null;setDrag(null)}}}>
 <rect width={w} height={h} rx={mix(6,9,f)} className={drag?.id===a.id?"ps-card ps-active":"ps-card"}/><svg x="8" y="6" width={Math.max(1,aw)} height={Math.max(1,ah)} overflow="hidden"><Artwork id={a.id}>{a.artwork}</Artwork></svg><text x={tx} y={ty} className="ps-label">{truncate(a.label,18)}</text>{a.detail&&<text x="44" y="30" opacity={1-f} className="ps-small">{truncate(a.detail,20)}</text>}</g>})}
 </svg></div>
}

export type SemanticRecord={id:string;label:string;subtitle?:string;details?:ReactNode};
export type SemanticCollection={id:string;label:string;records:readonly SemanticRecord[]};
export type SemanticView={collection?:string;record?:string};
export type SemanticZoomProps=Styled&{collections:readonly SemanticCollection[];view:SemanticView;onViewChange:(view:SemanticView)=>void;label?:string};
export function SemanticZoom({collections,view,onViewChange,label="Workspace",className="",style}:SemanticZoomProps){
 const collection=collections.find(c=>c.id===view.collection),record=collection?.records.find(r=>r.id===view.record),level=record?2:collection?1:0,group=useId(),reduced=useReducedMotion();
 const trans=reduced?{duration:0}:transition;
 function back(){onViewChange(record?{collection:collection!.id}:{})}
 function deeper(){if(!collection&&collections[0])onViewChange({collection:collections[0].id});else if(collection&&!record&&collection.records[0])onViewChange({collection:collection.id,record:collection.records[0].id})}
 return <div className={"ps-root ps-semantic "+className} style={style} data-level={level}><LayoutGroup id={group}><header className="ps-header"><nav aria-label="Zoom hierarchy"><button onClick={()=>onViewChange({})} type="button">{label}</button>{collection&&<><span>›</span><button type="button" onClick={()=>onViewChange({collection:collection.id})}>{collection.label}</button></>}{record&&<><span>›</span><b>{record.label}</b></>}</nav><span>{record?"1 record":collection?collection.records.length+" records":collections.length+" collections"}</span></header>
 <div className={"ps-semantic-body level-"+level}>
 {!collection&&collections.map(c=><motion.button layoutId={"collection-"+c.id} transition={trans} type="button" key={c.id} className="ps-collection" onClick={()=>onViewChange({collection:c.id})}><svg width="24" height="24" viewBox="0 0 26 26"><FolderGlyph x={2} y={4}/></svg><b>{c.label}</b><small>{c.records.length} records</small><span className="ps-mini-records">{c.records.map(r=><motion.i layoutId={"record-"+c.id+"-"+r.id} transition={trans} key={r.id}/>)}</span></motion.button>)}
 {collection&&<motion.div layoutId={"collection-"+collection.id} transition={trans} className="ps-record-group">{!record?collection.records.map(r=><motion.button layoutId={"record-"+collection.id+"-"+r.id} transition={trans} key={r.id} className="ps-record" type="button" onClick={()=>onViewChange({collection:collection.id,record:r.id})}><svg width="20" height="20" viewBox="0 0 20 20"><FileGlyph x={3} y={1}/></svg><b>{r.label}</b><small>{r.subtitle}</small></motion.button>):<motion.div layoutId={"record-"+collection.id+"-"+record.id} transition={trans} className="ps-record ps-record-detail"><header><svg width="22" height="22" viewBox="0 0 20 20"><FileGlyph x={3} y={1}/></svg><div><b>{record.label}</b><small>{record.subtitle}</small></div></header><div className="ps-record-content">{record.details??record.subtitle}</div></motion.div>}</motion.div>}
 </div></LayoutGroup><div className="ps-zoom-controls"><button type="button" aria-label="Zoom out" disabled={level===0} onClick={back}>−</button><span>{["Overview","Records","Detail"][level]}</span><button type="button" aria-label="Zoom in" disabled={level===2||!collections.length||!!collection&&!collection.records.length} onClick={deeper}>+</button></div></div>
}

export type BrushDatum={id:string;x:number;y:number;category:string};
export type BrushExtent={x0:number;x1:number;y0:number;y1:number};
export function brushedRecords(data:readonly BrushDatum[],extent:BrushExtent|null){return extent?data.filter(d=>d.x>=Math.min(extent.x0,extent.x1)&&d.x<=Math.max(extent.x0,extent.x1)&&d.y>=Math.min(extent.y0,extent.y1)&&d.y<=Math.max(extent.y0,extent.y1)):data}
export type LinkedDataBrushingProps=Styled&{data:readonly BrushDatum[];selection:BrushExtent|null;onSelectionChange:(extent:BrushExtent|null)=>void;label?:string;xLabel?:string;yLabel?:string;bins?:number;categoryColors?:Readonly<Record<string,string>>};
export function LinkedDataBrushing({data,selection,onSelectionChange,label="Distribution",xLabel="Duration (ms)",yLabel="KB",bins=10,categoryColors,className="",style}:LinkedDataBrushingProps){
 const svg=useRef<SVGSVGElement>(null),drag=useRef<{id:number;p:Point;original:BrushExtent|null;move:boolean}|null>(null),valid=data.filter(d=>Number.isFinite(d.x)&&Number.isFinite(d.y)),minX=Math.min(0,...valid.map(d=>d.x)),maxX=Math.max(1,...valid.map(d=>d.x)),minY=Math.min(0,...valid.map(d=>d.y)),maxY=Math.max(1,...valid.map(d=>d.y)),X=48,Y=48,W=332,H=154;
 const gx=(x:number)=>X+(x-minX)/(maxX-minX)*W,gy=(y:number)=>Y+H-(y-minY)/(maxY-minY)*H,raw=(p:Point)=>({x:minX+clamp((p.x-X)/W)*(maxX-minX),y:minY+clamp((Y+H-p.y)/H)*(maxY-minY)});
 const selected=brushedRecords(valid,selection),ids=new Set(selected.map(d=>d.id)),cats=[...new Set(valid.map(d=>d.category))],n=clamp(Math.floor(bins),1,30);
 const categoryColor=(category:string,fallback:string)=>categoryColors&&Object.prototype.hasOwnProperty.call(categoryColors,category)?categoryColors[category]||fallback:fallback;
 const still=!!useReducedMotion();
 const barTransition=still?{duration:0}:{type:"spring" as const,stiffness:360,damping:36,mass:.75};
 const counts=Array.from({length:n},(_,i)=>valid.filter(d=>clamp(Math.floor((d.x-minX)/(maxX-minX)*n),0,n-1)===i)),largest=Math.max(1,...counts.map(c=>c.length));
 function down(e:PE<SVGRectElement>){if(!e.isPrimary||e.button!==0)return;const p=point(e,svg.current);if(!p)return;e.preventDefault();e.currentTarget.focus();const v=raw(p),inside=!!selection&&brushedRecords([{id:"",category:"",...v}],selection).length>0;drag.current={id:e.pointerId,p:v,original:selection,move:inside};e.currentTarget.setPointerCapture(e.pointerId);if(!inside)onSelectionChange({x0:v.x,x1:v.x,y0:v.y,y1:v.y})}
 function move(e:PE<SVGRectElement>){const d=drag.current,p=point(e,svg.current);if(!d||d.id!==e.pointerId||!p)return;const v=raw(p),o=d.original;if(d.move&&o){const dx=clamp(v.x-d.p.x,minX-Math.min(o.x0,o.x1),maxX-Math.max(o.x0,o.x1)),dy=clamp(v.y-d.p.y,minY-Math.min(o.y0,o.y1),maxY-Math.max(o.y0,o.y1));onSelectionChange({x0:o.x0+dx,x1:o.x1+dx,y0:o.y0+dy,y1:o.y1+dy})}else onSelectionChange({x0:Math.min(v.x,d.p.x),x1:Math.max(v.x,d.p.x),y0:Math.min(v.y,d.p.y),y1:Math.max(v.y,d.p.y)})}
 function end(e:PE,cancel=false){if(drag.current?.id!==e.pointerId)return;if(cancel)onSelectionChange(drag.current.original);drag.current=null}
 const bh=Math.max(300,115+cats.length*22);
 return <div className={"ps-root ps-brush "+className} style={style} data-count={selected.length} data-total={valid.length}><svg ref={svg} viewBox={"0 0 600 "+bh} role="group" aria-label={label} className="ps-canvas"><rect x="4" y="4" width="592" height={bh-8} rx="10" className="ps-panel"/><text x="18" y="28" className="ps-title">{label}</text><text x="582" y="28" textAnchor="end" className="ps-small">{valid.length} records</text>
 {Array.from({length:5},(_,i)=>{const x=minX+(maxX-minX)*i/4;return <g key={i}><path d={"M"+gx(x)+" "+Y+"v"+H} className="ps-rule"/><text x={gx(x)} y={Y+H+14} textAnchor="middle" className="ps-tick">{Math.round(x)}</text></g>})}
 {[0,.5,1].map(t=>{const y=minY+(maxY-minY)*t;return <g key={t}><path d={"M"+X+" "+gy(y)+"h"+W} className="ps-rule"/><text x={X-7} y={gy(y)+3} textAnchor="end" className="ps-tick">{Math.round(y)}</text></g>})}<text x={X} y="42" className="ps-tick">{yLabel}</text><text x={X+W/2} y={Y+H+29} textAnchor="middle" className="ps-small">{xLabel}</text>
 {selection&&<rect className="ps-brush-box" x={gx(Math.min(selection.x0,selection.x1))} y={gy(Math.max(selection.y0,selection.y1))} width={Math.abs(gx(selection.x1)-gx(selection.x0))} height={Math.abs(gy(selection.y1)-gy(selection.y0))}/>}
 {valid.map(d=>{const included=ids.has(d.id);return <circle key={d.id} data-datum={d.id} data-series={d.category} data-selected={included} cx={gx(d.x)} cy={gy(d.y)} r={selection&&included?3.8:3.1} fill={categoryColor(d.category,selection?included?"var(--color-text-primary,#e7e7eb)":"light-dark(var(--color-border-strong,#c7c8ce),#55555b)":"var(--color-text-tertiary,#99999f)")} opacity={categoryColors&&selection&&!included ? .23 : 1}/>})}
 <rect className="ps-brush-hit" x={X} y={Y} width={W} height={H} fill="transparent" tabIndex={0} aria-label="Brush plot. Arrow keys select a region; Escape clears." role="group" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>{if(e.key==="Escape"){onSelectionChange(null);return}if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const dx=(maxX-minX)*.08,dy=(maxY-minY)*.08,o=selection??{x0:minX+(maxX-minX)*.3,x1:minX+(maxX-minX)*.7,y0:minY+(maxY-minY)*.3,y1:minY+(maxY-minY)*.7},sx=clamp(e.key==="ArrowLeft"?-dx:e.key==="ArrowRight"?dx:0,minX-o.x0,maxX-o.x1),sy=clamp(e.key==="ArrowDown"?-dy:e.key==="ArrowUp"?dy:0,minY-o.y0,maxY-o.y1);onSelectionChange({x0:o.x0+sx,x1:o.x1+sx,y0:o.y0+sy,y1:o.y1+sy})}}/>
 <path d="M397 46v179" className="ps-rule"/><text x="414" y="57" className="ps-small">Selected</text><text x="414" y="88" className="ps-big">{selected.length}</text><text x="582" y="86" className="ps-small" textAnchor="end">/ {valid.length}</text>{cats.map((c,i)=>{const total=valid.filter(d=>d.category===c).length,count=selected.filter(d=>d.category===c).length;return <g key={c} data-category={c} data-count={count}>{categoryColors&&<circle cx="416" cy={107+i*22} r="3" fill={categoryColor(c,"var(--color-text-secondary,#bcbcc2)")} data-series-marker={c}/>}<text x={categoryColors?425:414} y={111+i*22} className="ps-small">{truncate(c,10)}</text><rect x="486" y={104+i*22} width="70" height="6" rx="3" fill="var(--color-border-strong,#39393e)"/><motion.rect x="486" y={104+i*22} initial={false} animate={{width:70*count/Math.max(1,total)}} transition={barTransition} height="6" rx="3" fill={categoryColor(c,"var(--color-text-secondary,#bcbcc2)")} data-series-bar={c}/><text x="582" y={111+i*22} textAnchor="end" className="ps-small">{count}</text></g>})}
 <path d={"M18 "+(bh-61)+"h564"} className="ps-rule"/><text x="18" y={bh-40} className="ps-small">Duration bins</text>
 {counts.map((arr,i)=>{const subset=arr.filter(d=>ids.has(d.id)),count=subset.length,x=135+i*443/n,h=arr.length/largest*37,sel=count/largest*37,w=Math.max(1,443/n-5),bottom=bh-15;let cursor=bottom;return <g key={i} data-bin={i} data-count={count}><rect x={x} y={bottom-h} width={w} height={h} rx="2" fill="light-dark(var(--color-border-strong,#c7c8ce),#505055)" opacity={categoryColors ? .42 : 1}/>{categoryColors?cats.map(c=>{const amount=subset.filter(d=>d.category===c).length,height=amount/largest*37;cursor-=height;return <motion.rect key={c} data-bin-category={c} data-count={amount} x={x} initial={false} animate={{y:cursor,height}} transition={barTransition} width={w} rx=".6" fill={categoryColor(c,"#88888e")}/> }):<motion.rect x={x} initial={false} animate={{y:bottom-sel,height:sel}} transition={barTransition} width={w} rx="2" fill={selection?"var(--color-text-primary,#dddde0)":"var(--color-text-tertiary,#88888e)"}/>}</g>})}</svg></div>
}

export type ElasticContourSurfaceProps=Styled&{strength?:number;damping?:number;tension?:number;radius?:number;lines?:number;color?:string;label?:string};
const NX=111,NY=53,STEP=.008;
/** Fixed-edge finite-difference damped wave equation, driven by local pointer pressure. */
export function ElasticContourSurface({strength=8200,damping=4.5,tension=5200,radius=.075,lines=25,color="#c3c3c8",label="Elastic contour surface",className="",style}:ElasticContourSurfaceProps){
 const canvas=useRef<HTMLCanvasElement>(null),driver=useRef<{x:number;y:number;active:boolean}>({x:.5,y:.5,active:false}),wake=useRef<()=>void>(()=>{}),[active,setActive]=useState(false);
 const reduced=!!useReducedMotion();
 useEffect(()=>{
  const el=canvas.current,ctx=el?.getContext("2d");if(!el||!ctx)return;
  const u=new Float32Array(NX*NY),v=new Float32Array(NX*NY),next=new Float32Array(NX*NY);
  let frame=0,last=0,acc=0,visible=true,w=600,h=280;
  const k=clamp(tension,0,7000),d=clamp(damping,1,30),force=clamp(strength,0,14000),r=clamp(radius,.025,.3),count=clamp(Math.round(lines),4,50);
  function draw(){ctx!.clearRect(0,0,w,h);ctx!.lineWidth=1;ctx!.lineJoin="round";const pad=12;
   for(let j=1;j<=count;j++){const iy=clamp(Math.round(j*(NY-1)/(count+1)),1,NY-2),base=pad+iy/(NY-1)*(h-2*pad);
    for(let i=0;i<NX-1;i+=3){const end=Math.min(NX-1,i+3),mag=Math.abs(u[iy*NX+i]);ctx!.strokeStyle=color;ctx!.globalAlpha=clamp(.31+mag*.018,.22,.94);ctx!.beginPath();for(let x=i;x<=end;x++){const px=pad+x/(NX-1)*(w-2*pad),py=clamp(base-u[iy*NX+x]*(h/280),pad,h-pad);if(x===i)ctx!.moveTo(px,py);else ctx!.lineTo(px,py)}ctx!.stroke()}
   }ctx!.globalAlpha=1;if(driver.current.active&&!reduced){ctx!.fillStyle=color;ctx!.beginPath();ctx!.arc(driver.current.x*w,driver.current.y*h,2.4,0,Math.PI*2);ctx!.fill()}
  }
  function integrate(){const p=driver.current;let energy=0;for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){const a=j*NX+i,lap=u[a-1]+u[a+1]+u[a-NX]+u[a+NX]-4*u[a],dx=i/(NX-1)-p.x,dy=j/(NY-1)-p.y,f=p.active?force*Math.exp(-(dx*dx/(r*r)+dy*dy/(r*r*5))):0;v[a]+=(k*lap-38*u[a]-d*v[a]+f)*STEP;next[a]=u[a]+v[a]*STEP;energy=Math.max(energy,Math.abs(next[a]),Math.abs(v[a])*.03)}u.set(next);return energy}
  function tick(now:number){frame=0;if(!visible||reduced)return;acc+=Math.min(.048,Math.max(0,(now-last)/1000));last=now;let energy=0;while(acc>=STEP){energy=integrate();acc-=STEP}draw();el!.dataset.energy=energy.toFixed(3);if(driver.current.active||energy>.035||acc<STEP&&now-last===0&&energy===0&&u.some(x=>Math.abs(x)>.035))frame=requestAnimationFrame(tick);else{u.fill(0);v.fill(0);next.fill(0);el!.dataset.energy="0";draw()}}
  function start(){if(frame||reduced||!visible)return;last=performance.now();acc=STEP;frame=requestAnimationFrame(tick)}
  function resize(){const bounds=el!.getBoundingClientRect();if(!bounds.width||!bounds.height)return;const ratio=Math.min(2,window.devicePixelRatio||1);w=bounds.width;h=bounds.height;el!.width=Math.round(w*ratio);el!.height=Math.round(h*ratio);ctx!.setTransform(ratio,0,0,ratio,0,0);draw()}
  const ro=new ResizeObserver(resize),io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible){cancelAnimationFrame(frame);frame=0;driver.current.active=false;setActive(false)}else start()});ro.observe(el);io.observe(el);wake.current=start;resize();el.dataset.energy="0";start();
  return()=>{cancelAnimationFrame(frame);ro.disconnect();io.disconnect();wake.current=()=>{}};
 },[strength,damping,tension,radius,lines,color,reduced]);
 function update(e:PE<HTMLCanvasElement>){if(reduced||e.pointerType==="touch"&&e.buttons===0)return;const r=e.currentTarget.getBoundingClientRect();driver.current={x:clamp((e.clientX-r.left)/Math.max(1,r.width)),y:clamp((e.clientY-r.top)/Math.max(1,r.height)),active:true};setActive(true);wake.current()}
 function release(){driver.current.active=false;setActive(false);wake.current()}
 return <div className={"ps-root ps-contour "+className} style={style}><canvas ref={canvas} aria-label={label+". Move pointer or use arrow keys to deform; Escape releases."} tabIndex={0} data-active={active&&!reduced} onPointerDown={e=>{if(e.pointerType==="touch")e.currentTarget.setPointerCapture(e.pointerId);update(e)}} onPointerMove={update} onPointerLeave={release} onPointerUp={e=>{if(e.pointerType!=="mouse")release()}} onPointerCancel={release} onLostPointerCapture={release} onBlur={release} onKeyDown={e=>{if(e.key==="Escape"){release();return}if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)||reduced)return;e.preventDefault();driver.current={x:clamp(driver.current.x+(e.key==="ArrowLeft"?-.07:e.key==="ArrowRight"?.07:0)),y:clamp(driver.current.y+(e.key==="ArrowUp"?-.07:e.key==="ArrowDown"?.07:0)),active:true};setActive(true);wake.current()}}/></div>
}
const BAYER=[ [0,32,8,40,2,34,10,42],[48,16,56,24,50,18,58,26],[12,44,4,36,14,46,6,38],[60,28,52,20,62,30,54,22],[3,35,11,43,1,33,9,41],[51,19,59,27,49,17,57,25],[15,47,7,39,13,45,5,37],[63,31,55,23,61,29,53,21] ];
/** A deterministic Bayer mask. Paths are horizontal pixel runs, not opacity fades. */
export function ditherMask(cols:number,rows:number,visibility:number,direction:"left"|"right"|"radial"="right"){
 const p=clamp(visibility),w=clamp(Math.round(cols),1,160),h=clamp(Math.round(rows),1,160);let path="",count=0;
 for(let y=0;y<h;y++){let start=-1;for(let x=0;x<=w;x++){const ratio=direction==="radial"?Math.hypot(x/w-.5,y/h-.5)/Math.SQRT1_2:direction==="right"?1-x/Math.max(1,w-1):x/Math.max(1,w-1),threshold=.62*ratio+.38*(BAYER[y%8][x%8]+.5)/64,shown=x<w&&(p===1||p>0&&threshold<p);
 if(shown){count++;if(start<0)start=x}else if(start>=0){path+="M"+start+" "+y+"h"+(x-start)+"v1h-"+(x-start)+"z";start=-1}}}
 return {path,coverage:count/(w*h),width:w,height:h}
}
export type DitherDissolveProps=Styled&{visible:number;children:ReactNode;cellSize?:number;direction?:"left"|"right"|"radial";spring?:SpringConfig;immediate?:boolean};
export function DitherDissolve({visible,children,cellSize=5,direction="right",spring:config=spring,immediate=false,className="",style}:DitherDissolveProps){
 const ref=useRef<HTMLDivElement>(null),[size,setSize]=useState({w:260,h:220}),[p]=useSpringVector([clamp(visible)],config,immediate),amount=clamp(p);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;const measure=()=>{const b=el.getBoundingClientRect();if(b.width&&b.height)setSize({w:b.width,h:b.height})};const ro=new ResizeObserver(measure);ro.observe(el);measure();return()=>ro.disconnect()},[]);
 const mask=useMemo(()=>ditherMask(Math.ceil(size.w/Math.max(2,cellSize)),Math.ceil(size.h/Math.max(2,cellSize)),Math.round(amount*160)/160,direction),[size.w,size.h,cellSize,amount,direction]);
 const uri=amount>=.99999?"none":amount<=.00001?"none":"url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+mask.width+' '+mask.height+'" preserveAspectRatio="none" shape-rendering="crispEdges"><path fill="white" d="'+mask.path+'"/></svg>')+"\")";
 return <div ref={ref} className={"ps-root ps-dither "+className} style={{...style,maskImage:uri,WebkitMaskImage:uri,visibility:amount<=.00001?"hidden":"visible"}} inert={visible<=0} aria-hidden={visible<=0} data-coverage={mask.coverage.toFixed(4)} data-progress={amount.toFixed(4)}>{children}</div>
}

export type KineticTextReflowProps=Styled&{text:string;width:number;onWidthChange:(width:number)=>void;minWidth?:number;maxWidth?:number;fontSize?:number|string;lineHeight?:number;label?:string;alignment?:"start"|"center"};
/** Real browser wrapping, with measured FLIP word geometry retained across width changes. */
export function KineticTextReflow({text,width,onWidthChange,minWidth=190,maxWidth=430,fontSize="clamp(22px, 6cqi, 32px)",lineHeight=1.25,label="Text width",alignment="start",className="",style}:KineticTextReflowProps){
 const host=useRef<HTMLDivElement>(null),[available,setAvailable]=useState(maxWidth+30),drag=useRef<{id:number;x:number;width:number}|null>(null),reduced=!!useReducedMotion(),id=useId();
 useLayoutEffect(()=>{const el=host.current;if(!el)return;const measure=()=>setAvailable(el.clientWidth);const ro=new ResizeObserver(measure);ro.observe(el);measure();return()=>ro.disconnect()},[]);
 const max=Math.max(80,Math.min(maxWidth,available-28)),min=Math.min(max,Math.max(80,minWidth)),w=clamp(width,min,max),words=text.trim().split(/\s+/).filter(Boolean);
 const trans=reduced?{duration:0}:transition;
 return <div ref={host} className={"ps-root ps-reflow "+className} style={{...style,justifyContent:alignment==="center"?"center":"flex-start"}} data-width={Math.round(w)}>
  <LayoutGroup id={id}><motion.div layout transition={trans} className="ps-reflow-panel" style={{width:w+28}}>
   <div className="ps-reflow-text" aria-label={text} style={{fontSize,lineHeight}}>
   {words.map((word,i)=><motion.span key={i+":"+word} layout="position" transition={trans} aria-hidden="true" className="ps-reflow-word">{word}</motion.span>)}
   </div>
   <button type="button" className="ps-resize-handle" role="slider" aria-label={label} aria-valuemin={Math.round(min)} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(w)} onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus();drag.current={id:e.pointerId,x:e.clientX,width:w};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId)onWidthChange(Math.round(clamp(d.width+(e.clientX-d.x)*(alignment==="center"?2:1),min,max)))}} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null} onKeyDown={e=>{const next=e.key==="Home"?min:e.key==="End"?max:e.key==="ArrowLeft"?w-10:e.key==="ArrowRight"?w+10:undefined;if(next!==undefined){e.preventDefault();onWidthChange(Math.round(clamp(next,min,max)))}}}><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10h14M7 6l-4 4 4 4m6-8 4 4-4 4"/></svg></button>
  </motion.div></LayoutGroup>
 </div>
}

export type SnapItem={id:string;label:string;x:number;y:number;width:number;height:number;artwork?:ReactNode};
type AxisSnap={value:number;guide:number;kind:"align"|"spacing";pair?:[string,string]};
export type SnapResult={x:number;y:number;guideX?:AxisSnap;guideY?:AxisSnap};
/** Equal-spacing and edge/center candidates calculated from actual rectangles, with hysteresis. */
export function calculateSnap(item:SnapItem,others:readonly SnapItem[],raw:Point,tolerance=12,previous?:SnapResult):SnapResult{
 function axis(horizontal:boolean):AxisSnap|undefined{
  const pos=horizontal?"x":"y",dim=horizontal?"width":"height",cross=horizontal?"y":"x",crossDim=horizontal?"height":"width",v=raw[pos],candidates:AxisSnap[]=[];
  for(const other of others)for(const a of [0,.5,1])for(const b of [0,.5,1]){const line=other[pos]+other[dim]*b;candidates.push({value:line-item[dim]*a,guide:line,kind:"align"})}
  for(const left of others)for(const right of others){if(left.id===right.id||right[pos]-left[pos]-left[dim]<item[dim])continue;if(Math.abs(left[cross]-right[cross])>tolerance||Math.abs(left[cross]-raw[cross])>tolerance*2)continue;
   const value=(left[pos]+left[dim]+right[pos]-item[dim])/2;candidates.push({value,guide:value+item[dim]/2,kind:"spacing",pair:[left.id,right.id]})}
  const prior=horizontal?previous?.guideX:previous?.guideY;
  if(prior&&Math.abs(prior.value-v)<=tolerance*1.65&&candidates.some(c=>Math.abs(c.value-prior.value)<.001&&c.kind===prior.kind))return prior;
  return candidates.filter(c=>Math.abs(c.value-v)<=tolerance).sort((a,b)=>Math.abs(a.value-v)-Math.abs(b.value-v)||(a.kind==="spacing"?-1:1))[0]
 }
 const guideX=axis(true),guideY=axis(false);return {x:guideX?.value??raw.x,y:guideY?.value??raw.y,guideX,guideY}
}
export type IntelligentSnappingProps=Styled&{items:readonly SnapItem[];onMove:(id:string,position:Point)=>void;width?:number;height?:number;tolerance?:number;enabled?:boolean;spring?:SpringConfig};
export function IntelligentSnapping({items,onMove,width=568,height=304,tolerance=14,enabled=true,spring:config=spring,className="",style}:IntelligentSnappingProps){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<{id:number;item:SnapItem;offset:Point;result:SnapResult}|null>(null),[drag,setDrag]=useState<{id:string;result:SnapResult}|null>(null),id=useId().replace(/[^\w-]/g,"");
 function limit(i:SnapItem,p:Point){return {x:clamp(p.x,8,Math.max(8,width-i.width-8)),y:clamp(p.y,8,Math.max(8,height-i.height-8))}}
 function resolve(i:SnapItem,p:Point,prior?:SnapResult){const raw=limit(i,p),result=enabled?calculateSnap(i,items.filter(a=>a.id!==i.id),raw,tolerance,prior):raw;return {...result,...limit(i,result)}}
 const targets=items.flatMap(i=>drag?.id===i.id?[drag.result.x,drag.result.y]:[i.x,i.y]),positions=useSpringVector(targets,config);
 function down(e:PE<SVGGElement>,i:SnapItem,index:number){if(!e.isPrimary||e.button!==0)return;const p=point(e,svg.current);if(!p)return;e.preventDefault();e.currentTarget.focus();const offset={x:p.x-positions[index*2],y:p.y-positions[index*2+1]},result={x:positions[index*2],y:positions[index*2+1]};gesture.current={id:e.pointerId,item:i,offset,result};setDrag({id:i.id,result});svg.current?.setPointerCapture(e.pointerId)}
 function move(e:PE<SVGSVGElement>){const g=gesture.current,p=point(e,svg.current);if(!g||g.id!==e.pointerId||!p)return;g.result=resolve(g.item,{x:p.x-g.offset.x,y:p.y-g.offset.y},g.result);setDrag({id:g.item.id,result:g.result})}
 function end(e:PE<SVGSVGElement>,cancel=false){const g=gesture.current;if(!g||g.id!==e.pointerId)return;gesture.current=null;if(!cancel)onMove(g.item.id,{x:g.result.x,y:g.result.y});setDrag(null)}
 const current=items.find(i=>i.id===drag?.id),result=drag?.result;
 const pair=result?.guideX?.pair?.map(id=>items.find(i=>i.id===id)).filter((a):a is SnapItem=>!!a);
 const spaced=current&&result&&pair?.length===2&&Math.abs(result.y-pair[0].y)<.01;
 return <div className={"ps-root ps-snapping "+className} style={style} data-snapped-x={!!result?.guideX} data-snapped-y={!!result?.guideY}><svg ref={svg} viewBox={"0 0 "+width+" "+height} role="group" aria-label="Alignment canvas" className="ps-canvas" onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}>
 <defs><pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".7" fill="var(--color-border-strong,#45454b)"/></pattern></defs><rect x=".5" y=".5" width={width-1} height={height-1} rx="10" className="ps-panel"/><rect x="5" y="5" width={width-10} height={height-10} rx="8" fill={"url(#"+id+")"}/>
 {result?.guideX&&<path d={"M"+result.guideX.guide+" 8V"+(height-8)} className="ps-guide"/>}{result?.guideY&&<path d={"M8 "+result.guideY.guide+"H"+(width-8)} className="ps-guide"/>}
 {spaced&&current&&result&&pair&&[[pair[0].x+pair[0].width,result.x],[result.x+current.width,pair[1].x]].map(([a,b],i)=>{const y=Math.max(26,result.y-10),cx=(a+b)/2;return <g key={i} data-spacing={Math.round(b-a)}><path d={"M"+a+" "+y+"H"+b+"M"+a+" "+(y-4)+"v8M"+b+" "+(y-4)+"v8"} stroke="var(--color-text-secondary,#d6d6da)" fill="none"/><rect x={cx-16} y={y-23} width="32" height="16" rx="4" fill="light-dark(var(--color-surface-popover,#f4f5f8),#4c4c50)" stroke="var(--color-border-control,#99999d)"/><text x={cx} y={y-12} textAnchor="middle" className="ps-small">{Math.round(b-a)} px</text></g>})}
 {items.map((i,index)=>({i,index})).sort((a,b)=>Number(a.i.id===drag?.id)-Number(b.i.id===drag?.id)).map(({i,index})=><g key={i.id} data-snap-item={i.id} data-x={i.x} data-y={i.y} role="button" aria-label={i.label+", drag or use arrow keys"} tabIndex={0} className="ps-drag-card" transform={"translate("+positions[index*2]+" "+positions[index*2+1]+")"} onPointerDown={e=>down(e,i,index)} onKeyDown={e=>{if(e.key==="Escape"){gesture.current=null;setDrag(null);return}if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const step=e.shiftKey?10:1,p=limit(i,{x:i.x+(e.key==="ArrowLeft"?-step:e.key==="ArrowRight"?step:0),y:i.y+(e.key==="ArrowUp"?-step:e.key==="ArrowDown"?step:0)});onMove(i.id,p)}}>
 <rect width={i.width} height={i.height} rx="8" className={drag?.id===i.id?"ps-card ps-active":"ps-card"}/><svg x="8" y="8" width={Math.max(1,i.width-16)} height={Math.max(1,i.height-35)} overflow="hidden"><Artwork id={i.id}>{i.artwork}</Artwork></svg><text x="10" y={i.height-10} className="ps-label">{truncate(i.label,20)}</text>
 </g>)}</svg></div>
}
