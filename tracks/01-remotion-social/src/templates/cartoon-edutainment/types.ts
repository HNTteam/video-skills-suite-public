export type VisemeName = 'rest' | 'mbp' | 'small' | 'a' | 'ei' | 'ou';
export type CharacterKey = 'cung' | 'cau';
export type MouthAngle = 'three_quarter' | 'front' | 'profile';
export type EmotionFx = 'none' | 'blush' | 'sweat' | 'shock' | 'aura' | 'sparkle';
export type RigExpression = 'calm' | 'smug' | 'shock' | 'starry' | 'dizzy' | 'happy' | 'tired';
export type RigPose = 'idle' | 'explain' | 'point' | 'coffee' | 'panic' | 'cheer' | 'thinking';

export type Gesture = 'ask' | 'offer' | 'point' | 'bend' | 'reach' | 'receive' | 'react' | 'still';
export interface ActorBeat {
  gesture?: Gesture;
  gestureSec?: number;
  propSprite?: string; // Transparent prop, attached to palm.
  via?: string[]; // Ordered full-body drawings leading to this beat.
  leadSec?: number;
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

export interface CalloutSpec {
  text: string; // 1-3 words (number, date, or keyword)
  atSec: number; // local seconds in scene when callout pops
  color?: string;
}

export interface VfxOverlaySpec {
  src: string; // relative path inside public/, e.g. 'vfx/overlays/comic-light-leak.mp4'
  blend?: 'screen' | 'multiply' | 'overlay' | 'normal';
  opacity?: number;
  startSec?: number;
  durationSec?: number;
  loop?: boolean;
  clipSec?: number; // real clip length, filled by the pipeline so loops never jump or go blank
}

export interface SfxCueSpec {
  atSec: number;
  file: string; // relative path inside public/, e.g. 'sfx/whoosh.wav'
  volume?: number;
}

export type SfxEvent = 'closeup_punch' | 'comic_panel_split' | 'outro_cta' | 'emotion_shock' | 'emotion_sparkle'
  | 'thought_bubble' | 'callout_pop' | 'callout_number' | 'insert_prop' | 'scene_cut_whip';
export type SfxMap = Partial<Record<SfxEvent, { file: string; volume: number; offsetFrames?: number }>>;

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
  actorEnter?: 'spring' | 'none'; // 'none' keeps actors standing across a cut in the same place
  framing?: 'desk' | 'full_body'; // 'desk' hides bust bottom behind foreground studio desk; 'full_body' stands on floor
  cameraPan?: 'none' | 'left_to_right' | 'right_to_left' | 'zoom_in';
  impactShakeAtSec?: number; // damped 0.22s impact camera shake (from vector-cartoon-video recipe)
  punchlineDipSec?: number; // dips BGM right before punchline so comedy lands cleanly
  callout?: CalloutSpec; // pops bold 1-3 word number/fact callout on the spoken beat (from cel-story-viet)
  vfxOverlays?: VfxOverlaySpec[]; // real MP4/WebM VFX overlays (screen/multiply/alpha)
  sfxCues?: SfxCueSpec[]; // custom per-scene SFX cues layered on top of autoSfx
  bgmVibe?: string; // free-form script vibe description (Vietnamese/English) for dynamic BGM selection
  bgmAudio?: string; // optional per-scene mood BGM override with 0.5s crossfade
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
  poseNeeds?: Record<string,{actor:CharacterKey;angle:MouthAngle|'back';description:string}>;
  title: string;
  channelBadge?: string;
  fps?: number;
  width?: number;
  height?: number;
  voiceAudio?: string;
  bgmAudio?: string;
  bgmVolume?: number; // default 0.14 (kept >= 8 dB below voice)
  autoSfx?: boolean;
  sfxMap?: SfxMap; // filled by the pipeline from cartoon-fx-map.json, existing files only
  filmGrain?: boolean; // subtle cel-paper grain overlay across the whole episode
  scenes: CartoonScene[];
};
