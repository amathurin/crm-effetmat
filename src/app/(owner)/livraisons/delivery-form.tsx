"use client";

import { useActionState } from "react";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { FormState } from "@/lib/form";
import { createDelivery } from "./actions";

export function DeliveryForm({
  clients,
  defaultClientId,
}: {
  clients: { id: string; name: string; company: string | null }[];
  defaultClientId?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(createDelivery, {});
  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <Field label="Client" htmlFor="clientId" error={state.fieldErrors?.clientId}>
        <Select id="clientId" name="clientId" defaultValue={defaultClientId ?? ""} required>
          <option value="" disabled>
            Choisir un client…
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.company ? ` (${c.company})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Adresse de l'inscription"
        htmlFor="title"
        hint="Affichée en titre sur la page du client."
        error={state.fieldErrors?.title}
      >
        <Input id="title" name="title" placeholder="1840 av. Chénier, Saint-Hyacinthe" required />
      </Field>
      <FormError>{state.error}</FormError>
      <div>
        <SubmitButton pendingLabel="Création…">Créer la livraison</SubmitButton>
      </div>
    </form>
  );
}
