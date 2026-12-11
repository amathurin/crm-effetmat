import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { googleConnected, googleEnabled, listCalendars } from "@/lib/google";
import { getSettings } from "@/lib/settings";
import { disconnectGoogleAction } from "./actions";
import { GoogleCalendarsForm } from "./google-calendars-form";

export async function GoogleCalendarCard({ notice }: { notice?: string }) {
  const enabled = googleEnabled();
  const connected = enabled && (await googleConnected());
  const settings = await getSettings();
  const calendars = connected ? await listCalendars() : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Google Agenda</CardTitle>
        <span
          className={
            connected
              ? "text-xs font-medium text-success"
              : "text-xs font-medium text-text-muted"
          }
        >
          {connected
            ? `Connecté${settings.googleConnectedEmail ? ` — ${settings.googleConnectedEmail}` : ""}`
            : enabled
              ? "Non connecté"
              : "Non configuré"}
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {notice === "connecte" ? (
          <p className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">
            Google Agenda connecté.
          </p>
        ) : notice === "erreur" ? (
          <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">
            La connexion à Google a échoué. Réessayez.
          </p>
        ) : notice === "absent" ? (
          <p className="rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning">
            Ajoutez d&apos;abord les identifiants Google dans .env.
          </p>
        ) : null}

        {!enabled ? (
          <p className="text-sm text-text-muted">
            Ajoutez <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>{" "}
            (et idéalement <code>GOOGLE_TOKEN_ENC_KEY</code>) dans <code>.env</code>,
            avec l&apos;API Google Calendar activée et l&apos;URI de redirection{" "}
            <code>/api/google/oauth/callback</code>.
          </p>
        ) : !connected ? (
          <>
            <p className="text-sm text-text-muted">
              Connectez votre agenda Google pour éviter les doubles réservations et
              voir vos séances dans Google Agenda.
            </p>
            <a
              href="/api/google/oauth/start"
              className={buttonVariants({ size: "sm" }) + " self-start"}
            >
              Connecter Google Agenda
            </a>
          </>
        ) : (
          <>
            <GoogleCalendarsForm
              calendars={calendars}
              workCalendarId={settings.googleCalendarId ?? ""}
              busyCalendarIds={settings.googleBusyCalendarIds}
            />

            <form
              action={disconnectGoogleAction}
              className="border-t border-border pt-3"
            >
              <Button type="submit" variant="ghost" size="sm" className="text-danger">
                Déconnecter Google Agenda
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
