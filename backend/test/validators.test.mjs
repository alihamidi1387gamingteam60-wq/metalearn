import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileNameSchema, profileSettingsSchema, profileAvatarSchema } from '../dist/modules/auth/validators/profile-validators.js';
import { loginSchema } from '../dist/modules/auth/validators/password-validators.js';
import { sessionRevokeSchema } from '../dist/modules/auth/validators/session-management-validators.js';
import { updateSchema } from '../dist/modules/authorization/validators/access-validators.js';
import { optionalEmailSchema, requiredEmailSchema } from '../dist/modules/auth/validators/email-address-validators.js';

const strict = { convert: false };
test('separated validators retain strict profile and session request contracts', () => {
  assert.equal(profileNameSchema.validate({ displayName: '  Valid Name  ' }, strict).value.displayName, 'Valid Name');
  for (const input of [{}, {displayName:'Short'}, {displayName:'Valid Name', userId:'other'}]) assert.ok(profileNameSchema.validate(input, strict).error);
  assert.ok(profileSettingsSchema.validate({}, strict).error);
  assert.equal(profileSettingsSchema.validate({ avatarId: 8 }, strict).error, undefined);
  assert.ok(profileAvatarSchema.validate({ avatarId: '1' }, strict).error);
  assert.equal(sessionRevokeSchema.validate({sessionId:null}, strict).error, undefined);
  assert.ok(sessionRevokeSchema.validate({sessionId:'not-a-uuid'}, strict).error);
  assert.ok(loginSchema.validate({identifier:'x',password:'x',extra:true}, strict).error);
});
test('access and email validators retain their original defaults and strictness', () => {
  const version='11111111-1111-4111-8111-111111111111';
  const valid = updateSchema.validate({version, permissions:['users:read']}, strict);
  assert.equal(valid.error, undefined); assert.equal(valid.value.confirmRemoval, false);
  assert.ok(updateSchema.validate({version, permissions:['users:read', 'users:read']}, strict).error);
  assert.ok(updateSchema.validate({version, permissions:['unknown']}, strict).error);
  assert.equal(optionalEmailSchema.validate(undefined).error, undefined);
  assert.ok(requiredEmailSchema.validate(undefined).error);
  assert.ok(requiredEmailSchema.validate('not an email').error);
});
