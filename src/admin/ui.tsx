// Small pieces shared by the admin pages.

import { useEffect, useState, type ReactNode } from 'react';

/** A destructive button that asks for a second tap instead of a pop-up dialog. */
export function ConfirmButton({ children, confirm, onConfirm, className = 'btn ghost', disabled }: { children: ReactNode; confirm: ReactNode; onConfirm: () => void; className?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={`${className} ${armed ? 'armed' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? confirm : children}
    </button>
  );
}

/** 0722123456 → 0722 123 456 */
export const phoneLabel = (p: string) => p.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');

export const whenLabel = (ms: number) => new Date(ms).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
