import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
}

export function ToastContainer({ toasts }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 top-4 z-[70] mx-auto flex w-full max-w-lg flex-col items-center gap-2 px-4"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`max-w-[92vw] rounded-[20px] sm:rounded-full px-5 py-2.5 text-center text-xs sm:text-sm font-bold leading-snug shadow-[0_12px_32px_rgba(0,0,0,0.28)] backdrop-blur-xl animate-stage-in whitespace-normal ${
            toast.tone === 'error'
              ? 'bg-red-800/95 text-white'
              : 'border border-[var(--gold)]/55 bg-[#2A1C13]/94 text-[var(--sand-card)]'
          }`}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}
