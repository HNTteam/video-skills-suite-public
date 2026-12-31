import React from 'react';
import {Img,staticFile} from 'remotion';

// Only these original drawings need the stray pixels around the shoes removed.
const soles:Record<string,{w:number;h:number;mask:string}> = {
  "mascots/hai-nhan-vat/sprites/cau/acting/cau_acting_dialogue_v3_1/cau_acting_dialogue_v3_1__neutral.png": {
    "w": 267,
    "h": 447,
    "mask": "M0 0H267V425L231 430.5L224 431.8L222 447H0Z"
  },
  "mascots/hai-nhan-vat/sprites/cau/walk/cau_walk_keyposes_v3_1/cau_walk_keyposes_v3_1__contact_r.png": {
    "w": 365,
    "h": 460,
    "mask": "M0 0H365V430L300 446L286 452L262 452L247 420L247 413L239 411L214 372L178 349Q148 384 101 399L98 405Q87 420 96 432Q102 448 88 452L68 452L42 427H0Z"
  },
  "mascots/hai-nhan-vat/sprites/cau/walk/cau_walk_keyposes_v3_1/cau_walk_keyposes_v3_1__down_r.png": {
    "w": 373,
    "h": 459,
    "mask": "M0 0H373V417L271 444L265 452H167L159 447L0 410Z"
  },
  "mascots/hai-nhan-vat/sprites/cau/walk/cau_walk_keyposes_v3_1/cau_walk_keyposes_v3_1__passing_l.png": {
    "w": 351,
    "h": 482,
    "mask": "M0 0H351V422L211 470L201 475H106L100 469L0 440Z"
  },
  "mascots/hai-nhan-vat/sprites/cau/walk/cau_walk_keyposes_v3_1/cau_walk_keyposes_v3_1__up_l.png": {
    "w": 375,
    "h": 482,
    "mask": "M0 0H375V464L138 467L124 476H83L62 463H0Z"
  }
};
export function BodyDrawing({src,height,maxWidth}:{src:string;height:number;maxWidth?:number}){
  const pose=soles[src];
  if(!pose)return <Img src={staticFile(src)} style={{height,width:'auto',maxWidth,objectFit:'contain',objectPosition:'center bottom'}}/>;
  const scale=Math.min(height/pose.h,maxWidth?maxWidth/pose.w:Infinity);
  return <div style={{position:'relative',width:pose.w*scale,height:pose.h*scale}}>
    <Img src={staticFile(src)} style={{position:'absolute',left:0,top:0,width:pose.w,height:pose.h,
      transformOrigin:'0 0',transform:'scale('+scale+')',clipPath:'path("'+pose.mask+'")'}}/>
  </div>;
}
