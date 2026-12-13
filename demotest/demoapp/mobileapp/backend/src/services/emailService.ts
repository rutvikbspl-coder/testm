import https from 'https';
import axios from 'axios';
import { env } from '../config/env';
import { UserModel } from '../models/User';

const ipv4HttpsAgent = new https.Agent({ family: 4 });

export const BRAND_EMAIL_LOGO_URL =
  'https://res.cloudinary.com/dineow8fx/image/upload/v1797100447/roamverly/brand/bistro-and-bed-logo.png';

export const EMAIL_HERO_IMAGES = {
  stay: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
  otp: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=85',
  owner: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=85',
  support: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=85',
};

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface BrandedEmailTemplateOptions {
  badgeLabel?: string;
  recipientName?: string;
  title: string;
  body: string;
  heroImageUrl?: string;
  otpCode?: string;
  facts?: Array<{ label: string; value: string }>;
  ctaLabel?: string;
  deepLink?: string;
  footerNote?: string;
}

export function buildBrandedEmailHtml(opts: BrandedEmailTemplateOptions): string {
  const logoUrl = BRAND_EMAIL_LOGO_URL;
  const heroUrl = opts.heroImageUrl || EMAIL_HERO_IMAGES.stay;
  const badge = escapeHtml(opts.badgeLabel || 'Bistro & Bed Update');
  const title = escapeHtml(opts.title);
  const greeting = opts.recipientName ? `Hi ${escapeHtml(opts.recipientName)},` : 'Hello,';
  const body = escapeHtml(opts.body).replace(/\n/g, '<br/>');

  const factsHtml =
    opts.facts && opts.facts.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 6px 0;border:1px solid #EBEBEB;border-radius:12px;background:#FAFAFA;">
          ${opts.facts
            .map(
              (f, idx) => `<tr>
                <td style="padding:10px 14px;font-size:12px;color:#717171;font-weight:600;${
                  idx > 0 ? 'border-top:1px solid #EBEBEB;' : ''
                }">${escapeHtml(f.label)}</td>
                <td align="right" style="padding:10px 14px;font-size:13px;color:#222222;font-weight:700;${
                  idx > 0 ? 'border-top:1px solid #EBEBEB;' : ''
                }">${escapeHtml(f.value)}</td>
              </tr>`
            )
            .join('')}
        </table>`
      : '';

  const otpHtml = opts.otpCode
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;">
        <tr>
          <td align="center" style="background:#F7F7F7;border:1.5px dashed #DDDDDD;border-radius:14px;padding:22px 16px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#717171;margin-bottom:8px;">
              One-Time Verification Code
            </div>
            <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:900;letter-spacing:10px;color:#222222;line-height:40px;">
              ${escapeHtml(opts.otpCode)}
            </div>
            <div style="font-size:12px;color:#717171;margin-top:8px;">
              Valid for 10 minutes &bull; Never share this code with anyone
            </div>
          </td>
        </tr>
      </table>`
    : '';

  const ctaHtml = opts.ctaLabel
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0 8px 0;">
        <tr>
          <td align="center" style="border-radius:10px;background:#FF385C;">
            <span style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#FFFFFF;letter-spacing:0.2px;">
              ${escapeHtml(opts.ctaLabel)}
            </span>
          </td>
        </tr>
      </table>`
    : '';

  const footerNote = escapeHtml(
    opts.footerNote ||
      'Protected by Bistro & Bed Escrow, KYC Identity Verification & 24x7 Support.'
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F7F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#222222;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F7F7;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:18px;border:1px solid #EBEBEB;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,0.06);">
          <!-- Top Accent Bar -->
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#FF385C 0%,#E31C5F 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header with Real Hosted Logo -->
          <tr>
            <td style="padding:20px 24px 16px 24px;border-bottom:1px solid #F0F0F0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="middle" width="52">
                    <img src="${logoUrl}" alt="Bistro &amp; Bed" width="44" height="44" style="display:block;border-radius:12px;border:1px solid #EBEBEB;" />
                  </td>
                  <td valign="middle" style="padding-left:10px;">
                    <div style="font-size:18px;font-weight:800;color:#222222;line-height:22px;">Bistro &amp; Bed</div>
                    <div style="font-size:12px;color:#717171;line-height:16px;">Verified Boutique Stays &amp; Escrow</div>
                  </td>
                  <td valign="middle" align="right">
                    <span style="display:inline-block;background:#FFF0F3;color:#E31C5F;border:1px solid #FFD6DE;border-radius:999px;padding:5px 12px;font-size:11px;font-weight:700;">
                      ${badge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero Lifestyle Image -->
          <tr>
            <td style="padding:18px 24px 0 24px;">
              <img src="${heroUrl}" alt="Bistro &amp; Bed Residence" width="552" style="display:block;width:100%;max-height:200px;object-fit:cover;border-radius:14px;" />
            </td>
          </tr>

          <!-- Body Copy -->
          <tr>
            <td style="padding:22px 24px 18px 24px;">
              <p style="margin:0 0 8px 0;font-size:13px;font-weight:600;color:#717171;">${greeting}</p>
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:28px;font-weight:800;color:#222222;">${title}</h1>
              <p style="margin:0;font-size:15px;line-height:23px;color:#484848;">${body}</p>
              ${otpHtml}
              ${factsHtml}
              ${ctaHtml}
              ${
                opts.deepLink
                  ? `<p style="margin:12px 0 0 0;font-size:11px;color:#8C8C8C;">In-App Section: <code>${escapeHtml(opts.deepLink)}</code></p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Trust Highlights -->
          <tr>
            <td style="padding:0 24px 20px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F7F7;border-radius:12px;padding:12px;">
                <tr>
                  <td align="center" width="33%" style="padding:6px;font-size:11px;color:#222222;font-weight:700;">&#10003; Verified KYC IDs</td>
                  <td align="center" width="34%" style="padding:6px;font-size:11px;color:#222222;font-weight:700;border-left:1px solid #E5E5E5;border-right:1px solid #E5E5E5;">&#128274; Razorpay Escrow</td>
                  <td align="center" width="33%" style="padding:6px;font-size:11px;color:#222222;font-weight:700;">&#128172; 24x7 Care Support</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#FAFAFA;padding:16px 24px;border-top:1px solid #EBEBEB;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:12px;color:#717171;">${footerNote}</p>
              <p style="margin:0;font-size:11px;color:#999999;">
                Bistro &amp; Bed &bull; Bengaluru &bull; Mumbai &bull; Goa &bull; Jaipur &bull; Pune<br/>
                Dispatched via Brevo Transactional Service (${escapeHtml(env.brevoSenderEmail)})
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildBrandedTextSummary(opts: BrandedEmailTemplateOptions): string {
  const lines = [
    `BISTRO & BED — ${opts.badgeLabel || 'Update'}`,
    '',
    opts.title,
    '',
    opts.recipientName ? `Hi ${opts.recipientName},` : 'Hello,',
    opts.body,
  ];
  if (opts.otpCode) {
    lines.push('', `Verification Code: ${opts.otpCode} (Valid for 10 minutes)`);
  }
  if (opts.facts && opts.facts.length > 0) {
    lines.push('', ...opts.facts.map((f) => `- ${f.label}: ${f.value}`));
  }
  if (opts.deepLink) {
    lines.push('', `App Section: ${opts.deepLink}`);
  }
  return lines.join('\n');
}

function resolveDeliverableRecipient(rawEmail: string): {
  toEmail: string;
  ccEmail?: string;
} {
  const clean = (rawEmail || '').trim().toLowerCase();
  const mirrorEmail = (env.notificationEmail || '').trim().toLowerCase();
  const isDummyDomain = !clean || clean.endsWith('.example') || clean.endsWith('.local');

  if (isDummyDomain) {
    return { toEmail: mirrorEmail || clean };
  }
  if (mirrorEmail && mirrorEmail !== clean) {
    return { toEmail: clean, ccEmail: mirrorEmail };
  }
  return { toEmail: clean };
}

export async function sendEmailViaBrevo(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
}): Promise<{ deliveredVia: 'brevo' | 'local_mock' }> {
  const { toEmail, ccEmail } = resolveDeliverableRecipient(params.toEmail);
  if (!toEmail) {
    return { deliveredVia: 'local_mock' };
  }

  if (!env.brevoApiKey) {
    if (env.nodeEnv !== 'test') {
      console.log(
        `[Brevo Mock] To: ${toEmail}${ccEmail ? ` (CC: ${ccEmail})` : ''} | Subject: ${params.subject}`
      );
    }
    return { deliveredVia: 'local_mock' };
  }

  try {
    await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { name: env.brevoSenderName, email: env.brevoSenderEmail },
        to: [{ email: toEmail, name: params.toName || toEmail }],
        ...(ccEmail ? { cc: [{ email: ccEmail, name: 'Bistro & Bed Alerts' }] } : {}),
        subject: params.subject,
        htmlContent: params.htmlContent,
        ...(params.textContent ? { textContent: params.textContent } : {}),
      },
      {
        headers: {
          'api-key': env.brevoApiKey,
          'content-type': 'application/json',
        },
        timeout: 8000,
        httpsAgent: ipv4HttpsAgent,
      }
    );

    return { deliveredVia: 'brevo' };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      console.warn(
        `[Brevo Fallback] HTTP ${err.response?.status || 'ERR'}: ${JSON.stringify(
          err.response?.data || err.message
        )}`
      );
    } else {
      console.warn('[Brevo Fallback]', err);
    }
    if (env.nodeEnv === 'production') {
      throw err;
    }
    return { deliveredVia: 'local_mock' };
  }
}

export async function sendActivityEmailToUser(params: {
  userId?: string;
  toEmail?: string;
  roleLabel?: 'Guest' | 'Owner' | 'Admin' | 'Support' | 'System';
  title: string;
  body: string;
  deepLink?: string;
  facts?: Array<{ label: string; value: string }>;
}): Promise<void> {
  if (env.nodeEnv === 'test') return;

  let targetEmail = params.toEmail?.trim() || '';
  let targetName = '';

  if (params.userId) {
    const user = await UserModel.findById(params.userId)
      .select('email name status')
      .lean();
    if (!user || user.status !== 'active') return;
    targetEmail = user.email;
    targetName = user.name || '';
  }

  if (!targetEmail && env.notificationEmail) {
    targetEmail = env.notificationEmail;
  }
  if (!targetEmail) return;

  const badgeLabel = params.roleLabel ? `${params.roleLabel} Alert` : 'Bistro & Bed Update';
  const heroImageUrl =
    params.roleLabel === 'Owner'
      ? EMAIL_HERO_IMAGES.owner
      : params.roleLabel === 'Support'
      ? EMAIL_HERO_IMAGES.support
      : EMAIL_HERO_IMAGES.stay;

  const templateOpts: BrandedEmailTemplateOptions = {
    badgeLabel,
    recipientName: targetName || undefined,
    title: params.title,
    body: params.body,
    heroImageUrl,
    facts: params.facts || [
      { label: 'Account', value: targetEmail },
      { label: 'Role Channel', value: params.roleLabel || 'Guest / Owner' },
    ],
    ctaLabel: 'Open Bistro & Bed',
    deepLink: params.deepLink,
  };

  await sendEmailViaBrevo({
    toEmail: targetEmail,
    toName: targetName || targetEmail,
    subject: `Bistro & Bed — ${params.title}`,
    htmlContent: buildBrandedEmailHtml(templateOpts),
    textContent: buildBrandedTextSummary(templateOpts),
  }).catch(() => undefined);
}
