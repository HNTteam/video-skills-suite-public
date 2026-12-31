type ActorBeat={atSec:number;via?:string[];leadSec?:number};
export function bridgeAt(ordered:ActorBeat[],frame:number,fps:number):string|undefined;
