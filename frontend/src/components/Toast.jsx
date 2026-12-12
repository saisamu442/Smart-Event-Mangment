import { CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Toast() {
  const { toast, setToast } = useApp();
  if (!toast) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm font-medium text-white shadow-xl">
      {toast.type === 'info' ? (
        <Info className="h-4.5 w-4.5 text-amber-400 shrink-0" />
      ) : (
        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
      )}
      <span>{toast.message}</span>
      <button
        onClick={() => setToast(null)}
        className="ml-2 text-zinc-400 hover:text-white cursor-pointer"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
