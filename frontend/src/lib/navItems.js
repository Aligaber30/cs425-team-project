export const ROLE_LINKS = {
  admin: [
    { href: '/admin', label: 'Overview', icon: '📊' },
    { href: '/admin/requests', label: 'Sign-up requests', icon: '📝' },
    { href: '/admin/users', label: 'Users', icon: '👥' },
    { href: '/admin/children', label: 'Children', icon: '🧒' },
  ],
  teacher: [
    { href: '/teacher', label: 'Overview', icon: '📊' },
    { href: '/teacher/scan', label: 'QR attendance', icon: '📷' },
    { href: '/teacher/meals', label: 'Meals', icon: '🍱' },
    { href: '/teacher/naps', label: 'Naps', icon: '🌙' },
    { href: '/teacher/activities', label: 'Activities', icon: '🎨' },
    { href: '/teacher/lessons', label: 'Lessons', icon: '📚' },
    { href: '/teacher/board', label: 'Live board', icon: '🖥️' },
    { href: '/teacher/reports', label: 'Daily reports', icon: '📋' },
    { href: '/teacher/chat', label: 'Messages', icon: '💬' },
  ],
  parent: [
    { href: '/parent', label: 'Overview', icon: '📊' },
    { href: '/parent/children', label: 'My children', icon: '🧒' },
    { href: '/parent/attendance', label: 'Attendance', icon: '✅' },
    { href: '/parent/day', label: "Child's day", icon: '🌈' },
    { href: '/parent/meals', label: 'Meals', icon: '🍱' },
    { href: '/parent/lessons', label: 'Lesson plan', icon: '📚' },
    { href: '/parent/grades', label: 'Grades', icon: '⭐' },
    { href: '/parent/reports', label: 'Daily reports', icon: '📋' },
    { href: '/parent/chat', label: 'Messages', icon: '💬' },
  ],
};

// Public information pages, shown in the footer.
export const PUBLIC_LINKS = [
  { href: '/staff', label: 'Our staff' },
  { href: '/announcements', label: 'Announcements' },
  { href: '/daily-routine', label: 'Daily routine' },
  { href: '/learning', label: 'How we learn' },
  { href: '/attendance-rules', label: 'Attendance rules' },
  { href: '/help', label: 'Help' },
];
