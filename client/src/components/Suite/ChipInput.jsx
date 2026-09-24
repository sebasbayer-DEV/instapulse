import { useState, useRef } from "react";
import { X } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ChipInput({ value = [], onChange, placeholder, disabled = false }) {
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const addChip = (email) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    if (!EMAIL_REGEX.test(trimmed)) {
      setError(tx("Correo inválido.", "Invalid email."));
      return;
    }
    if (value.includes(trimmed)) {
      setError(tx("Este correo ya está agregado.", "This email is already added."));
      return;
    }
    setError("");
    onChange([...value, trimmed]);
    setInput("");
    inputRef.current?.focus();
  };

  const removeChip = (email) => {
    onChange(value.filter((e) => e !== email));
  };

  const handleKeyDown = (e) => {
    if ((e.key === "Enter" || e.key === ",") && input.trim()) {
      e.preventDefault();
      addChip(input);
    } else if (e.key === "Backspace" && !input && value.length > 0) {
      removeChip(value[value.length - 1]);
    }
  };

  return (
    <div>
      <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {value.map((email) => (
            <div key={email} className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">
              {email}
              <button onClick={() => removeChip(email)} disabled={disabled} className="rounded-full hover:bg-accent-dark">
                <X size={12} />
              </button>
            </div>
          ))}
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError("");
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder ?? tx("Agregar correo...", "Add email...")}
            disabled={disabled}
            className="flex-1 bg-transparent py-1 text-sm outline-none placeholder-slate-400 disabled:opacity-50"
          />
        </div>
      </div>
      {error && <p className="mt-1 text-xs text-quemada">{error}</p>}
    </div>
  );
}
