import React from 'react';
import { Img, staticFile } from 'remotion';
import type { CharacterKey, VisemeName } from './types';

// Native coordinates on the *trimmed* V3.1/V3.2 art. Preserve the body and every
// acting beat. The mouth and its backing move together inside the mirrored actor.
export type Anchor = [artWidth: number, height: number, x: number, y: number, width: number, rotation: number, depth?: number];
const anchors: Record<CharacterKey, Record<string, Anchor>> = {
  cung: {
    neutral: [345,443,173,66,112,0], listening: [347,448,216,66,87,-21],
    explain_one_hand: [388,446,201,68,89,-17], spread_hands: [476,470,264,68,87,-18],
    stop: [304,469,189,70,92,-18], thinking: [279,470,130,46,84,23],
    prop_sip: [275,350,128,83,62,-11], point_dramatic: [380,343,225,80,76,13],
    check_board: [250,355,115,82,79,-4], whisper_lean: [277,336,82,67,77,1],
    slump_melt: [244,339,181,74,72,-12,28], cheer_jump: [324,341,183,68,75,1,33],
  },
  cau: {
    neutral: [267,447,133,115,93,0], curious: [333,453,277,140,31,-36],
    question: [355,451,215,126,34,-37], aha: [302,470,167,135,69,0],
    doubtful: [380,468,189,127,45,-25], shy: [342,470,186,125,64,-10],
    panic_head: [278,356,107,109,73,5], magnifying: [363,326,202,108,31,-30],
    point_dramatic: [314,362,139,89,63,13], scribble: [299,330,187,105,40,20],
    cheer_jump: [308,344,130,101,68,-8], dash_run: [376,324,275,99,66,23],
  },
};

export const poseAnchor = (character: CharacterKey, sprite: string) => {
  const name = sprite.split('/').pop() || '';
  const key = name.match(/^(cung|cau)_(?:acting_dialogue_v3_1|dynamic_actions_v3_2)__(\w+)\.png$/);
  return key && key[1] === character ? anchors[character][key[2]] : undefined;
};

export const defaultPose = (ch: CharacterKey) => {
  const sheet = ch + '_acting_dialogue_v3_1';
  return 'mascots/hai-nhan-vat/sprites/' + ch + '/acting/' + sheet + '/' + sheet + '__neutral.png';
};

// Clip only the painted mouth on the original front-facing lip sheets.
// The neutral blue/cream boundary of Na is already part of his face.
const outlines: Record<VisemeName,string> = {
  a: '145px 138px,164px 126px,190px 116px,217px 111px,245px 109px,276px 111px,305px 117px,340px 135px,304px 166px,275px 180px,246px 184px,210px 180px,182px 164px',
  ei: '145px 136px,180px 124px,218px 118px,254px 117px,295px 120px,338px 133px,302px 145px,270px 151px,230px 152px,190px 148px',
  small: '151px 129px,190px 116px,235px 111px,282px 113px,332px 127px,287px 131px,224px 132px',
  ou: '190px 143px,203px 126px,218px 118px,241px 113px,262px 114px,286px 124px,301px 140px,289px 158px,269px 172px,245px 177px,219px 172px,203px 161px',
  rest: '', mbp: '',
};

export const MouthLayer: React.FC<{
  character: CharacterKey; anchor: Anchor; src: string; viseme: VisemeName; height: number;
}> = ({ character, anchor, src, viseme, height }) => {
  const [, h, x, y, width, angle, depth] = anchor;
  const scale = height / h;
  const whale = character === 'cung';
  if (whale && !depth && viseme === 'rest') return null;
  const panic = !whale && h === 356;
  const mouth = whale && !outlines[viseme] ? null : (
    <Img src={staticFile(src)} style={{
      position: 'absolute', maxWidth: 'none',
      width: whale ? 490 : 400, height: 'auto',
      left: whale ? -244 : -200, top: whale ? -116 : -186,
      clipPath: whale ? 'polygon(' + outlines[viseme] + ')' : 'ellipse(65px 36px at 200px 187px)',
    }} />
  );
  return (
    <div style={{position:'absolute', left:x*scale, top:y*scale, pointerEvents:'none',
      transformOrigin:'0 0', transform:'rotate('+angle+'deg) scale('+scale+')'}}>
      {whale && depth && <div style={{position:'absolute', left:-width/2, top:-4,
        width, height:depth, background:'#f2e3e2', borderRadius:'25% 25% 50% 50%'}}/>}
      {whale && !mouth && <div style={{position:'absolute',width:width*.8,left:-width*.4,
        top:-1,height:viseme==='mbp'?3:1.5,borderRadius:'50%',background:'#1a1518'}}/>}
      <div style={{position:'absolute', transformOrigin:'0 0',
        transform:'scale('+width/(whale ? 194 : 116)+')'}}>
        {whale ? mouth : <div style={{
          position:'absolute',left:-67,top:-37,width:134,height:76,
          clipPath: panic ? 'polygon(0 23%, 64% 0, 86% 6%, 100% 30%, 96% 90%, 70% 99%, 39% 94%, 17% 84%, 12% 61%)' : undefined,
          borderRadius:panic ? '32% 46% 34% 38%' : '48%', background:'#fcebd8',overflow:'hidden',
          maskImage:'radial-gradient(ellipse 70% 68%, black 64%, transparent 92%)',
        }}><div style={{position:'absolute',left:67,top:37}}>{mouth}</div></div>}
      </div>
    </div>
  );
};
