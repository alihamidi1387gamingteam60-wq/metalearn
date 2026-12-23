import Joi from 'joi';
export const ownerPodcastParams=Joi.object({id:Joi.string().guid({version:['uuidv4','uuidv5']}).required()}).unknown(false);
export const ownerPodcastDelete=Joi.object({confirmTitle:Joi.string().max(200).required()}).unknown(false);
