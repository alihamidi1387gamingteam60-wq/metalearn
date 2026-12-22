import { lazy, Suspense, type ComponentType } from 'react';

/** The standalone offline bundle uses React.lazy in place of Next's dynamic loader. */
export default function dynamic<P extends object>(loader: () => Promise<{ default: ComponentType<P> }>) {
  const Lazy = lazy(loader);
  return function DynamicOfflineComponent(props: P) { return <Suspense fallback={null}><Lazy {...props} /></Suspense>; };
}
