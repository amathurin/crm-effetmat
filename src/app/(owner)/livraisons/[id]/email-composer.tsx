"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { type SendState, sendDeliveryEmail } from "../actions";

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copie le lien :", url);
        }
      }}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? "Lien copié" : "Copier le lien"}
    </Button>
  );
}

export function EmailComposer({
  deliveryId,
  defaultTo,
  defaultMessage,
  hasFiles,
}: {
  deliveryId: string;
  defaultTo: string;
  defaultMessage: string;
  hasFiles: boolean;
}) {
  const [state, action] = useActionState<SendState, FormData>(sendDeliveryEmail, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={deliveryId} />
      <Field label="Destinataire" htmlFor="to" error={state.fieldErrors?.to}>
        <Input id="to" name="to" type="email" defaultValue={defaultTo} required />
      </Field>
      <Field label="Message" htmlFor="message" hint="Le bouton « Récupérer mes fichiers » et le lien sont ajoutés sous ton message." error={state.fieldErrors?.message}>
        <Textarea id="message" name="message" rows={9} defaultValue={defaultMessage} required />
      </Field>
      <FormError>{state.error}</FormError>
      {state.ok ? (
        <p className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">
          {state.consoleMode
            ? "Mode test : le courriel n'est pas réellement parti (Resend n'est pas configuré). Il est affiché dans la console du serveur. La livraison est publiée : copie le lien pour l'envoyer toi-même."
            : "Courriel envoyé. La livraison est publiée."}
        </p>
      ) : null}
      {hasFiles ? (
        <SubmitButton pendingLabel="Envoi…">
          <Send className="size-4" /> Envoyer au client
        </SubmitButton>
      ) : (
        <>
          <Button disabled>
            <Send className="size-4" /> Envoyer au client
          </Button>
          <p className="text-xs text-text-muted">Ajoute des fichiers avant d&apos;envoyer le lien.</p>
        </>
      )}
    </form>
  );
}
