"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

type Suggestion = { text: string; main: string; secondary: string };

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "defaultValue"> & {
  defaultValue?: string;
};

function newSession(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);
}

/**
 * Champ d'adresse avec suggestions Google pendant la saisie (comme Google Maps).
 * Reste un champ texte normal : on peut toujours taper l'adresse au complet.
 */
export function AddressAutocomplete({ defaultValue = "", className, ...props }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const session = useRef(newSession());
  const skipNext = useRef(false);
  const listId = useId();

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/adresses?q=${encodeURIComponent(q)}&s=${session.current}`, { signal: ctrl.signal });
        const data = (await res.json()) as { suggestions?: Suggestion[] };
        setItems(data.suggestions ?? []);
        setActive(-1);
        setOpen(true);
      } catch {
        /* réseau ou requête annulée : on garde le champ texte simple */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  function choose(s: Suggestion) {
    skipNext.current = true;
    setValue(s.text);
    setItems([]);
    setOpen(false);
    session.current = newSession(); // une sélection termine la session Google
  }

  const show = open && items.length > 0 && value.trim().length >= 3;

  return (
    <div className="relative">
      <Input
        {...props}
        className={className}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => items.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(items[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {show ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-border bg-surface py-1 shadow-lg"
        >
          {items.map((s, i) => (
            <li
              key={s.text}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer px-3 py-2 text-sm", i === active && "bg-surface-muted")}
            >
              <span className="font-medium text-text">{s.main}</span>
              {s.secondary ? <span className="ml-1.5 text-text-muted">{s.secondary}</span> : null}
            </li>
          ))}
          <li aria-hidden="true" className="px-3 pt-1 text-right text-[10px] text-text-muted">
            Suggestions Google
          </li>
        </ul>
      ) : null}
    </div>
  );
}
