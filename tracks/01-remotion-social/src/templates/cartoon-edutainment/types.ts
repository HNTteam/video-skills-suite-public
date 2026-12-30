export type VisemeName = 'rest' | 'mbp' | 'small' | 'a' | 'ei' | 'ou';
export type CharacterKey = 'cung' | 'cau';
export type MouthAngle = 'three_quarter' | 'front' | 'profile';
export type EmotionFx = 'none' | 'blush' | 'sweat' | 'shock' | 'aura' | 'sparkle';
export type RigExpression = 'calm' | 'smug' | 'shock' | 'starry' | 'dizzy' | 'happy' | 'tired';
export type RigPose = 'idle' | 'explain' | 'point' | 'coffee' | 'panic' | 'cheer' | 'thinking';

export interface ActorBeat {
  atSec: number;
  sprite?: string; // optional static sprite override
  rigExpression?: RigExpression;
  rigPose?: RigPose;
  emotionFx?: EmotionFx;
  tilt?: number;
  scale?: number;
}

export interface ThoughtBubbleSpec {
  image?: string; // prop/illustration path inside public/
  text?: string;
  side?: 'left' | 'right';
  startSec?: number;
}

export interface InsertPropSpec {
  image: string; // prop path inside public/
  label?: string;
  startSec: number;
  durationSec: number;
}

export interface ComicPanelItem {
  title: string;
  titleColor: string;
  image: string;
  bgColor?: string;
}

export interface ChartPoint {
  label: string;
  value: number;
  color?: string;
}

export interface CaptionWord {
  word: string;
  start: number; // seconds relative to the start of this scene
  end: number;
}

export interface CartoonScene {
  words?: CaptionWord[];
  id: string;
  kind:
    | 'dialogue_two_shot'
    | 'closeup_punch'
    | 'comic_panel_split'
    | 'explainer_prop_board'
    | 'auto_action_scene'
    | 'cartoon_outro';
  durationSec: number;
  bgImage?: string;
  bgPreset?: 'studio' | 'market' | 'warm' | 'comic_red' | 'comic_gold' | 'aura_dark';
  bgBlur?: number; // Depth-of-Field blur on background (default 3.5px like Bo va Gau)
  framing?: 'desk' | 'full_body'; // 'desk' hides bust bottom behind foreground studio desk; 'full_body' stands on floor
  cameraPan?: 'none' | 'left_to_right' | 'right_to_left' | 'zoom_in';
  transitionOut?: 'none' | 'whip_pan' | 'flash';
  speaker?: CharacterKey;
  useRig?: boolean; // true = articulated 2D puppet rig (continuous lip-sync, blink, arm/tail motion)
  caption?: string;
  captionStyle?: 'karaoke' | 'box'; // default 'karaoke' (no bulky white box!)
  cungSprite?: string;
  cauSprite?: string;
  cungBeats?: ActorBeat[]; // micro-acting beats every 0.8-1.5s
  cauBeats?: ActorBeat[];
  emotionFx?: EmotionFx;
  thoughtBubble?: ThoughtBubbleSpec;
  insertProp?: InsertPropSpec; // 1s close-up insert cut onto prop mid-scene
  cungAngle?: MouthAngle;
  cauAngle?: MouthAngle;
  visemeFrames?: VisemeName[];
  headline?: string;
  panels?: ComicPanelItem[];
  chartData?: ChartPoint[];
  actionFrames?: string[];
  actionVideo?: string;
  ctaText?: string;
}

export type CartoonEpisodeProps = {
  title: string;
  channelBadge?: string;
  fps?: number;
  width?: number;
  height?: number;
  voiceAudio?: string;
  bgmAudio?: string;
  autoSfx?: boolean;
  scenes: CartoonScene[];
};
