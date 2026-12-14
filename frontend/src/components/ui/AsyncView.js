import { EmptyState, ErrorState, LoadingState } from './States';

// Shows the right state for data that loads from a service. Use it with useFetch:
//
//   const { data, loading, error, reload } = useFetch('children', '/children');
//   <AsyncView loading={loading} error={error} onRetry={reload}
//              isEmpty={!data?.length} emptyTitle="No children yet">
//     ...show the data...
//   </AsyncView>
export default function AsyncView({ loading, error, onRetry, isEmpty, emptyTitle, emptyText, emptyAction, children }) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (isEmpty) return <EmptyState title={emptyTitle} text={emptyText} action={emptyAction} />;
  return children;
}
