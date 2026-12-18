import { prisma } from '../config/db';
import { Prisma } from '../generated/prisma';
import type { ApplicantDetails, ApplyResult, ResumeUpload } from '../types';
import { AppError } from '../utils/AppError';
import { detectResumeKind } from '../utils/resumeFile';
import { EmailService } from './email.service';

export class ApplicationService {
  /**
   * Flow:
   *  1. verify the real file type (magic bytes)
   *  2. job must exist and be active
   *  3. create the Application row (unique [jobId,userId] blocks duplicates and double-clicks)
   *  4. email the resume to RESUME_RECEIVER_EMAIL
   *  5. if the email fails, roll back the row so the user can retry
   *
   * The resume buffer is never saved to disk or the database; it is passed straight
   * to the email and then garbage-collected when the request ends.
   */
  static async apply(userId: string, jobId: string, file: ResumeUpload): Promise<ApplyResult> {
    const kind = detectResumeKind(file.buffer);
    if (!kind) throw new AppError('Invalid file. Please upload a real PDF, DOC or DOCX resume', 400);

    const [job, user] = await Promise.all([
      prisma.job.findFirst({
        where: { id: jobId, isActive: true },
        select: { id: true, title: true, company: true },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          email: true,
          profile: {
            select: {
              fullName: true,
              mobile: true,
              currentLocation: true,
              isFresher: true,
              experienceYears: true,
              highestEducation: true,
            },
          },
        },
      }),
    ]);

    if (!job) throw new AppError('This job is no longer available', 404);
    if (!user) throw new AppError('Account not found', 401);

    let application;
    try {
      application = await prisma.application.create({
        data: { jobId: job.id, userId },
        select: { id: true, jobId: true, appliedAt: true },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError('You have already applied to this job', 409);
      }
      throw err;
    }

    const applicant: ApplicantDetails = {
      email: user.email,
      fullName: user.profile?.fullName ?? null,
      mobile: user.profile?.mobile ?? null,
      currentLocation: user.profile?.currentLocation ?? null,
      isFresher: user.profile?.isFresher ?? null,
      experienceYears: user.profile?.experienceYears ?? null,
      highestEducation: user.profile?.highestEducation ?? null,
    };

    try {
      await EmailService.sendResumeApplication({
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        applicant,
        resume: { buffer: file.buffer, kind },
      });
    } catch (err) {
      console.error('Resume email failed:', err);
      await prisma.application.delete({ where: { id: application.id } }).catch(() => undefined);
      throw new AppError('Could not send your application right now. Please try again', 502);
    }

    return { applicationId: application.id, jobId: application.jobId, appliedAt: application.appliedAt };
  }
}