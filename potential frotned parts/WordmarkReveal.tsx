"use client";
import {useId,useRef} from "react";
import type {CSSProperties,PointerEvent,ReactNode} from "react";
import "./wordmark-reveal.css";
export type RevealRow={y:number;color:string;height?:number;spans:readonly (readonly [number,number])[]};
export type WordmarkRevealProps={text:string;rows?:readonly RevealRow[];children?:ReactNode;width?:number;height?:number;fontSize?:number;trailLength?:number;strokeWidth?:number;tipRadius?:number;blur?:number;className?:string;style?:CSSProperties};
export function WordmarkReveal({text,rows=[],children,width=520,height=112,fontSize=112,trailLength=6,strokeWidth=30,tipRadius=27,blur=7,className="",style}:WordmarkRevealProps){
 const id=useId(),points=useRef<DOMPoint[]>([]),trail=useRef<SVGPolylineElement>(null),tip=useRef<SVGCircleElement>(null);
 const move=(event:PointerEvent<SVGSVGElement>)=>{
  if(event.pointerType==="touch"||!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches)return;
  const matrix=event.currentTarget.getScreenCTM();if(!matrix)return;
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  const prev=points.current.at(-1);if(prev){const d=Math.hypot(point.x-prev.x,point.y-prev.y);if(d<7)return;if(d>65)points.current=[]}
  points.current.push(point);if(points.current.length>Math.max(1,trailLength))points.current.shift();
  trail.current?.setAttribute("points",points.current.map(p=>p.x+","+p.y).join(" "));
  tip.current?.setAttribute("cx",String(point.x));tip.current?.setAttribute("cy",String(point.y));
  event.currentTarget.setAttribute("data-revealing","");
 };
 const leave=(event:PointerEvent<SVGSVGElement>)=>{points.current=[];event.currentTarget.removeAttribute("data-revealing")};
 const box="-10 0 "+width+" "+height;
 return <svg viewBox={box} role="img" aria-label={text} className={"q-wordmark "+className} style={style} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave}>
 <defs><clipPath id={id+"-clip"}><use href={"#"+id+"-text"}/></clipPath><filter id={id+"-blur"} filterUnits="userSpaceOnUse" x="-10" y="0" width={width} height={height}><feGaussianBlur stdDeviation={blur}/></filter><mask id={id+"-trail"} maskUnits="userSpaceOnUse" x="-10" y="0" width={width} height={height}><g filter={"url(#"+id+"-blur)"}><polyline ref={trail} fill="none" stroke="white" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"/><circle ref={tip} fill="white" r={tipRadius}/></g></mask></defs>
 <text id={id+"-text"} className="q-wordmark-text" x="0" y={height*86/112} fontSize={fontSize} textLength={width-20} lengthAdjust="spacingAndGlyphs">{text}</text>
 <g className="q-wordmark-reveal" aria-hidden="true" clipPath={"url(#"+id+"-clip)"}><g mask={"url(#"+id+"-trail)"}><rect x="-10" width={width} height={height} fill="var(--color-surface-card,#212129)"/>{rows.map((row,i)=><g key={i} fill={row.color}>{row.spans.map(([x,w],j)=><rect key={j} x={x} y={row.y} width={w} height={row.height??12} rx="2"/>)}</g>)}{children}</g></g>
 </svg>
}
