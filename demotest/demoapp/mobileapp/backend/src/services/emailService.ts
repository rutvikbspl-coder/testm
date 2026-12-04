import axios from 'axios';
import { env } from '../config/env';

export async function sendEmailViaBrevo(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}): Promise<{ deliveredVia: 'brevo' | 'local_mock' }> {
  if (!env.brevoApiKey) {
    if (env.nodeEnv !== 'test') {
      console.log(
        `[Brevo Mock] To: ${params.toEmail} | Subject: ${params.subject}`
      );
    }
    return { deliveredVia: 'local_mock' };
  }

  await axios.post(
    'https://api.brevo.com/v3/smtp/email',
    {
      sender: { name: env.brevoSenderName, email: env.brevoSenderEmail },
      to: [{ email: params.toEmail, name: params.toName || params.toEmail }],
      subject: params.subject,
      htmlContent: params.htmlContent,
    },
    {
      headers: {
        'api-key': env.brevoApiKey,
        'content-type': 'application/json',
      },
      timeout: 8000,
    }
  );

  return { deliveredVia: 'brevo' };
}

