import 'dotenv/config';
import {createDatabase} from '../database/connection.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from '../modules/cms/content/podcasts/services/podcast-media-storage.js';
import {auditPodcastAudio} from '../modules/cms/content/podcasts/services/podcast-media-audit.js';

const args=process.argv.slice(2);
if(args.some(arg=>arg!=='--details')) {
  console.error('Usage: npm run podcasts:check-media -- [--details]');process.exitCode=2;
} else {
  try {
    const {pool}=createDatabase();
    try {
      const result=await auditPodcastAudio(pool,DEFAULT_PODCAST_MEDIA_DIR);
      const {details,...summary}=result;
      console.log(JSON.stringify(args.includes('--details')?{...summary,details}:summary,null,2));
      if(Object.entries(result.statusCounts).some(([status,count])=>status!=='ok'&&count>0))process.exitCode=1;
    } finally {await pool.end()}
  } catch {
    // Avoid printing connection strings or sensitive settings on failure.
    console.error('Could not check the database or audio directory. Check local database configuration, schema and directory permissions.');process.exitCode=2;
  }
}
