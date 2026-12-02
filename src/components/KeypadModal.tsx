import React, { useState, useEffect, useCallback, useRef } from "react";
import { Delete, X, Check } from "lucide-react";

interface KeypadModalProps {
  title: string;
  subtitle?: string;
  maxAmount?: number; // Undefined for Bank (infinite money)
  currency: string;
  onConfirm: (amount: number, note: string) => void;
  onClose: () => void;
}

export const KeypadModal: React.FC<KeypadModalProps> = ({
  title,
  subtitle,
  maxAmount,
  currency,
  onConfirm,
  onClose,
}) => {
  const [rawValue, setRawValue] = useState("");
  const [note, setNote] = useState("");
  const noteInputRef = useRef<HTMLInputElement>(null);

  const numericValue = parseInt(rawValue || "0", 10);
  const exceedsBalance = maxAmount !== undefined && numericValue > maxAmount;
  const isValid = numericValue > 0 && !exceedsBalance;

  const handleDigit = useCallback((digit: string) => {
    setRawValue((prev) => {
      if (prev.length >= 7) return prev;
      if (prev === "0") return digit;
      return prev + digit;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    setRawValue((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setRawValue("");
  }, []);

  const handleSubmit = useCallback(() => {
    if (!isValid) return;
    onConfirm(numericValue, note.trim());
  }, [isValid, numericValue, note, onConfirm]);

  // Keyboard listener for digits, Backspace, Clear, Enter, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow typing normally if the user clicked into the optional note input
      if (document.activeElement === noteInputRef.current) {
        if (e.key === "Enter" && isValid) {
          e.preventDefault();
          handleSubmit();
        } else if (e.key === "Escape") {
          noteInputRef.current?.blur();
        }
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Delete" || e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleClear();
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDigit, handleBackspace, handleClear, handleSubmit, isValid, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-white">{title}</h3>
            {subtitle && <p className="text-xs text-zinc-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Amount Display */}
        <div className="mb-3 rounded-xl border border-zinc-800 bg-black p-4 text-right">
          <div className="text-3xl font-mono font-bold tracking-tight text-emerald-400">
            {currency}
            {numericValue.toLocaleString()}
          </div>
          {exceedsBalance ? (
            <p className="mt-1 text-xs text-red-400">
              Insufficient funds (Max: {currency}
              {maxAmount?.toLocaleString()})
            </p>
          ) : maxAmount !== undefined ? (
            <p className="mt-1 text-xs text-zinc-500">
              Available: {currency}
              {maxAmount.toLocaleString()}
            </p>
          ) : (
            <p className="mt-1 text-xs text-zinc-500">Central Bank (Unlimited • Type or click)</p>
          )}
        </div>

        {/* Optional Note */}
        <input
          ref={noteInputRef}
          type="text"
          placeholder="Optional note (e.g. Rent, Tax, Property)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="mb-4 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />

        {/* Manual Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              onClick={() => handleDigit(digit)}
              className="h-14 rounded-xl bg-zinc-900 text-xl font-semibold text-white active:bg-zinc-700 hover:bg-zinc-800 transition"
            >
              {digit}
            </button>
          ))}
          <button
            onClick={handleClear}
            className="h-14 rounded-xl bg-zinc-900/60 text-sm font-medium text-zinc-400 active:bg-zinc-800 hover:bg-zinc-800/80 transition"
          >
            Clear
          </button>
          <button
            onClick={() => handleDigit("0")}
            className="h-14 rounded-xl bg-zinc-900 text-xl font-semibold text-white active:bg-zinc-700 hover:bg-zinc-800 transition"
          >
            0
          </button>
          <button
            onClick={handleBackspace}
            className="h-14 rounded-xl bg-zinc-900/60 flex items-center justify-center text-zinc-300 active:bg-zinc-800 hover:bg-zinc-800/80 transition"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {/* Confirm Button */}
        <button
          disabled={!isValid}
          onClick={handleSubmit}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 font-bold text-white disabled:opacity-30 hover:bg-emerald-500 transition"
        >
          <Check className="w-5 h-5" />
          Send {currency}
          {numericValue.toLocaleString()}
        </button>
      </div>
    </div>
  );
};