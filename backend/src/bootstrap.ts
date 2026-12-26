import {installFatalErrorMonitor} from './observability/error-logger.js';
installFatalErrorMonitor();
// Dynamic import ensures initialization and configuration failures are monitored too.
await import('./server.js');
