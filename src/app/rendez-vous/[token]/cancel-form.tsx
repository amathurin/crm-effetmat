"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form";
import { cancelBookingByClient } from "./actions";

export function CancelForm({ token }: { token: string }) {
  const [asking, setAsking] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(cancelBookingByClient, EMPTY_FORM_STATE);

  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Annuler le rendez-vous
      </Button>
    );
  }
  return (
    <form action={action} className="flex w-full flex-col gap-3 rounded-md border border-danger/30 bg-danger-bg p-4">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-text">Voulez-vous vraiment annuler ce rendez-vous?</p>
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant="danger" pendingLabel="Annulation…">
          Oui, annuler
        </SubmitButton>
        <Button variant="ghost" type="button" onClick={() => setAsking(false)}>
          Non, garder mon rendez-vous
        </Button>
      </div>
    </form>
  );
}
