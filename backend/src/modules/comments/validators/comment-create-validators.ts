import Joi from 'joi';

/** Identity, status and target type are never supplied by the browser. */
export const podcastCommentInput=Joi.object({
 body:Joi.string().min(1).max(5000).required(),
 parentId:Joi.string().guid({version:['uuidv4','uuidv5']}).allow(null).default(null)
}).unknown(false);
