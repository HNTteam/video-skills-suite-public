# Nguồn GitHub và cập nhật an toàn của bộ Edit

Bản công khai của bộ Edit nằm tại [HNTteam/video-skills-suite-public](https://github.com/HNTteam/video-skills-suite-public). Danh sách được đối chiếu ngày 30/12/2026. Máy chủ kho riêng không tự kéo đè từ kho công khai.

## Cách sử dụng

Khi cài và khi chạy `pipe:new` hoặc `pipe:run`, bộ công cụ kiểm tra nhánh `main`. Các lần tự kiểm tra cách nhau ít nhất 60 phút. Khi không có công việc, máy không chạy nền.

| Lệnh | Tác dụng |
|---|---|
| `npm run skills:sources` | Liệt kê nguồn |
| `npm run skills:check` | Chỉ xem trạng thái trên GitHub |
| `npm run skills:sync -- --dry-run` | Tải tạm và kiểm tra thay đổi, không áp dụng |
| `npm run skills:sync` | Rà lại và áp dụng tài liệu đủ điều kiện |
| `node install.mjs --no-auto-sync` | Tắt đồng bộ tự động |
| `node install.mjs --auto-sync` | Bật lại |

Dùng `--offline` cho lần chạy không kiểm tra GitHub. Đồng bộ tự động chỉ nhận thay đổi trong tệp Markdown hoặc văn bản đã có, cùng lịch sử Git và khớp bản gốc trên máy. Không tự thêm, xóa hoặc chạy mã từ skill mới. Tệp phải qua bộ lọc nội dung và trình quét mã độc. Windows dùng Microsoft Defender. Hệ khác cần ClamAV. Nếu trình quét lỗi, bị bỏ qua hoặc phát hiện nguy cơ, bộ công cụ giữ nguyên bản cũ. Việc quét không bảo đảm phát hiện mọi mã độc hoặc chỉ dẫn gây hại.

`HOLD` nghĩa là cần xem lại bản thay đổi. `PIN` giữ nguyên phiên bản đã ghim. `SAME` nghĩa là kho có thay đổi nhưng phần skill dùng trên máy vẫn như cũ. Xem `.sync-log.txt`, `.sync-state.json` và thư mục `_cap-nhat-sao-luu/`. Cơ chế này áp dụng cho nguồn skill đã đăng ký. Mã của chính bộ cài, gói npm, pip và công cụ phụ trợ có quy trình riêng.

## Các nhóm nhận từ GitHub

| Nhóm | Kho gốc | Phiên bản trên máy | Kết quả kiểm tra |
|---|---|---|---|
| mattpocock-skills | [mattpocock/skills](https://github.com/mattpocock/skills) | [688f28b1ff](https://github.com/mattpocock/skills/tree/688f28b1fffc493a91d0d92f4a41ec1a8a853194) | Không đổi tệp liên quan |
| ytb-research-skills | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) | [5eff6f2b9d](https://github.com/Mohcen56/ytb-research-skills/tree/5eff6f2b9dfe09455c89cf42677b9f7473662240) | Đã khớp |
| ytb-edit-kit | [Mohcen56/ytb-edit-kit](https://github.com/Mohcen56/ytb-edit-kit) | [f9e2cc6763](https://github.com/Mohcen56/ytb-edit-kit/tree/f9e2cc67632f16fb48a06de957427c2f9711c09d) | Đã khớp |
| claude-animation-skills | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) | [e225238a71](https://github.com/artemnovitckii/claude-animation-skills/tree/e225238a715e5533c0c8f1579eb159a2b849760a) | Đã khớp |
| rea-video | [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) | [fc2879f92e](https://github.com/JuneYaooo/rea-video/tree/fc2879f92e7392311aa312bbba2fe5c1a7c30362) | Đã rà và cập nhật, có hướng dẫn riêng để bảo vệ dữ liệu |
| hypit | [hypit-ai/hypit](https://github.com/hypit-ai/hypit) | [11ddf34c5a](https://github.com/hypit-ai/hypit/tree/11ddf34c5a5f20cc17e82e9277fc879d2c371fd3) | Đã khớp |
| reanimate | [niazmorshed2007/reanimate](https://github.com/niazmorshed2007/reanimate) | [3f7a55a298](https://github.com/niazmorshed2007/reanimate/tree/3f7a55a2986a84ca2173e86ee9127eefe31d046d) | Đã khớp |
| remotion-skills | [remotion-dev/skills](https://github.com/remotion-dev/skills) | [f5a5c35113](https://github.com/remotion-dev/skills/tree/f5a5c35113cc558a1cadb5c2c1201adbdba368e3) | Đã rà và cập nhật 13 skill |
| motion-ai-kit | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) | [293de53a12](https://github.com/motiondivision/ai-kit/tree/293de53a125d2f1626a5a315fe33d99b0b5349a6) | Đã khớp |
| gsap-skills | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | [aed9cfd327](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760) | Đã khớp |

## Danh mục 108 skill

Mục thuộc bộ chính không có nguồn cập nhật riêng trong danh sách tự động.

| Skill | Thư mục | Nguồn |
|---|---|---|
| [editor-studio](./00-orchestrator/editor-studio/SKILL.md) | 00-orchestrator | Bộ chính |
| [editor-workflow-intake-review](./00-orchestrator/editor-workflow-intake-review/SKILL.md) | 00-orchestrator | Bộ chính |
| [feedback-learning](./00-orchestrator/feedback-learning/SKILL.md) | 00-orchestrator | Bộ chính |
| [grill-me](./00-orchestrator/grill-me/SKILL.md) | 00-orchestrator | [mattpocock/skills](https://github.com/mattpocock/skills) |
| [handoff](./00-orchestrator/handoff/SKILL.md) | 00-orchestrator | [mattpocock/skills](https://github.com/mattpocock/skills) |
| [skill-hunter](./00-orchestrator/skill-hunter/SKILL.md) | 00-orchestrator | Bộ chính |
| [video-pipeline-router](./00-orchestrator/video-pipeline-router/SKILL.md) | 00-orchestrator | Bộ chính |
| [writing-beats](./00-orchestrator/writing-beats/SKILL.md) | 00-orchestrator | [mattpocock/skills](https://github.com/mattpocock/skills) |
| [svg-satori-assets](./01-assets-and-design/svg-satori-assets/SKILL.md) | 01-assets-and-design | Bộ chính |
| [gsap-core](./02-animation-gsap/gsap-core/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-frameworks](./02-animation-gsap/gsap-frameworks/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-performance](./02-animation-gsap/gsap-performance/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-plugins](./02-animation-gsap/gsap-plugins/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-react](./02-animation-gsap/gsap-react/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-scrolltrigger](./02-animation-gsap/gsap-scrolltrigger/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-timeline](./02-animation-gsap/gsap-timeline/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [gsap-utils](./02-animation-gsap/gsap-utils/SKILL.md) | 02-animation-gsap | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| [motion](./03-animation-motion/motion/SKILL.md) | 03-animation-motion | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) |
| [motion-animate](./03-animation-motion/motion-animate/SKILL.md) | 03-animation-motion | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) |
| [motion-css-spring](./03-animation-motion/motion-css-spring/SKILL.md) | 03-animation-motion | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) |
| [motion-docs](./03-animation-motion/motion-docs/SKILL.md) | 03-animation-motion | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) |
| [motion-transition-preview](./03-animation-motion/motion-transition-preview/SKILL.md) | 03-animation-motion | [motiondivision/ai-kit](https://github.com/motiondivision/ai-kit) |
| [animejs-effects](./04-animation-vector-interactive/animejs-effects/SKILL.md) | 04-animation-vector-interactive | Bộ chính |
| [cutout-rig-2d](./04-animation-vector-interactive/cutout-rig-2d/SKILL.md) | 04-animation-vector-interactive | Bộ chính |
| [rhubarb-lipsync-2d](./04-animation-vector-interactive/rhubarb-lipsync-2d/SKILL.md) | 04-animation-vector-interactive | Bộ chính |
| [rive-dotlottie-vectors](./04-animation-vector-interactive/rive-dotlottie-vectors/SKILL.md) | 04-animation-vector-interactive | Bộ chính |
| [motion-canvas-engine](./05-video-engines/motion-canvas-engine/SKILL.md) | 05-video-engines | Bộ chính |
| [remotion-best-practices](./05-video-engines/remotion-best-practices/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-captions](./05-video-engines/remotion-captions/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-create](./05-video-engines/remotion-create/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-docs](./05-video-engines/remotion-docs/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-elements](./05-video-engines/remotion-elements/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-interactivity](./05-video-engines/remotion-interactivity/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-license](./05-video-engines/remotion-license/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-maps](./05-video-engines/remotion-maps/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-markup](./05-video-engines/remotion-markup/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-motion-recipes](./05-video-engines/remotion-motion-recipes/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-multimedia](./05-video-engines/remotion-multimedia/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-render](./05-video-engines/remotion-render/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-studio](./05-video-engines/remotion-studio/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [remotion-upgrade](./05-video-engines/remotion-upgrade/SKILL.md) | 05-video-engines | [remotion-dev/skills](https://github.com/remotion-dev/skills) |
| [r3f-physics-postprocessing](./06-3d-graphics/r3f-physics-postprocessing/SKILL.md) | 06-3d-graphics | Bộ chính |
| [three-r3f-scene](./06-3d-graphics/three-r3f-scene/SKILL.md) | 06-3d-graphics | Bộ chính |
| [auto-sound-design](./07-audio-media-render/auto-sound-design/SKILL.md) | 07-audio-media-render | Bộ chính |
| [ffmpeg-render-export](./07-audio-media-render/ffmpeg-render-export/SKILL.md) | 07-audio-media-render | Bộ chính |
| [howler-audio](./07-audio-media-render/howler-audio/SKILL.md) | 07-audio-media-render | Bộ chính |
| [mediabunny-js-media](./07-audio-media-render/mediabunny-js-media/SKILL.md) | 07-audio-media-render | Bộ chính |
| [vieneu-tts-voice](./07-audio-media-render/vieneu-tts-voice/SKILL.md) | 07-audio-media-render | Bộ chính |
| [hypit](./08-video-analysis-reverse/hypit/SKILL.md) | 08-video-analysis-reverse | [hypit-ai/hypit](https://github.com/hypit-ai/hypit) |
| [rea-video](./08-video-analysis-reverse/rea-video/SKILL.md) | 08-video-analysis-reverse | [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) |
| [reanimate](./08-video-analysis-reverse/reanimate/SKILL.md) | 08-video-analysis-reverse | [niazmorshed2007/reanimate](https://github.com/niazmorshed2007/reanimate) |
| [reference-clone](./08-video-analysis-reverse/reference-clone/SKILL.md) | 08-video-analysis-reverse | Bộ chính |
| [beat-sync-editing](./09-editing-craft-specs/beat-sync-editing/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [caption-animation](./09-editing-craft-specs/caption-animation/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [cross-dissolve-opacity](./09-editing-craft-specs/cross-dissolve-opacity/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [cut-on-action](./09-editing-craft-specs/cut-on-action/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [match-cut](./09-editing-craft-specs/match-cut/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [scale-pop-swap](./09-editing-craft-specs/scale-pop-swap/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [video-delivery-specs](./09-editing-craft-specs/video-delivery-specs/SKILL.md) | 09-editing-craft-specs | Bộ chính |
| [add-sfx](./10-talking-head-automation/add-sfx/SKILL.md) | 10-talking-head-automation | Bộ chính |
| [auto-subtitle](./10-talking-head-automation/auto-subtitle/SKILL.md) | 10-talking-head-automation | Bộ chính |
| [before-after-compare](./10-talking-head-automation/before-after-compare/SKILL.md) | 10-talking-head-automation | Bộ chính |
| [cut-silence](./10-talking-head-automation/cut-silence/SKILL.md) | 10-talking-head-automation | Bộ chính |
| [face-zoom-highlight](./10-talking-head-automation/face-zoom-highlight/SKILL.md) | 10-talking-head-automation | Bộ chính |
| [ai-listicle-talking-head](./11-viral-blueprints/ai-listicle-talking-head/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [ai-tips-remotion](./11-viral-blueprints/ai-tips-remotion/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [ai-tips-talking-head](./11-viral-blueprints/ai-tips-talking-head/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [cartoon-edutainment](./11-viral-blueprints/cartoon-edutainment/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [comments-over-cooking-broll](./11-viral-blueprints/comments-over-cooking-broll/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [editorial-mascot-reel](./11-viral-blueprints/editorial-mascot-reel/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [long-comments-over-gameplay](./11-viral-blueprints/long-comments-over-gameplay/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [reel-uu-dai-15s](./11-viral-blueprints/reel-uu-dai-15s/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [short-comments-over-gameplay](./11-viral-blueprints/short-comments-over-gameplay/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [talking-head-remotion-edit](./11-viral-blueprints/talking-head-remotion-edit/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [trading-chart](./11-viral-blueprints/trading-chart/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [ve-lo-dat-flycam](./11-viral-blueprints/ve-lo-dat-flycam/SKILL.md) | 11-viral-blueprints | Bộ chính |
| [ytb-about-me](./12-youtube-research-script/ytb-about-me/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-analyse](./12-youtube-research-script/ytb-analyse/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-breakout-detector](./12-youtube-research-script/ytb-breakout-detector/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-bullseye](./12-youtube-research-script/ytb-bullseye/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-channel-analysis](./12-youtube-research-script/ytb-channel-analysis/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-hook-machine](./12-youtube-research-script/ytb-hook-machine/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-outlier-pulse](./12-youtube-research-script/ytb-outlier-pulse/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-research](./12-youtube-research-script/ytb-research/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-script](./12-youtube-research-script/ytb-script/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-study](./12-youtube-research-script/ytb-study/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-video-breakdown](./12-youtube-research-script/ytb-video-breakdown/SKILL.md) | 12-youtube-research-script | [Mohcen56/ytb-research-skills](https://github.com/Mohcen56/ytb-research-skills) |
| [ytb-kit-design-system](./13-hyperframes-ytb-edit/ytb-kit-design-system/SKILL.md) | 13-hyperframes-ytb-edit | [Mohcen56/ytb-edit-kit](https://github.com/Mohcen56/ytb-edit-kit) |
| [ytb-kit-edit](./13-hyperframes-ytb-edit/ytb-kit-edit/SKILL.md) | 13-hyperframes-ytb-edit | [Mohcen56/ytb-edit-kit](https://github.com/Mohcen56/ytb-edit-kit) |
| [ytb-kit-script-and-audio](./13-hyperframes-ytb-edit/ytb-kit-script-and-audio/SKILL.md) | 13-hyperframes-ytb-edit | [Mohcen56/ytb-edit-kit](https://github.com/Mohcen56/ytb-edit-kit) |
| [anim-anthropic](./14-code-animation-styles/anim-anthropic/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-breakdown](./14-code-animation-styles/anim-breakdown/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-dan-koe](./14-code-animation-styles/anim-dan-koe/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-graph](./14-code-animation-styles/anim-graph/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-kurzgesagt](./14-code-animation-styles/anim-kurzgesagt/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-low-poly](./14-code-animation-styles/anim-low-poly/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-map-route](./14-code-animation-styles/anim-map-route/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-minecraft](./14-code-animation-styles/anim-minecraft/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-minimalistic-graphics](./14-code-animation-styles/anim-minimalistic-graphics/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-ps2](./14-code-animation-styles/anim-ps2/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-roblox](./14-code-animation-styles/anim-roblox/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-sims](./14-code-animation-styles/anim-sims/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-stick-figure](./14-code-animation-styles/anim-stick-figure/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-vox](./14-code-animation-styles/anim-vox/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [anim-zach-d-films](./14-code-animation-styles/anim-zach-d-films/SKILL.md) | 14-code-animation-styles | [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) |
| [motion-styles-20](./15-community-styles/motion-styles-20/SKILL.md) | 15-community-styles | ZIP đã cung cấp, chưa xác minh được GitHub gốc |

## Thư viện và tài liệu tham khảo

Các nguồn này không tự thay mã khi đồng bộ tài liệu skill.

- rhubarb-lip-sync · [DanielSWolf/rhubarb-lip-sync](https://github.com/DanielSWolf/rhubarb-lip-sync)
- svgo · [svg/svgo](https://github.com/svg/svgo)
- satori · [vercel/satori](https://github.com/vercel/satori)
- gsap · [greensock/GSAP](https://github.com/greensock/GSAP)
- motion · [motiondivision/motion](https://github.com/motiondivision/motion)
- animejs · [juliangarnier/anime](https://github.com/juliangarnier/anime)
- rive · [rive-app/rive-runtime](https://github.com/rive-app/rive-runtime)
- dotlottie · [LottieFiles/dotlottie-web](https://github.com/LottieFiles/dotlottie-web)
- remotion · [remotion-dev/remotion](https://github.com/remotion-dev/remotion)
- motion-canvas · [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas)
- threejs · [mrdoob/three.js](https://github.com/mrdoob/three.js)
- react-three-fiber · [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber)
- drei · [pmndrs/drei](https://github.com/pmndrs/drei)
- react-three-rapier · [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier)
- react-postprocessing · [pmndrs/react-postprocessing](https://github.com/pmndrs/react-postprocessing)
- howler · [goldfire/howler.js](https://github.com/goldfire/howler.js)
- mediabunny · [Vanilagy/mediabunny](https://github.com/Vanilagy/mediabunny)
- ffmpeg · [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg)
- vieneu-tts · [pnnbao97/VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS)
- viet-asr · [dangvansam/viet-asr](https://github.com/dangvansam/viet-asr)
- uisfx · [romainsimon/uisfx](https://github.com/romainsimon/uisfx)
- earshot · [Leonxlnx/earshot](https://github.com/Leonxlnx/earshot)
- voicestudio · [debpalash/VoiceStudio](https://github.com/debpalash/VoiceStudio)

Rhubarb được ghim ở 1.14.0 và kiểm tra SHA-256 theo nền tảng. Mẫu nhận bằng ZIP có tài liệu [Motion Styles](./15-community-styles/motion-styles-20/LICENSE-NOTICE.md).

Tham khảo [Microsoft Defender](https://learn.microsoft.com/en-us/defender-endpoint/command-line-arguments-microsoft-defender-antivirus) và [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/).
