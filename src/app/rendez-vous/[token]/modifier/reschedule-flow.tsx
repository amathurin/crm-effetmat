"use client";

import { useActionState, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { SlotCalendar } from "@/components/slot-calendar";
import type { DaySlots } from "@/lib/availability";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form";
import { rescheduleBookingByClient } from "../actions";

export function RescheduleFlow({
  token,
  days,
  today,
  aside,
}: {
  token: string;
  days: DaySlots[];
  today: string;
  aside: React.ReactNode;
}) {
  const [picked, setPicked] = useState<{ start: string; label: string } | null>(null);
  const [state, action] = useActionState<FormState, FormData>(rescheduleBookingByClient, EMPTY_FORM_STATE);

  if (!picked) {
    return (
      <SlotCalendar
        days={days}
        today={today}
        aside={aside}
        onPick={(slot, day) => setPicked({ start: slot.start, label: `${day.label} · ${slot.label}` })}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setPicked(null)}
        className="inline-flex items-center gap-1.5 self-start text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" /> Choisir une autre heure
      </button>
      <Card>
        <CardContent className="py-4">
          <p className="text-sm text-text-muted">Nouvelle date</p>
          <p className="text-base font-semibold capitalize text-text">{picked.label}</p>
        </CardContent>
      </Card>
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="start" value={picked.start} />
        <FormError>{state.error}</FormError>
        <SubmitButton className="self-start" pendingLabel="Enregistrement…">
          Confirmer la nouvelle date
        </SubmitButton>
      </form>
    </div>
  );
}
