import Joi from 'joi';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
export const notificationListQuery=Joi.object({after:Joi.string().custom((value:string,helpers)=>parseDatetimeKeysetCursor(value)?value:helpers.error('any.invalid'))}).unknown(false);
