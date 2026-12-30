import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPodcastSchema} from '../dist/modules/cms/content/podcasts/validators/podcast-create-validators.js';
test('multiple leading tag markers collapse before podcast validation and duplicate detection',()=>{
 const input={title:'Title',description:'Description',tags:['###tag'],related:[],confirmation:'ارسال برای بررسی'};
 assert.deepEqual(createPodcastSchema.validate(input).value.tags,['#tag']);
 assert.ok(createPodcastSchema.validate({...input,tags:['###']}).error);
 assert.ok(createPodcastSchema.validate({...input,tags:['###tag','#TAG']}).error);
});
