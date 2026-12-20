import 'dotenv/config';
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { createFarazSmsProvider, SmsDeliveryError } from '../modules/sms/faraz-sms-provider.js';

// A manual provider smoke test, not a real sign-in challenge and not a delivery receipt.
if (!stdin.isTTY || !stdout.isTTY) throw new Error('This test requires an interactive terminal.');
const provider = createFarazSmsProvider();
const prompt = createInterface({ input: stdin, output: stdout });
try {
  console.log('This sends one real SMS and may incur a charge. Use a phone number you control.');
  console.log('Confirm that your panel/API key supports api.iranpayamak.com/ws/v1/sms/pattern.');
  const input = await prompt.question('Your Iranian mobile number (09... or +98...): ');
  const phone = parsePhoneNumberFromString(input.trim(), 'IR');
  if (!phone || phone.country !== 'IR' || !phone.isValid() || phone.getType() !== 'MOBILE') {
    throw new Error('Invalid Iranian mobile number. No message was sent.');
  }
  const confirmation = await prompt.question('Type YES to send one test message: ');
  if (confirmation !== 'YES') {
    console.log('Cancelled. No message was sent.');
  } else {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await provider.sendVerificationCode(phone.number, code);
    console.log('Provider accepted the request. Check your phone; acceptance does not guarantee delivery.');
    console.log('This is a test code only; it cannot be used to sign in. Do not share it.');
  }
} catch (error) {
  if (error instanceof SmsDeliveryError) {
    console.error(`SMS test could not be confirmed. Failure category: ${error.kind}${error.httpStatus === undefined ? '' : `; HTTP status: ${error.httpStatus}`}.`);
    console.error('No provider response or credentials are printed. Check delivery before retrying.');
  } else {
    console.error('SMS test could not be completed. Check the phone number and local configuration.');
  }
  process.exitCode = 1;
} finally { prompt.close(); }
