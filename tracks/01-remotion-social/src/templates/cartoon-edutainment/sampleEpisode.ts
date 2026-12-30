import { CartoonEpisodeProps } from './types';

const CUNG_DA = 'mascots/hai-nhan-vat/sprites/cung/dynamic_actions/cung_dynamic_actions_v3_2/cung_dynamic_actions_v3_2';
const CAU_DA = 'mascots/hai-nhan-vat/sprites/cau/dynamic_actions/cau_dynamic_actions_v3_2/cau_dynamic_actions_v3_2';
const CUNG_ACT = 'mascots/hai-nhan-vat/sprites/cung/acting/cung_acting_dialogue_v3_1/cung_acting_dialogue_v3_1';
const CAU_ACT = 'mascots/hai-nhan-vat/sprites/cau/acting/cau_acting_dialogue_v3_1/cau_acting_dialogue_v3_1';

export const SAMPLE_CARTOON_EPISODE: CartoonEpisodeProps = {
  title: 'Na & Mít — Hoạt Hình 2D Chuẩn Full-Body (100% Mascot Toàn Thân)',
  channelBadge: 'NA & MÍT',
  fps: 30,
  width: 1920,
  height: 1080,
  bgmAudio: 'audio/bgm.wav',
  scenes: [
    {
      id: 's1-fullbody-dialogue',
      kind: 'dialogue_two_shot',
      durationSec: 4.0,
      bgPreset: 'studio',
      bgBlur: 3.5,
      framing: 'full_body',
      cameraPan: 'left_to_right',
      transitionOut: 'whip_pan',
      speaker: 'cung',
      cungSprite: `${CUNG_DA}__prop_sip.png`,
      cungBeats: [
        { atSec: 0.0, sprite: `${CUNG_DA}__prop_sip.png` },
        { atSec: 1.3, sprite: `${CUNG_DA}__point_dramatic.png`, tilt: 2, scale: 1.04 },
        { atSec: 3.0, sprite: `${CUNG_DA}__slump_melt.png`, tilt: -2, scale: 1.0 },
      ],
      cauSprite: `${CAU_DA}__magnifying.png`,
      cauBeats: [
        { atSec: 0.0, sprite: `${CAU_DA}__magnifying.png` },
        { atSec: 1.4, sprite: `${CAU_DA}__panic_head.png`, emotionFx: 'shock', scale: 1.05 },
      ],
      thoughtBubble: {
        image: 'mascots/hai-nhan-vat/sprites/props/props/duo_props_v3_0/duo_props_v3_0__tile_01.png',
        text: 'GIÁ TĂNG SỐC!',
        side: 'right',
        startSec: 0.35,
      },
      insertProp: {
        image: 'mascots/hai-nhan-vat/sprites/props/props/duo_props_v3_0/duo_props_v3_0__tile_01.png',
        label: 'SÓNG LỚN RỒI!',
        startSec: 2.1,
        durationSec: 0.9,
      },
      caption: 'Giá cà phê tăng sốc — cậu vẫn chưa hiểu vì sao à?!',
    },
    {
      id: 's2-fullbody-closeup',
      kind: 'closeup_punch',
      durationSec: 2.5,
      bgPreset: 'aura_dark',
      transitionOut: 'whip_pan',
      speaker: 'cau',
      emotionFx: 'shock',
      // Full-body zoomed cleanly from bottom edge (never a sliced half-body bust!)
      cauSprite: `${CAU_DA}__panic_head.png`,
      cauBeats: [
        { atSec: 0.0, sprite: `${CAU_DA}__panic_head.png`, emotionFx: 'shock' },
        { atSec: 1.2, sprite: `${CAU_ACT}__aha.png`, emotionFx: 'sparkle', scale: 1.05, tilt: -2 },
      ],
      headline: 'CÁI GÌ CƠ?!',
      caption: 'Khoan đã! Để em ghi chép ngay kẻo lỡ sóng!',
    },
    {
      id: 's3-dynamic-comic',
      kind: 'comic_panel_split',
      durationSec: 4.0,
      transitionOut: 'whip_pan',
      panels: [
        {
          title: 'BÌNH TĨNH',
          titleColor: '#4DF3FF',
          image: `${CUNG_DA}__prop_sip.png`,
          bgColor: '#E3F2FD',
        },
        {
          title: 'GHI CHÉP',
          titleColor: '#FFE033',
          image: `${CAU_DA}__scribble.png`,
          bgColor: '#FFF8E1',
        },
        {
          title: 'SOI SÓNG',
          titleColor: '#FF80AB',
          image: `${CAU_DA}__magnifying.png`,
          bgColor: '#FCE4EC',
        },
      ],
    },
    {
      id: 's4-chart-story',
      kind: 'explainer_prop_board',
      durationSec: 3.2,
      bgBlur: 4.5,
      framing: 'full_body',
      transitionOut: 'whip_pan',
      speaker: 'cung',
      cungSprite: `${CUNG_DA}__check_board.png`,
      cungBeats: [
        { atSec: 0.0, sprite: `${CUNG_DA}__check_board.png` },
        { atSec: 1.1, sprite: `${CUNG_DA}__point_dramatic.png`, scale: 1.04, tilt: 2 },
        { atSec: 2.2, sprite: `${CUNG_ACT}__spread_hands.png`, emotionFx: 'sparkle', scale: 1.04 },
      ],
      headline: 'SẢN LƯỢNG CÀ PHÊ 3 QUÝ',
      chartData: [
        { label: 'QUÝ 1', value: 48, color: '#4FC3F7' },
        { label: 'QUÝ 2', value: 72, color: '#FFD54F' },
        { label: 'QUÝ 3', value: 96, color: '#EF5350' },
      ],
      caption: 'Bí kíp đây: nhìn cung cầu là thấy ngay nhịp thị trường!',
    },
    {
      id: 's5-outro-jump',
      kind: 'cartoon_outro',
      durationSec: 2.3,
      cungSprite: `${CUNG_DA}__cheer_jump.png`,
      cauSprite: `${CAU_DA}__cheer_jump.png`,
      ctaText: 'SUBSCRIBE',
    },
  ],
};

export const SAMPLE_CARTOON_REEL_9X16: CartoonEpisodeProps = {
  ...SAMPLE_CARTOON_EPISODE,
  title: 'Na & Mít — Hoạt Hình 2D Full-Body 9:16 Reels/TikTok',
  width: 1080,
  height: 1920,
  scenes: SAMPLE_CARTOON_EPISODE.scenes.map((s) =>
    s.kind === 'cartoon_outro' ? { ...s, ctaText: 'FOLLOW NGAY' } : s
  ),
};
