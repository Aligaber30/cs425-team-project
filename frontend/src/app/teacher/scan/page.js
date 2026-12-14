'use client';

import ScanPage from '@/features/attendance/ScanPage';

// CSR: the page runs in the browser. It needs the camera, the teacher's login and the
// live feed, which only exist there.
export default function Page() {
  return <ScanPage />;
}
