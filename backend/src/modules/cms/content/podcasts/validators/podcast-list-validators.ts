import Joi from 'joi';

export const podcastListParams = Joi.object({view:Joi.string().valid('mine','working','queue','all').required()}).unknown(false);
export const podcastListQuery = Joi.object({after:Joi.string().guid({version:['uuidv4','uuidv5']})}).unknown(false);
