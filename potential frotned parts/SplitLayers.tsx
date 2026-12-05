"use client";
import {useRef} from "react";
import type {PointerEvent,ReactNode,CSSProperties} from "react";
import "./split-layers.css";
export function SplitLayers({upper,lower,viewBox="0 0 52 32",travel=2.6,label="Layered mark",className="",style}:{upper:ReactNode;lower:ReactNode;viewBox?:string;travel?:number;label?:string;className?:string;style?:CSSProperties}){
 const a=useRef<SVGGElement>(null),b=useRef<SVGGElement>(null);
 const shift=(n:number)=>{a.current?.style.setProperty("--q-shift",n+"px");b.current?.style.setProperty("--q-shift",-n+"px")};
 const move=(e:PointerEvent<SVGSVGElement>)=>{if(e.pointerType==="touch"||!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches)return;const r=e.currentTarget.getBoundingClientRect();shift(Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1))*travel)};
 return <svg className={"q-split "+className} role="img" aria-label={label} viewBox={viewBox} style={style} onPointerMove={move} onPointerLeave={()=>shift(0)} onPointerCancel={()=>shift(0)}><rect width="100%" height="100%" fill="transparent"/><g ref={a} className="q-split-layer">{upper}</g><g ref={b} className="q-split-layer">{lower}</g></svg>
}
