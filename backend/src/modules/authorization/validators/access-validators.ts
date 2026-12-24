import Joi from 'joi';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
import { ADMIN_PERMISSIONS } from '../policies/catalog.js';

const uuid = Joi.string()
  .guid({ version: ['uuidv4', 'uuidv5'] })
  .required();
// Keep strict request validation while normalizing surrounding whitespace in any script.
const reason = Joi.string().max(500).custom(value => value.trim()).allow('', null).default(null);
export const appointSchema = Joi.object({ userId: uuid, reason }).unknown(false);
export const updateSchema = Joi.object({
  version: uuid,
  permissions: Joi.array()
    .items(Joi.string().valid(...ADMIN_PERMISSIONS))
    .unique()
    .max(ADMIN_PERMISSIONS.length)
    .required(),
  confirmRemoval: Joi.boolean().default(false),
  reason
}).unknown(false);
export const auditDetailSchema = Joi.object({ id: uuid }).unknown(false);
export const targetSchema = Joi.object({ userId: uuid }).unknown(false);
export const candidatesSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  after: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
}).unknown(false);
export const auditSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  cursor: Joi.string()
    .max(256)
    .pattern(/^[A-Za-z0-9_-]+$/)
    .optional()
}).unknown(false);

export const adminListSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  after: Joi.string().custom((value:string,helpers)=>parseDatetimeKeysetCursor(value)?value:helpers.error('any.invalid'))
}).unknown(false);
