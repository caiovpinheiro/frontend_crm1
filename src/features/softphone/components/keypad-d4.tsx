"use client";

const KEYS = [["1", ""], ["2", "ABC"], ["3", "DEF"], ["4", "GHI"], ["5", "JKL"], ["6", "MNO"], ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"], ["*", ""], ["0", "+"], ["#", ""]] as const;
const KEY_LABEL: Record<string, string> = { "*": "Asterisco", "#": "Cerquilha" };

/** Teclado numérico do discador e do painel da ligação (protótipo `keypad`, d4-m3.js). */
export function KeypadD4({ onKey, disabled }: { onKey: (key: string) => void; disabled?: boolean }) {
  return (
    <div className="d4-cl-keys" role="group" aria-label="Teclado numérico">
      {KEYS.map(([key, letters]) => (
        <button key={key} type="button" className="d4-cl-key" aria-label={KEY_LABEL[key] ?? key} disabled={disabled} onClick={() => onKey(key)}>
          <span className="d4-cl-num">{key}</span>
          {letters ? (
            <span className="d4-cl-keyl" aria-hidden="true">
              {letters}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
