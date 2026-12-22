import Joi from 'joi';
import { ADMIN_PERMISSIONS } from '../policies/catalog.js';

const uuid = Joi.string()
  .guid({ version: ['uuidv4', 'uuidv5'] })
  .required();
const reason = Joi.string().trim().max(500).allow('', null).default(null);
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
