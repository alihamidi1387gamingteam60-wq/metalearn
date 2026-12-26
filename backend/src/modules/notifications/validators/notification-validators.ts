import Joi from 'joi';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
export const notificationListQuery=Joi.object({after:Joi.string().custom((value:string,helpers)=>parseDatetimeKeysetCursor(value)?value:helpers.error('any.invalid'))}).unknown(false);
export const notificationCreateBody=Joi.object({title:Joi.string().trim().min(1).max(120).required(),message:Joi.string().trim().min(1).max(3000).required()}).unknown(false);

export const notificationParams=Joi.object({id:Joi.string().guid({version:['uuidv4','uuidv5']}).required()}).unknown(false);
export const notificationDeleteBody=Joi.object({confirmation:Joi.string().valid('حذف').required()}).unknown(false);
