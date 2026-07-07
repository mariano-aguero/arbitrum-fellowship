"use client";

import type { ReactNode } from "react";

type Props = {
  onClick: () => void;
  /** True while a tx is being signed/mined. */
  busy: boolean;
  /** True when the in-flight tx is this button's action (shows "Confirming…"). */
  active: boolean;
  idle: ReactNode;
  className: string;
  disabled?: boolean;
};

/** A write button that disables itself while any tx is busy and shows
 *  "Confirming…" when the in-flight tx is its own. */
export function TxButton({
  onClick,
  busy,
  active,
  idle,
  className,
  disabled,
}: Props) {
  return (
    <button onClick={onClick} disabled={disabled || busy} className={className}>
      {busy && active ? "Confirming…" : idle}
    </button>
  );
}
