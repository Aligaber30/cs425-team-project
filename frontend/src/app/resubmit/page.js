'use client';

// CSR: a rejected applicant proves who they are, sees why the request was rejected,
// corrects the details and sends the request again. Talks to registration-service.
import ResubmitForm from '@/features/auth/ResubmitForm';

export default function Page() {
  return <ResubmitForm />;
}
