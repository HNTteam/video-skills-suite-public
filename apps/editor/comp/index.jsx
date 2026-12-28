import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { TimelineComp } from './TimelineComp.jsx';
import { totalFrames, emptyTimeline } from '../shared/timeline.mjs';

const Root = () => (
  <Composition
    id="Timeline"
    component={TimelineComp}
    durationInFrames={30}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{ timeline: emptyTimeline('trong'), media: { base: '', token: '', project: '', proxy: false } }}
    calculateMetadata={({ props }) => ({
      durationInFrames: totalFrames(props.timeline),
      fps: props.timeline.settings.fps,
      width: props.timeline.settings.width,
      height: props.timeline.settings.height,
    })}
  />
);
registerRoot(Root);
