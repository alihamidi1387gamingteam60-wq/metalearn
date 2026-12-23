import Joi from 'joi';

/** Request bodies only; status, ownership and authorization belong to the service. */
export const podcastIdSchema = Joi.object({
  podcastId: Joi.string().guid({version:['uuidv4','uuidv5']}).required()
}).unknown(false);
export const approvePodcastSchema = Joi.object({
  confirmation: Joi.string().valid('تایید').required(),
  revisionId: Joi.string().guid({version:['uuidv4','uuidv5']}).required()
}).unknown(false);
export const reviewFeedbackSchema = Joi.object({
  reason: Joi.string().trim().min(1).max(1000).required(),
  revisionId: Joi.string().guid({version:['uuidv4','uuidv5']}).required()
}).unknown(false);
export const deletePodcastSchema = Joi.object({
  reason: Joi.string().trim().min(1).max(1000).required(),
  revisionId: Joi.string().guid({version:['uuidv4','uuidv5']}).required()
}).unknown(false);
export const notificationPageSchema = Joi.object({
  offset:Joi.number().integer().min(0).max(100000).default(0)
}).unknown(false);
