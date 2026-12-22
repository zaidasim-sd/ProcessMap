const nodemailer = require('nodemailer');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON payload' }) };
  }

  const { name, email, org, country, industry, need, message, summary } = data;
  if (!name || !email || !org || !country) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Name, email, organisation, and country are required.' }) };
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const to = process.env.ENQUIRY_TO_EMAIL || 'sales@vision71tech.com';

  if (!host || !user || !pass) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Email service is not configured on the server. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in Netlify Environment Variables.' }),
    };
  }

  const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });

  const summaryHtml = summary
    ? `<h3 style="margin:20px 0 8px;color:#294C3D;font-size:15px;">Shared Process Summary</h3>
       <pre style="background:#F4F6F2;border:1px solid #E3E7E2;border-radius:8px;padding:12px;font-size:12px;overflow:auto;color:#202923;">${escapeHtml(JSON.stringify(summary, null, 2))}</pre>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#FAFAF8;font-family:Inter,system-ui,-apple-system,sans-serif;color:#202923;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E3E7E2;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#294C3D;color:#FFFFFF;padding:20px 24px;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.85;">ProcessMap Enquiry</div>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:600;">New submission from ${escapeHtml(name)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:8px 0;color:#77817A;width:160px;border-bottom:1px solid #F0F2EE;">Name</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F0F2EE;">${escapeHtml(name)}</td></tr>
          <tr><td style="padding:8px 0;color:#77817A;border-bottom:1px solid #F0F2EE;">Business email</td><td style="padding:8px 0;border-bottom:1px solid #F0F2EE;"><a href="mailto:${escapeHtml(email)}" style="color:#294C3D;">${escapeHtml(email)}</a></td></tr>
          <tr><td style="padding:8px 0;color:#77817A;border-bottom:1px solid #F0F2EE;">Organisation</td><td style="padding:8px 0;border-bottom:1px solid #F0F2EE;">${escapeHtml(org)}</td></tr>
          <tr><td style="padding:8px 0;color:#77817A;border-bottom:1px solid #F0F2EE;">Country</td><td style="padding:8px 0;border-bottom:1px solid #F0F2EE;">${escapeHtml(country)}</td></tr>
          ${industry ? `<tr><td style="padding:8px 0;color:#77817A;border-bottom:1px solid #F0F2EE;">Industry</td><td style="padding:8px 0;border-bottom:1px solid #F0F2EE;">${escapeHtml(industry)}</td></tr>` : ''}
          <tr><td style="padding:8px 0;color:#77817A;border-bottom:1px solid #F0F2EE;">Requirement</td><td style="padding:8px 0;border-bottom:1px solid #F0F2EE;">${escapeHtml(need)}</td></tr>
        </table>
        ${message ? `<h3 style="margin:20px 0 8px;color:#294C3D;font-size:15px;">Message</h3><p style="margin:0;line-height:1.6;color:#4C5650;white-space:pre-wrap;">${escapeHtml(message)}</p>` : ''}
        ${summaryHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#FAFAF8;border-top:1px solid #E3E7E2;font-size:12px;color:#77817A;">
        Sent via ProcessMap by Vision71 Technologies · Karachi, Pakistan
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `New ProcessMap Enquiry`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Organisation: ${org}`,
    `Country: ${country}`,
    industry ? `Industry: ${industry}` : '',
    `Requirement: ${need}`,
    message ? `\nMessage:\n${message}` : '',
    summary ? `\nProcess Summary:\n${JSON.stringify(summary, null, 2)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    await transporter.sendMail({
      from: `"ProcessMap Enquiries" <${user}>`,
      replyTo: email,
      to,
      subject: `[ProcessMap] ${need} — ${org}`,
      text,
      html,
    });
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true }),
    };
  } catch (err) {
    console.error('send-enquiry failed:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Failed to send email. Please try again later or contact sales@vision71tech.com.' }),
    };
  }
};
