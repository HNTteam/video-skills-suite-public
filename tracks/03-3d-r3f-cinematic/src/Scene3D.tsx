import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { RoundedBox } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

export const Scene3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const angle = (frame / fps) * 1.2;

  return (
    <AbsoluteFill style={{ backgroundColor: '#090d16' }}>
      <ThreeCanvas width={width} height={height} camera={{ position: [0, 1.2, 4.5], fov: 45 }}>
        <color attach="background" args={['#090d16']} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[5, 8, 5]} intensity={1.6} />

        <RoundedBox args={[1.6, 1.6, 1.6]} radius={0.16} rotation={[angle * 0.4, angle, 0]}>
          <meshStandardMaterial
            color="#f97316"
            emissive="#f97316"
            emissiveIntensity={0.4}
            roughness={0.25}
            metalness={0.6}
          />
        </RoundedBox>

        <EffectComposer>
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.5} />
          <Vignette offset={0.2} darkness={0.5} />
        </EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
