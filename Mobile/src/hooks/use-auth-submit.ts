import { useRef, useState } from 'react';

import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { errorMessage } from '@/lib/api/error-message';

/**
 * Shared submit flow for the auth forms: run the request with a busy flag, then keep a form-level
 * error inline instead of a toast that disappears. `onError` may handle an error itself (for
 * example map `EMAIL_ALREADY_REGISTERED` to the email field) by returning true.
 */
export function useAuthSubmit() {
  const { clearSessionNotice } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // A second tap (or Enter) before the first request settles is ignored.
  const inFlight = useRef(false);
  const { showToast, toastNode } = useToast();

  async function submit(action: () => Promise<unknown>, onError?: (err: unknown) => boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setFormError(null);
    try {
      clearSessionNotice();
      await action();
    } catch (err) {
      if (!onError?.(err)) setFormError(errorMessage(err));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return { loading, formError, setFormError, submit, showToast, toastNode };
}
