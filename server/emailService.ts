import nodemailer from 'nodemailer';

export type SmtpConfiguration = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromEmail: string;
  fromName: string;
};

export class MailConfigurationError extends Error {}

const configured = (key: string) => String(process.env[key] || '').trim();

export const smtpConfiguration = (): SmtpConfiguration | undefined => {
  const host = configured('SMTP_HOST');
  const port = Number(configured('SMTP_PORT') || 587);
  const user = configured('SMTP_USER');
  const password = configured('SMTP_PASS');
  const fromEmail = configured('SMTP_FROM_EMAIL');
  const fromName = configured('SMTP_FROM_NAME') || 'TreuePass';
  const secureSetting = configured('SMTP_SECURE').toLowerCase();
  const secure = secureSetting === 'true' || (secureSetting !== 'false' && port === 465);

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !fromEmail.includes('@')) {
    return undefined;
  }

  return { host, port, secure, user, password, fromEmail, fromName };
};

export const smtpConfigurationSummary = () => {
  const config = smtpConfiguration();
  return {
    configured: Boolean(config),
    provider: config ? 'smtp' as const : undefined,
    host: config?.host,
    port: config?.port,
    secure: config?.secure,
    fromEmail: config?.fromEmail,
    fromName: config?.fromName,
    requiredKeys: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM_EMAIL']
  };
};

export type OutboundMail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export const sendSmtpMail = async (message: OutboundMail) => {
  const config = smtpConfiguration();
  if (!config) {
    throw new MailConfigurationError('SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM_EMAIL.');
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password }
  });

  const result = await transporter.sendMail({
    from: { name: config.fromName, address: config.fromEmail },
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html
  });

  return { messageId: result.messageId };
};
