import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('podcast detail returns to the review queue only when opened as a working copy',()=>{
  let working=false,from=null;
  const mocks={'../AdminContentEmpty':{AdminContentEmpty:({title,description,onRetry})=>React.createElement('div',{role:'alert'},title,description,onRetry&&React.createElement('button',{onClick:onRetry},'Retry'))},
    'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},
    'next/image':{__esModule:true,default:()=>null},'@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation':{useRouter:()=>({push(){},refresh(){}}),useSearchParams:()=>({get:key=>key==='working'&&working?'1':key==='from'?from:null})},
    '@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:()=>null},
    '../admin-api':{adminGet:async()=>null},'@/components/ui/toast/toast':{showToast(){}},'./PodcastApproveDialog':{PodcastApproveDialog:()=>null},'./PodcastUploadForm':{PodcastUploadForm:()=>null},'./PodcastRejectDialog':{PodcastRejectDialog:()=>null},'../AccountRow':{AccountRow:()=>null},'./podcasts.css':{}
  };
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastDetailPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const render=()=>renderToStaticMarkup(React.createElement(record.exports.PodcastDetailPage,{id:'test'}));
  assert.match(render(),/href="\/admin\/podcasts"/);working=true;const html=render();assert.match(html,/href="\/admin\/podcasts\/queue"/);assert.match(html,/بازگشت به لیست انتظار/);from='upload';const upload=render();assert.match(upload,/href="\/admin\/podcasts\/upload"/);assert.match(upload,/بازگشت به آپلود پادکست/);from='mine';let mine=render();assert.match(mine,/href="\/admin\/podcasts\/mine\?view=pending"/);assert.match(mine,/بازگشت به پادکست‌های من/);working=false;mine=render();assert.match(mine,/href="\/admin\/podcasts\/mine"/);assert.match(mine,/بازگشت به پادکست‌های من/);
});
