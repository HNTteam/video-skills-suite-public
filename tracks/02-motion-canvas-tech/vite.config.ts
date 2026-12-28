import { defineConfig } from 'vite';
import motionCanvas from '@motion-canvas/vite-plugin';
import ffmpeg from '@motion-canvas/ffmpeg';

const call = (m: any) => (m.default ? m.default() : m());

// ffmpeg(): thêm lựa chọn xuất "Video (FFmpeg)" ra MP4 trong tab Render (mặc định vẫn là chuỗi ảnh PNG).
export default defineConfig({
  plugins: [call(motionCanvas), call(ffmpeg)],
});
