import 'dotenv/config';
import {createDatabase} from '../database/connection.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from '../modules/cms/content/podcasts/services/podcast-media-storage.js';
import {backfillPodcastDurations} from '../modules/cms/content/podcasts/services/podcast-duration-backfill.js';
const args=process.argv.slice(2);
if(args.length>1||args.some(arg=>arg!=='--apply')){console.error('Usage: npm run podcasts:backfill-durations -- [--apply]');process.exitCode=2}
else try{const {pool}=createDatabase();try{const result=await backfillPodcastDurations(pool,DEFAULT_PODCAST_MEDIA_DIR,args.includes('--apply'));console.log(JSON.stringify(result,null,2));if(result.failed||result.changed)process.exitCode=1}finally{await pool.end()}}catch{console.error('Could not read database or audio files. Check schema and local configuration.');process.exitCode=2}
