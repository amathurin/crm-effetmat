"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form";
import type { CalendarChoice } from "@/lib/google";
import { saveGoogleCalendarsAction } from "./actions";

export function GoogleCalendarsForm({
  calendars,
  workCalendarId,
  busyCalendarIds,
}: {
  calendars: CalendarChoice[];
  workCalendarId: string;
  busyCalendarIds: string[];
}) {
  const [state, action] = useActionState<FormState, FormData>(
    saveGoogleCalendarsAction,
    EMPTY_FORM_STATE,
  );

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="workCalendarId" className="text-sm font-medium text-text">
          Agenda où créer les séances
        </label>
        <select
          id="workCalendarId"
          name="workCalendarId"
          defaultValue={workCalendarId}
          className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Agenda principal</option>
          {calendars.map((c) => (
            <option key={c.id} value={c.id}>
              {c.summary}
              {c.primary ? " (principal)" : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium text-text">
          Agendas à considérer comme « occupé »
        </p>
        <p className="text-xs text-text-muted">
          Les créneaux en conflit avec un événement de ces agendas ne seront pas
          proposés aux clients.
        </p>
        <div className="flex flex-col gap-1.5 pt-1">
          {calendars.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                name="busyCalendarIds"
                value={c.id}
                defaultChecked={busyCalendarIds.includes(c.id)}
                className="size-4 accent-[var(--color-primary)]"
              />
              {c.summary}
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <SubmitButton size="sm" pendingLabel="Enregistrement…">
          Enregistrer les agendas
        </SubmitButton>
        {state.ok ? (
          <span className="text-sm text-success">Agendas enregistrés.</span>
        ) : null}
        <FormError>{state.error}</FormError>
      </div>
    </form>
  );
}
