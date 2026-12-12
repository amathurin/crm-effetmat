"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, CalendarX } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { SlotCalendar } from "@/components/slot-calendar";
import type { DaySlots } from "@/lib/availability";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form";
import { createPublicBooking } from "../actions";
import { BookingSteps } from "../steps";

type SelectedSlot = { start: string; dayLabel: string; timeLabel: string };

export function BookingFlow({
  packageId,
  packageName,
  propertyAddress,
  online = false,
  days,
  aside,
  today,
}: {
  packageId: string;
  packageName: string;
  propertyAddress: string;
  online?: boolean;
  days: DaySlots[];
  aside?: React.ReactNode;
  today?: string;
}) {
  const [selected, setSelected] = useState<SelectedSlot | null>(null);
  const [state, action] = useActionState<FormState, FormData>(
    createPublicBooking,
    EMPTY_FORM_STATE,
  );

  if (days.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
          <CalendarX className="size-6 text-text-muted" />
          <p className="text-sm font-medium text-text">
            Aucun créneau disponible pour le moment
          </p>
          <p className="max-w-xs text-sm text-text-muted">
            Écrivez-nous directement, nous trouverons une date ensemble.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!selected) {
    return (
      <div className="flex flex-col gap-5">
        <BookingSteps current={3} online={online} />
        <SlotCalendar
          days={days}
          aside={aside}
          today={today}
          onPick={(slot, day) =>
            setSelected({ start: slot.start, dayLabel: day.label, timeLabel: slot.label })
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <BookingSteps current={4} online={online} />
      <button
        type="button"
        onClick={() => setSelected(null)}
        className="inline-flex items-center gap-1.5 self-start text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" /> Changer de créneau
      </button>

      <Card>
        <CardContent className="py-4">
          <p className="text-sm text-text-muted">Créneau choisi</p>
          <p className="text-base font-semibold capitalize text-text">
            {selected.dayLabel} · {selected.timeLabel}
          </p>
          <p className="text-sm text-text-muted">{packageName}</p>
          <p className="mt-1 text-xs text-text-muted">{propertyAddress}</p>
        </CardContent>
      </Card>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="packageId" value={packageId} />
        <input type="hidden" name="start" value={selected.start} />
        <input type="hidden" name="propertyAddress" value={propertyAddress} />
        <FormError>{state.error}</FormError>
        {state.fieldErrors?.propertyAddress ? (
          <FormError>{state.fieldErrors.propertyAddress}</FormError>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom complet" htmlFor="name" error={state.fieldErrors?.name}>
            <Input id="name" name="name" required autoFocus />
          </Field>
          <Field label="Courriel" htmlFor="email" error={state.fieldErrors?.email}>
            <Input id="email" name="email" type="email" required />
          </Field>
          <Field label="Téléphone" htmlFor="phone">
            <Input id="phone" name="phone" type="tel" />
          </Field>
        </div>

        <Field label="Précisions (facultatif)" htmlFor="notes">
          <Textarea
            id="notes"
            name="notes"
            placeholder={
              online
                ? "Sujet de la rencontre, vos besoins, votre entreprise…"
                : "Type de propriété, superficie, code d'accès, stationnement…"
            }
          />
        </Field>

        <SubmitButton className="mt-1 self-start" pendingLabel="Envoi…">
          Confirmer la réservation
        </SubmitButton>
      </form>
    </div>
  );
}
