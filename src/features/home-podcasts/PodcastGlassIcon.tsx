'use client';
import {useId} from 'react';

/** Decorative vector artwork; gradients inherit the active accent theme. */
export function PodcastGlassIcon(){
 const prefix=useId().replace(/:/g,'');
 const id=(name:string)=>`${prefix}-${name}`;
 return <svg className="podcast-hero__glass" viewBox="0 0 240 240" fill="none" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={id('panel')} x1="35" y1="26" x2="198" y2="218" gradientUnits="userSpaceOnUse"><stop stopColor="white" stopOpacity=".21"/><stop offset=".48" stopColor="currentColor" stopOpacity=".13"/><stop offset="1" stopColor="currentColor" stopOpacity=".03"/></linearGradient>
   <linearGradient id={id('edge')} x1="50" y1="30" x2="192" y2="220" gradientUnits="userSpaceOnUse"><stop stopColor="white" stopOpacity=".66"/><stop offset=".45" stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity=".5"/></linearGradient>
   <linearGradient id={id('mic')} x1="94" y1="53" x2="151" y2="159" gradientUnits="userSpaceOnUse"><stop stopColor="#e4ffff"/><stop offset=".36" stopColor="currentColor"/><stop offset="1" stopColor="color-mix(in srgb, currentColor 70%, black)"/></linearGradient>
   <radialGradient id={id('glow')}><stop stopColor="currentColor" stopOpacity=".35"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
   <filter id={id('shadow')} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="12"/></filter>
  </defs>
  <circle cx="120" cy="120" r="112" fill={`url(#${id('glow')})`} filter={`url(#${id('shadow')})`}/>
  <g transform="rotate(-8 120 120)">
   <rect x="31" y="30" width="178" height="180" rx="48" fill={`url(#${id('panel')})`} stroke={`url(#${id('edge')})`} strokeWidth="1.4"/>
   <path d="M54 79c2-20 16-35 37-38" stroke="white" strokeOpacity=".48" strokeWidth="2" strokeLinecap="round"/>
   <path d="M166 200c17-4 27-14 32-30" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round"/>
   <rect x="91" y="56" width="58" height="89" rx="29" fill={`url(#${id('mic')})`} fillOpacity=".85" stroke="white" strokeOpacity=".6" strokeWidth="1.3"/>
   <path d="M103 79h34M103 88h34M103 97h34M103 106h34M105 115h30" stroke="#eaffff" strokeOpacity=".48" strokeWidth="2" strokeLinecap="round"/>
   <path d="M79 110v5c0 24 18 42 41 42s41-18 41-42v-5M120 158v20m-21 0h42" stroke={`url(#${id('mic')})`} strokeWidth="7" strokeLinecap="round"/>
   <path d="M66 93c-7 10-7 29 0 39M174 93c7 10 7 29 0 39" stroke="currentColor" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round"/>
  </g>
  <circle cx="187" cy="58" r="4" fill="currentColor" fillOpacity=".8"/><circle cx="51" cy="163" r="2.5" fill="white" fillOpacity=".7"/>
 </svg>;
}
