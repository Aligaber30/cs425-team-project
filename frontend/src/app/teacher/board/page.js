import BoardPage from '@/features/activities/BoardPage';

// CSR: the board always has one question waiting at activities-service (long polling).
export default function Page() {
  return <BoardPage />;
}
