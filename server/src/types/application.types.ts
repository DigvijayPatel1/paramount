export type ResumeKind = 'pdf' | 'doc' | 'docx';

/** Resume exists only in memory for the duration of one request. Never persisted. */
export interface ResumeUpload {
  buffer: Buffer;
  size: number;
}

export interface ApplicantDetails {
  email: string;
  fullName: string | null;
  mobile: string | null;
  currentLocation: string | null;
  isFresher: boolean | null;
  experienceYears: number | null;
  highestEducation: string | null;
}

export interface ResumeEmailPayload {
  jobId: string;
  jobTitle: string;
  company: string;
  applicant: ApplicantDetails;
  resume: { buffer: Buffer; kind: ResumeKind };
}

export interface ApplyResult {
  applicationId: string;
  jobId: string;
  appliedAt: Date;
}