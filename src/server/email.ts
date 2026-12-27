import { ShareAccessMode } from '@/contracts/domain';

export interface ShareEmailResult {
  sentTo: string[];
  failedTo: string[];
  status: 'sent' | 'not_configured' | 'failed' | 'none';
  message?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildShareReportEmailHtml(params: {
  ownerName: string;
  ownerEmail: string;
  reportUrl: string;
  accessMode: ShareAccessMode;
  recipientEmail: string;
}): string {
  const ownerLabel = escapeHtml(params.ownerName || params.ownerEmail);
  const ownerEmailEsc = escapeHtml(params.ownerEmail);
  const recipientEsc = escapeHtml(params.recipientEmail);
  const reportUrlEsc = escapeHtml(params.reportUrl);

  const accessNote =
    params.accessMode === 'RESTRICTED'
      ? `This report is restricted to invited email addresses. When prompted, sign in using <strong>${recipientEsc}</strong> (via Google or One-Click Email Link) to view it.`
      : `Anyone with this link can view the report in read-only mode.`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ZeroInvest Plan Shared With You</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF8FD;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E1136;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8FD;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E9E2F5;box-shadow:0 12px 32px -12px rgba(45,27,78,0.12);">
            <tr>
              <td style="background-color:#2D1B4E;padding:28px 32px;">
                <span style="display:inline-block;font-size:18px;letter-spacing:0.22em;color:#F5F2FA;font-weight:800;">ZERO<span style="font-weight:300;">INVEST</span></span>
                <p style="margin:6px 0 0 0;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#B397D9;">
                  Shared Wealth Plan · Private &amp; Read-Only
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 32px 28px 32px;">
                <h1 style="margin:0 0 12px 0;font-size:23px;line-height:1.25;font-weight:800;color:#1E1136;">
                  ${ownerLabel} shared a ZeroInvest plan with you
                </h1>
                <p style="margin:0 0 22px 0;font-size:15px;line-height:1.6;color:#3D2B5E;">
                  <strong>${ownerLabel}</strong> (${ownerEmailEsc}) invited you to review their 3-tier ZeroInvest allocation plan, goal breakdown, and year-by-year roadmap.
                </p>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                  <tr>
                    <td align="center" style="border-radius:9999px;background-color:#7B5FA8;">
                      <a href="${reportUrlEsc}" target="_blank" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#F5F2FA;text-decoration:none;border-radius:9999px;">
                        View Shared Report &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8FD;border:1px solid #E9E2F5;border-radius:16px;">
                  <tr>
                    <td style="padding:16px 20px;font-size:13px;line-height:1.55;color:#3D2B5E;">
                      ${accessNote}
                    </td>
                  </tr>
                </table>

                <p style="margin:22px 0 0 0;font-size:12px;line-height:1.5;color:#6E5D8A;">
                  Direct link:<br />
                  <a href="${reportUrlEsc}" style="color:#7B5FA8;word-break:break-all;">${reportUrlEsc}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#FAF8FD;border-top:1px solid #E9E2F5;padding:18px 32px;font-size:11px;line-height:1.5;color:#6E5D8A;">
                ZeroInvest · Keep the seed. Sow the extra. Investing involves risk. Past performance does not guarantee future results.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendReportSharedEmails(params: {
  recipients: string[];
  ownerName: string;
  ownerEmail: string;
  reportUrl: string;
  accessMode: ShareAccessMode;
}): Promise<ShareEmailResult> {
  const uniqueRecipients = Array.from(
    new Set(params.recipients.map((e) => e.trim().toLowerCase()).filter(Boolean))
  ).filter((email) => email !== params.ownerEmail.trim().toLowerCase());

  if (uniqueRecipients.length === 0) {
    return { sentTo: [], failedTo: [], status: 'none' };
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (!resendApiKey || resendApiKey.startsWith('re_your_')) {
    return {
      sentTo: [],
      failedTo: uniqueRecipients,
      status: 'not_configured',
      message:
        'Sharing permissions saved! Add RESEND_API_KEY in Vercel / .env.local to send automatic invitation emails, or copy the link below.',
    };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || 'ZeroInvest <onboarding@resend.dev>';

  const sentTo: string[] = [];
  const failedTo: string[] = [];
  let lastError: string | undefined;

  for (const recipient of uniqueRecipients) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          reply_to: params.ownerEmail,
          subject: `${params.ownerName || params.ownerEmail} shared a ZeroInvest Plan with you`,
          html: buildShareReportEmailHtml({
            ownerName: params.ownerName,
            ownerEmail: params.ownerEmail,
            reportUrl: params.reportUrl,
            accessMode: params.accessMode,
            recipientEmail: recipient,
          }),
        }),
      });

      if (res.ok) {
        sentTo.push(recipient);
      } else {
        failedTo.push(recipient);
        try {
          const errBody = (await res.json()) as { message?: string };
          lastError = errBody.message ?? `Email provider returned ${res.status}`;
        } catch {
          lastError = `Email provider returned ${res.status}`;
        }
      }
    } catch (err) {
      failedTo.push(recipient);
      lastError = err instanceof Error ? err.message : 'Network error sending email';
    }
  }

  if (sentTo.length > 0 && failedTo.length === 0) {
    return {
      sentTo,
      failedTo: [],
      status: 'sent',
      message: `Invitation email sent to ${sentTo.join(', ')}.`,
    };
  }

  if (sentTo.length > 0) {
    return {
      sentTo,
      failedTo,
      status: 'sent',
      message: `Sent email to ${sentTo.join(', ')}. Could not email ${failedTo.join(', ')}${
        lastError ? ` (${lastError})` : ''
      }.`,
    };
  }

  return {
    sentTo: [],
    failedTo,
    status: 'failed',
    message: `Permissions saved, but email delivery failed${
      lastError ? ` (${lastError})` : ''
    }. You can still copy and send the link directly.`,
  };
}
