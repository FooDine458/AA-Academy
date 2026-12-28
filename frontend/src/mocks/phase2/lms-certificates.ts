import type { LearningCertificate } from "@/features/learning/api";

export type LmsCertificate = Omit<LearningCertificate, "verificationUrl"> & {
  studentId: string;
  token: string;
};

// shortcut: fixed records until an Admin approval screen for online courses exists (P3.4-07).
// The signed-in mock student completed IT2601-201; the token is readable so people can open
// /verify/<token> like the Phase 2 demo certificates.
export const lmsCertificates: LmsCertificate[] = [
  {
    number: "CERT-2026-00012",
    status: "valid",
    studentId: "STU-2026-00003",
    studentName: "SOK Malis",
    courseCode: "IT2601-201",
    courseTitle: "Cybersecurity Basics for Every Employee",
    category: "IT",
    trainerName: "Mr. SOK Vannak",
    completedAt: "2026-12-02T09:00:00+07:00",
    issuedAt: "2026-12-02T09:00:00+07:00",
    revokedAt: null,
    lessons: 6,
    quizzes: 2,
    token: "demo-CERT-2026-00012",
  },
];
