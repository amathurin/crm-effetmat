"use client";

import { useActionState } from "react";
import { requestPortalLink, type AccessState } from "./actions";

export function AccessForm() {
  const [state, action, pending] = useActionState<AccessState, FormData>(requestPortalLink, {});
  if (state.sent) {
    return (
      <div className="pt-access-done" role="status">
        <h2>Vérifiez vos courriels</h2>
        <p>
          Si cette adresse est associée à un dossier client, vous recevrez dans quelques minutes un courriel avec le lien vers votre
          espace client. Pensez à regarder dans vos indésirables.
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="pt-access-form">
      <label htmlFor="email">Votre adresse courriel</label>
      <div className="pt-access-row">
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="vous@exemple.com" />
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Envoi…" : "Recevoir mon lien d'accès"}
        </button>
      </div>
      {state.error ? (
        <p className="pt-error" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
