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
    </>
  );
};
