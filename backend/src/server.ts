import 'dotenv/config';
import { createApp } from './app.js';
import { readAppConfig } from './config/env.js';

const config = readAppConfig();
createApp(config.origins).listen(config.port, '0.0.0.0', () => {
  console.log(`MetaLearn API liveness listening on port ${config.port}`);
});
