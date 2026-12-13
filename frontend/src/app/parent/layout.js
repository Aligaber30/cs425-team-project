import DashboardShell from '@/components/DashboardShell';

export default function ParentLayout({ children }) {
  return <DashboardShell role="parent">{children}</DashboardShell>;
}
