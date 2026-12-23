import Joi from 'joi';
import {parsePodcastCursor} from '../support/podcast-list-cursor.js';

export const podcastListParams = Joi.object({view:Joi.string().valid('mine','working','queue','all','related').required()}).unknown(false);
export const podcastListQuery = Joi.object({after:Joi.string().custom((value:string,helpers)=>parsePodcastCursor(value)?value:helpers.error('any.invalid')),q:Joi.string().trim().max(100)}).unknown(false);
