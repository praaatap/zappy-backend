import { logger } from '../core/utils/logger';
import nodemailer from 'nodemailer';

export class EmailAction {
  static id = 'send_email';

  async execute(payload: any): Promise<any> {
    const { to, subject, body } = payload.config;
    // The user should set these in their env variables
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

    logger.info(`Attempting to send real email to: ${to}`);

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      throw new Error('SMTP credentials are not fully configured in environment variables.');
    }

    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465, // true for 465, false for other ports
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });

    try {
      const info = await transporter.sendMail({
        from: `"Zappy Automation" <${SMTP_USER}>`,
        to,
        subject,
        text: body,
        html: `<p>${body}</p>`,
      });

      logger.info(`Real email sent to ${to}. MessageId: ${info.messageId}`);
      return { success: true, messageId: info.messageId, status: 'sent', response: info.response };
    } catch (error: any) {
      logger.error(`Failed to send email to ${to}: ${error.message}`);
      throw error;
    }
  }
}
