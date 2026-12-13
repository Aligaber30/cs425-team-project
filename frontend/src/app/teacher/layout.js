import DashboardShell from '@/components/DashboardShell';

export default function TeacherLayout({ children }) {
  return <DashboardShell role="teacher">{children}</DashboardShell>;
}
