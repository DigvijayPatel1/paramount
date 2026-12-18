import { Resend } from 'resend';
import { env } from '../config/env';
import type { ResumeEmailPayload } from '../types';
import { escapeHtml, singleLine } from '../utils/html';

const resend = new Resend(env.RESEND_API_KEY);

const row = (label: string, value: string | number | boolean | null | undefined): string => {
  const text = value === null || value === undefined || value === '' ? '-' : String(value);
  return `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${escapeHtml(label)}</b></td><td>${escapeHtml(text)}</td></tr>`;
};

export class EmailService {
  static async sendVerificationEmail(to: string, fullName: string, rawToken: string): Promise<void> {
    const url = `${env.CLIENT_URL}/verify-email?token=${rawToken}`;

    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: 'Verify your email - Paramount Placement',
      html: `
        <p>Hi ${escapeHtml(fullName)},</p>
        <p>Welcome to Paramount Placement. Please verify your email (valid for 24 hours):</p>
        <p><a href="${url}">Verify my email</a></p>
        <p>If you didn't create this account, you can ignore this email.</p>
      `,
    });

    if (error) throw new Error(error.message);
  }

  /**
   * Forwards the resume straight to RESUME_RECEIVER_EMAIL as an attachment.
   * The buffer is passed through and never stored. Reply-To is the applicant,
   * so replying from your inbox goes directly to them.
   */
  static async sendResumeApplication(p: ResumeEmailPayload): Promise<void> {
    const { applicant, resume } = p;
    const displayName = applicant.fullName ?? applicant.email.split('@')[0];
    const safeFileBase = displayName.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40) || 'Applicant';

    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: env.RESUME_RECEIVER_EMAIL,
      replyTo: applicant.email,
      subject: singleLine(`New application: ${p.jobTitle} at ${p.company} - ${displayName}`),
      html: `
        <h3>New job application</h3>
        <table>
          ${row('Job', `${p.jobTitle} at ${p.company}`)}
          ${row('Job ID', p.jobId)}
          ${row('Applicant', displayName)}
          ${row('Email', applicant.email)}
          ${row('Mobile', applicant.mobile)}
          ${row('Location', applicant.currentLocation)}
          ${row('Fresher', applicant.isFresher)}
          ${row('Experience (years)', applicant.experienceYears)}
          ${row('Education', applicant.highestEducation)}
        </table>
        <p>Resume attached.</p>
      `,
      attachments: [{ filename: `Resume_${safeFileBase}.${resume.kind}`, content: resume.buffer }],
    });

    if (error) throw new Error(error.message);
  }
}