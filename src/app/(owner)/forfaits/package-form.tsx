"use client";

import Link from "next/link";
import { useActionState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/form";
import { savePackage } from "./actions";

type PackageDefaults = {
  id?: string;
  name?: string;
  description?: string | null;
  mediaType?: string;
  durationMin?: number;
  bufferMin?: number;
  priceCents?: number;
  color?: string;
  deliverables?: string | null;
  active?: boolean;
  onlineBookable?: boolean;
  isOnline?: boolean;
};

export function PackageForm({ pkg }: { pkg?: PackageDefaults }) {
  const [state, action] = useActionState<FormState, FormData>(
    savePackage,
    EMPTY_FORM_STATE,
  );
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4">
      {pkg?.id ? <input type="hidden" name="id" value={pkg.id} /> : null}
      <FormError>{state.error}</FormError>

      <Field label="Nom du forfait" htmlFor="name" error={fe.name}>
        <Input id="name" name="name" defaultValue={pkg?.name} required autoFocus />
      </Field>

      <Field label="Description" htmlFor="description" error={fe.description}>
        <Textarea
          id="description"
          name="description"
          defaultValue={pkg?.description ?? ""}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="mediaType" error={fe.mediaType}>
          <Select
            id="mediaType"
            name="mediaType"
            defaultValue={pkg?.mediaType ?? "PHOTO"}
          >
            <option value="PHOTO">Photo</option>
            <option value="VIDEO">Vidéo</option>
            <option value="PHOTO_VIDEO">Photo + Vidéo</option>
            <option value="MEETING">Réunion</option>
          </Select>
        </Field>
        <Field
          label="Durée (minutes)"
          htmlFor="durationMin"
          error={fe.durationMin}
          hint="Toute valeur (15, 30, 45, 90…). Sert à l'heure de fin et à l'espacement des créneaux."
        >
          <Input
            id="durationMin"
            name="durationMin"
            type="number"
            min={5}
            step={5}
            list="duree-frequentes"
            defaultValue={pkg?.durationMin ?? 60}
            required
          />
          <datalist id="duree-frequentes">
            {[15, 30, 45, 60, 90, 120, 150, 180].map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field
          label="Battement après (minutes)"
          htmlFor="bufferMin"
          error={fe.bufferMin}
          hint="Temps de déplacement / rangement laissé après cette séance. Mets 0 pour une rencontre en visioconférence."
        >
          <Input
            id="bufferMin"
            name="bufferMin"
            type="number"
            min={0}
            step={5}
            defaultValue={pkg?.bufferMin ?? 30}
            required
          />
        </Field>
        <Field label="Prix (avant taxes)" htmlFor="price" error={fe.priceCents}>
          <Input
            id="price"
            name="price"
            inputMode="decimal"
            placeholder="199,00"
            defaultValue={
              pkg?.priceCents != null
                ? (pkg.priceCents / 100).toFixed(2)
                : ""
            }
            required
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Couleur (agenda)" htmlFor="color" error={fe.color}>
          <Input
            id="color"
            name="color"
            type="color"
            defaultValue={pkg?.color ?? "#6366f1"}
            className="h-9 w-20 p-1"
          />
        </Field>
      </div>

      <Field label="Livrables" htmlFor="deliverables" error={fe.deliverables}>
        <Textarea
          id="deliverables"
          name="deliverables"
          defaultValue={pkg?.deliverables ?? ""}
        />
      </Field>

      <label className="flex items-center gap-2 text-sm text-text">
        <input
          type="checkbox"
          name="active"
          defaultChecked={pkg?.active ?? true}
          className="size-4 accent-[var(--color-primary)]"
        />
        Forfait actif
      </label>
      <label className="flex items-center gap-2 text-sm text-text">
        <input
          type="checkbox"
          name="onlineBookable"
          defaultChecked={pkg?.onlineBookable ?? true}
          className="size-4 accent-[var(--color-primary)]"
        />
        Réservable en ligne par les clients
      </label>
      <label className="flex items-start gap-2 text-sm text-text">
        <input
          type="checkbox"
          name="isOnline"
          defaultChecked={pkg?.isOnline ?? false}
          className="mt-0.5 size-4 accent-[var(--color-primary)]"
        />
        <span>
          Rencontre en ligne (Google Meet)
          <span className="block text-xs text-text-muted">
            Aucune adresse demandée au client; un lien Google Meet est créé dans
            ton agenda Google et envoyé dans les courriels.
          </span>
        </span>
      </label>

      <div className="mt-2 flex gap-2">
        <SubmitButton pendingLabel="Enregistrement…">
          {pkg?.id ? "Enregistrer" : "Créer le forfait"}
        </SubmitButton>
        <Link
          href="/forfaits"
          className={buttonVariants({ variant: "secondary" })}
        >
          Annuler
        </Link>
      </div>
    </form>
  );
}
