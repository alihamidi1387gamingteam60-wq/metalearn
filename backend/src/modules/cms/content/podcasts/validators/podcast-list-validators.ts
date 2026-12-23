import Joi from 'joi';

export const podcastListParams = Joi.object({view:Joi.string().valid('mine','working','queue','all','related').required()}).unknown(false);
export const podcastListQuery = Joi.object({after:Joi.string().guid({version:['uuidv4','uuidv5']}),q:Joi.string().trim().max(100)}).unknown(false);
