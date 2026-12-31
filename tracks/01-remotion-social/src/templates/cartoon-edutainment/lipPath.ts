import type {CharacterKey,MouthAngle,VisemeName} from './types';
export function getLipSyncSpritePath(
  character: CharacterKey,
  angle: MouthAngle,
  viseme: VisemeName
): string {
  const prefix = character === 'cung' ? 'cung' : 'cau';
  const angleSlug =
    angle === 'front' ? 'front' : angle === 'profile' ? 'profile' : 'three_quarter';
  const sheetSlug = `${prefix}_mouth_${angleSlug}_v3_1`;
  return `mascots/hai-nhan-vat/sprites/${character}/lip_sync/${sheetSlug}/${sheetSlug}__${viseme}.png`;
}

