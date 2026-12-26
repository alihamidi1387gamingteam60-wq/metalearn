/** Decode only a bounded public audio file; never fabricate peaks on failure. */
export const MAX_WAVEFORM_BYTES=16*1024*1024;
export const MAX_WAVEFORM_SECONDS=20*60;
export async function loadWaveform(url:string,signal:AbortSignal,bars=200):Promise<number[]> {
 const response=await fetch(url,{credentials:'omit',cache:'no-store',signal});if(!response.ok||!response.body)throw Error('unavailable');
 const size=Number(response.headers.get('content-length'));if(size>MAX_WAVEFORM_BYTES){await response.body.cancel();throw Error('too large')}
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_WAVEFORM_BYTES){await reader.cancel();throw Error('too large')}chunks.push(value)}}finally{reader.releaseLock()}
 if(signal.aborted)throw Error('aborted');const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 const context=new AudioContext({sampleRate:8000});try{const decoded=await context.decodeAudioData(bytes.buffer);if(signal.aborted||decoded.duration>MAX_WAVEFORM_SECONDS)throw Error('unavailable');const peaks=new Array<number>(bars).fill(0);for(let c=0;c<decoded.numberOfChannels;c++){const data=decoded.getChannelData(c);for(let i=0;i<data.length;i++){const bin=Math.min(bars-1,Math.floor(i*bars/data.length));peaks[bin]=Math.max(peaks[bin],Math.abs(data[i]))}}return peaks}finally{await context.close()}
}
