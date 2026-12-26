import {test} from 'node:test';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
const run=promisify(execFile);
test('rapid media disconnects do not leave FileHandles for garbage collection', {timeout:90000},async()=>{
 await run(process.execPath,['--expose-gc',fileURLToPath(new URL('./fixtures/podcast-filehandle-gc.mjs',import.meta.url))],{timeout:80000});
});
