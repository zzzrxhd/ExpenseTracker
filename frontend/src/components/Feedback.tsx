'use client';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

type ToastItem = { id: number; kind: 'success' | 'error'; text: string };
type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; danger?: boolean };
type Dialog = ConfirmOptions & { resolve: (value: boolean) => void };

type FeedbackContextValue = {
  toast: (text: string, kind?: 'success' | 'error') => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
}

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setDialog({ ...options, resolve })),
    [],
  );

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  function close(answer: boolean) {
    dialog?.resolve(answer);
    setDialog(null);
  }

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
              t.kind === 'success' ? 'bg-gray-900' : 'bg-red-600'
            }`}
          >
            {t.kind === 'success' ? <CheckCircle2 size={18} className="text-emerald-400" /> : <XCircle size={18} />}
            {t.text}
          </div>
        ))}
      </div>

      {dialog && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onClick={() => close(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-lg font-bold">{dialog.title}</h2>
              {dialog.message && <p className="mt-1 text-sm text-gray-600">{dialog.message}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => close(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium">
                Cancel
              </button>
              <button
                onClick={() => close(true)}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                  dialog.danger ? 'bg-red-600' : 'bg-emerald-600'
                }`}
              >
                {dialog.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}
