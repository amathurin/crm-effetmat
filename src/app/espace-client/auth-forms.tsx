"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  type AccountFormState,
  changePasswordAction,
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  signupAction,
} from "./compte-actions";

const EMPTY: AccountFormState = {};

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  error,
  hint,
  autoFocus,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  error?: string;
  hint?: string;
  autoFocus?: boolean;
  defaultValue?: string;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="pt-field">
      <label htmlFor={name}>{label}</label>
      <div className="pt-field-input">
        <input
          id={name}
          name={name}
          type={isPassword && show ? "text" : type}
          autoComplete={autoComplete}
          required
          autoFocus={autoFocus}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-err` : undefined}
        />
        {isPassword ? (
          <button type="button" className="pt-field-toggle" onClick={() => setShow((v) => !v)}>
            {show ? "Masquer" : "Afficher"}
          </button>
        ) : null}
      </div>
      {hint && !error ? <small>{hint}</small> : null}
      {error ? (
        <small id={`${name}-err`} className="pt-error">
          {error}
        </small>
      ) : null}
    </div>
  );
}

function FormError({ state }: { state: AccountFormState }) {
  return state.error ? (
    <p className="pt-error pt-form-error" role="alert">
      {state.error}
    </p>
  ) : null;
}

function Done({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pt-access-done" role="status">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, EMPTY);
  return (
    <form key={JSON.stringify(state.values ?? {})} action={action} className="pt-auth">
      <FormError state={state} />
      <Field label="Courriel" name="email" type="email" autoComplete="email" autoFocus defaultValue={state.values?.email} />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" />
      <div className="pt-auth-row">
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Connexion…" : "Se connecter"}
        </button>
        <Link href="/espace-client/mot-de-passe-oublie">Mot de passe oublié?</Link>
      </div>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, EMPTY);
  if (state.sent) {
    return (
      <Done title="Vérifiez vos courriels">
        Nous venons de vous envoyer un lien pour confirmer votre adresse. Cliquez dessus pour activer votre compte (pensez à regarder
        dans vos indésirables).
      </Done>
    );
  }
  const fe = state.fieldErrors ?? {};
  return (
    <form key={JSON.stringify(state.values ?? {})} action={action} className="pt-auth">
      <FormError state={state} />
      <Field label="Nom complet" name="name" autoComplete="name" error={fe.name} autoFocus defaultValue={state.values?.name} />
      <Field
        label="Courriel"
        name="email"
        type="email"
        autoComplete="email"
        error={fe.email}
        defaultValue={state.values?.email}
        hint="Utilisez l'adresse de vos réservations pour retrouver vos rendez-vous et vos fichiers."
      />
      <Field label="Mot de passe" name="password" type="password" autoComplete="new-password" error={fe.password} hint="Au moins 8 caractères." />
      <Field label="Confirmer le mot de passe" name="confirm" type="password" autoComplete="new-password" error={fe.confirm} />
      <div className="pt-auth-row">
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Création…" : "Créer mon compte"}
        </button>
        <Link href="/espace-client">J&apos;ai déjà un compte</Link>
      </div>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, EMPTY);
  if (state.sent) {
    return (
      <Done title="Vérifiez vos courriels">
        Si un compte existe pour cette adresse, vous recevrez dans quelques minutes un lien pour choisir un nouveau mot de passe. Le
        lien est valide 1 heure.
      </Done>
    );
  }
  return (
    <form key={JSON.stringify(state.values ?? {})} action={action} className="pt-auth">
      <FormError state={state} />
      <Field label="Courriel de votre compte" name="email" type="email" autoComplete="email" autoFocus defaultValue={state.values?.email} />
      <div className="pt-auth-row">
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Envoi…" : "Recevoir le lien"}
        </button>
        <Link href="/espace-client">Retour à la connexion</Link>
      </div>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, EMPTY);
  const fe = state.fieldErrors ?? {};
  return (
    <form key={JSON.stringify(state.values ?? {})} action={action} className="pt-auth">
      <input type="hidden" name="token" value={token} />
      <FormError state={state} />
      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" error={fe.password} hint="Au moins 8 caractères." autoFocus />
      <Field label="Confirmer le mot de passe" name="confirm" type="password" autoComplete="new-password" error={fe.confirm} />
      <div className="pt-auth-row">
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer et me connecter"}
        </button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, EMPTY);
  if (state.ok) {
    return (
      <Done title="Mot de passe modifié">
        Votre nouveau mot de passe est enregistré. Par sécurité, vos autres appareils ont été déconnectés.{" "}
        <Link href="/espace-client/compte">Retour à mon espace</Link>
      </Done>
    );
  }
  const fe = state.fieldErrors ?? {};
  return (
    <form key={JSON.stringify(state.values ?? {})} action={action} className="pt-auth">
      <FormError state={state} />
      <Field label="Mot de passe actuel" name="current" type="password" autoComplete="current-password" error={fe.current} autoFocus />
      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" error={fe.password} hint="Au moins 8 caractères." />
      <Field label="Confirmer le nouveau mot de passe" name="confirm" type="password" autoComplete="new-password" error={fe.confirm} />
      <div className="pt-auth-row">
        <button type="submit" className="pt-btn" disabled={pending}>
          {pending ? "Enregistrement…" : "Changer mon mot de passe"}
        </button>
        <Link href="/espace-client/compte">Annuler</Link>
      </div>
    </form>
  );
}
