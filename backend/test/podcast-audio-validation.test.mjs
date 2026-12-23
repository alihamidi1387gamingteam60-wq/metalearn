import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,copyFile,writeFile,open,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validatePodcastAudio,InvalidPodcastAudio} from '../dist/modules/cms/content/podcasts/services/podcast-audio-validation.js';
import {MAX_PODCAST_AUDIO_BYTES} from '../dist/modules/cms/content/podcasts/services/podcast-media-storage.js';

const fixtures=join(dirname(fileURLToPath(import.meta.url)),'fixtures/podcast-audio');
test('audio validation detects actual audio format rather than trusting extension or MIME',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-validate-'));
  try {
    const file=join(root,'staged-file');await copyFile(join(fixtures,'valid.mp3'),file);assert.equal(await validatePodcastAudio(file),'mp3');
    await copyFile(join(fixtures,'valid.m4a'),file);assert.equal(await validatePodcastAudio(file),'m4a');
    await copyFile(join(fixtures,'video.mp4'),file);await assert.rejects(validatePodcastAudio(file),InvalidPodcastAudio);
    await writeFile(file,Buffer.from('ID3 this is not valid audio'));await assert.rejects(validatePodcastAudio(file),InvalidPodcastAudio);
    await writeFile(file,'');await assert.rejects(validatePodcastAudio(file),InvalidPodcastAudio);
    const h=await open(file,'w');try{await h.truncate(MAX_PODCAST_AUDIO_BYTES+1)}finally{await h.close()};await assert.rejects(validatePodcastAudio(file),InvalidPodcastAudio);
    const link=join(root,'link');await symlink(join(fixtures,'valid.mp3'),link);await assert.rejects(validatePodcastAudio(link),InvalidPodcastAudio);
  } finally {await rm(root,{recursive:true,force:true})}
});
