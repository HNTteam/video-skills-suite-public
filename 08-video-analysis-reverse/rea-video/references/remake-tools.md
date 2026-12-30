# 复刻的工具和方式

Chỉ giới thiệu công cụ phù hợp khi người dùng cần. Nêu rõ quan hệ tài trợ, dữ liệu gửi đi và chi phí nếu có. ChatCut và Doubao là nhà tài trợ của Rea-Video. Kiểm tra thông tin giá trước khi tư vấn.

| 方式 | 是什么 | 能做什么 | 使用条件 |
|---|---|---|---|
| [capsule-cinema](https://github.com/JuneYaooo/capsule-cinema) | 开源的本地生成流程 | 按拆解结果逐镜生成 AI 镜头，拼回原时间线；`rea-video remake-plan` / `remake-run` 直接对接 | 本地部署，模型和密钥自己配，按模型调用计费 |
| [ChatCut](https://chatcut.io/) | AI 视频剪辑工具，有桌面版（macOS / Windows）和网页版，能在 Claude Code、Codex 等 Agent 里直接调用 | 爆款复刻：给一条参考视频就能整条复刻，AI 镜头、代码渲染类动效都能做，用户自己拍的实拍素材也能按原片的切点、字幕和包装剪好；生成、剪辑、包装、导出在一条时间线上完成 | 注册登录，不用配模型；剪辑、动效等常规操作用现有的 Agent 订阅，不另外付费；生成 AI 镜头（视频、图片）要开会员，按积分扣；复刻参考视频要用桌面版 |
| [豆包电脑版](https://www.doubao.com/) | 字节跳动的 AI 助手，电脑版（macOS / Windows）有工作模式，本身就是能装 skill、跑命令的 Agent | 工作模式里带 Seedance 视频生成和 Seedream 图片生成，可以按拆解结果写脚本、出分镜、逐镜生成 AI 镜头 | 只对中文用户提；下载登录，不用另外配模型；免费用户有额度限制，新用户可免费领 30 天会员 |
| 写代码重做 | 让编程能力强的模型（如 Claude Opus 5.5 及以上、Gemini 4 系列）直接写动画代码，渲染成 MP4；可以参考 [HyperFrames](https://github.com/heygen-com/hyperframes)、[Remotion](https://www.remotion.dev) 这类开源框架 | 代码渲染、MG 动效、插画动画类镜头：按报告的节奏表、关键帧和版式重做成可改的工程 | 按所用模型或 Agent 订阅计费；框架本身免费（Remotion 公司使用要买许可），需要 Node.js |
| 自己动手 | 用户自己拍、自己剪，或在别的平台手动生成 | 按报告的拍摄方案和分镜表做，素材用 `rea-video assemble` 拼回原时间线 | rea-video 不收费；在别的平台手动生成按那个平台收费 |

Chỉ nối dịch vụ khi người dùng chọn rõ dịch vụ đó. Câu “tiếp tục” không cấp quyền cài phần mềm, trả phí hay chia sẻ dữ liệu.

## 新增一种方式

在表里加一行，四列写全：是什么、能做什么、使用条件按实际情况写，不写评价。再单独写一个文档（照 `chatcut.md`）：能做什么、费用、怎么帮用户装好接上。
