import React from 'react';
import { Composition } from 'remotion';
import { MainVideo } from './MainVideo';
import {
  EditorialMascotReel,
  getEditorialTotalFrames,
} from './templates/editorial-mascot/EditorialMascotReel';
import { SAMPLE_EDITORIAL_REEL } from './templates/editorial-mascot/sampleData';
import { TradingChartReel, calculateTradingMetadata } from './templates/trading-chart/TradingChartReel.tsx';
import { SAMPLE_EPISODE, SAMPLE_WORDS } from './templates/trading-chart/sampleData.ts';
import { StyleDemo, styleDemoFrames, StyleDemoProps } from './templates/style-demo/StyleDemo';
import { OfferReel15, OFFER_FRAMES, SAMPLE_OFFER } from './templates/offer-reel/OfferReel15';
import { PlotOverlay, plotFrames, SAMPLE_PLOT } from './templates/plot-overlay/PlotOverlay';
import {
  CartoonEdutainment16x9,
  getCartoonTotalFrames,
} from './templates/cartoon-edutainment/CartoonEdutainment16x9';
import {
  SAMPLE_CARTOON_EPISODE,
  SAMPLE_CARTOON_REEL_9X16,
} from './templates/cartoon-edutainment/sampleEpisode';

const DEMO_DEFAULT: StyleDemoProps = {
  width: 1920, height: 1080, fps: 30, bg: '#101418', accent: '#E0A43C', ink: '#F4F1EA', label: 'mau', transition: 'soft', character: true,
  shots: [{ sec: 2, title: 'Phong cách mẫu', kind: 'title' }, { sec: 2, title: 'Ba ý chính', kind: 'list', items: ['Một', 'Hai', 'Ba'] }],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MainVideo"
        component={MainVideo}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          title: 'Video Pipeline',
          subtitle: 'Track 01: Remotion Social / Shorts',
        }}
      />
      <Composition
        id="EditorialMascotReel"
        component={EditorialMascotReel}
        durationInFrames={getEditorialTotalFrames(SAMPLE_EDITORIAL_REEL, 30)}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          config: SAMPLE_EDITORIAL_REEL,
        }}
        calculateMetadata={({ props }) => ({
          durationInFrames: getEditorialTotalFrames(props.config, 30),
        })}
      />
      <Composition
        id="TradingChartReel"
        component={TradingChartReel}
        durationInFrames={600}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ episode: SAMPLE_EPISODE, words: SAMPLE_WORDS }}
        calculateMetadata={calculateTradingMetadata}
      />
      <Composition id="OfferReel15" component={OfferReel15} durationInFrames={OFFER_FRAMES} fps={30} width={1080} height={1920} defaultProps={SAMPLE_OFFER} />
      <Composition
        id="PlotOverlay"
        component={PlotOverlay}
        durationInFrames={plotFrames(SAMPLE_PLOT)}
        fps={30}
        width={SAMPLE_PLOT.width}
        height={SAMPLE_PLOT.height}
        defaultProps={SAMPLE_PLOT}
        calculateMetadata={({ props }) => ({ durationInFrames: plotFrames(props), width: props.width, height: props.height })}
      />
      <Composition
        id="StyleDemo"
        component={StyleDemo}
        durationInFrames={styleDemoFrames(DEMO_DEFAULT)}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={DEMO_DEFAULT}
        calculateMetadata={({ props }) => ({ durationInFrames: styleDemoFrames(props), width: props.width, height: props.height, fps: props.fps })}
      />
      <Composition
        id="CartoonEdutainment9x16"
        component={CartoonEdutainment16x9}
        durationInFrames={getCartoonTotalFrames(SAMPLE_CARTOON_REEL_9X16)}
        fps={SAMPLE_CARTOON_REEL_9X16.fps || 30}
        width={1080}
        height={1920}
        defaultProps={SAMPLE_CARTOON_REEL_9X16}
        calculateMetadata={({ props }) => ({
          durationInFrames: getCartoonTotalFrames(props),
          width: props.width || 1080,
          height: props.height || 1920,
          fps: props.fps || 30,
        })}
      />
      <Composition
        id="CartoonEdutainment16x9"
        component={CartoonEdutainment16x9}
        durationInFrames={getCartoonTotalFrames(SAMPLE_CARTOON_EPISODE)}
        fps={SAMPLE_CARTOON_EPISODE.fps || 30}
        width={SAMPLE_CARTOON_EPISODE.width || 1920}
        height={SAMPLE_CARTOON_EPISODE.height || 1080}
        defaultProps={SAMPLE_CARTOON_EPISODE}
        calculateMetadata={({ props }) => ({
          durationInFrames: getCartoonTotalFrames(props),
          width: props.width || 1920,
          height: props.height || 1080,
          fps: props.fps || 30,
        })}
      />
    </>
  );
};
