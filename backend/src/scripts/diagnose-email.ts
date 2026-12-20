import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { Resend } from 'resend';

// Local, explicit, interactive diagnostic. This sends one real email and does not touch the DB.
if (!stdin.isTTY || !stdout.isTTY) throw new Error('Interactive terminal required.');
const key = process.env.RESEND_API_KEY?.trim();
const from = process.env.EMAIL_FROM?.trim();
const replyTo = process.env.EMAIL_REPLY_TO?.trim() || undefined;
if (!key || !from) throw new Error('RESEND_API_KEY and EMAIL_FROM are required in backend/.env.');
const prompt = createInterface({ input: stdin, output: stdout });
try {
  console.log('This sends one real diagnostic email using the backend .env. It does not verify an account.');
  console.log('Provider errors shown below may contain personal or sensitive information. Review before sharing.');
  const to = (await prompt.question('Recipient email (local only): ')).trim();
  if (!to || /[\r\n]/.test(to)) throw new Error('Invalid recipient.');
  if ((await prompt.question('Type YES to send: ')).trim() !== 'YES') {
    console.log('Cancelled.');
  } else {
    try {
      const result = await new Resend(key).emails.send({ from, to: [to], subject: 'MetaLearn email diagnostic', text: 'This is a diagnostic message. It is not an account verification code.', ...(replyTo ? { replyTo } : {}) });
      if (result.error) { console.error('Resend returned the following error (review before sharing):', result.error); process.exitCode = 1; }
      else if (!result.data?.id) { console.error('Resend returned no message ID and no error.'); process.exitCode = 1; }
      else console.log('Resend accepted this test email. Check the inbox, spam and delivery status.');
    } catch (error) {
      console.error('Request failed with the following error (review before sharing):', error);
      process.exitCode = 1;
    }
  }
} finally { prompt.close(); }
