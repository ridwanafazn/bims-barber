'use client';

import { PanelError } from '@/components/panel-error';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <PanelError reset={reset} />;
}
