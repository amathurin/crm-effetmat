import { isOnlineAddress } from "@/lib/online";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="fr">
<body style="margin:0;background:#f6f7f9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1a1d21;">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
    <div style="background:#ffffff;border:1px solid #e3e6ea;border-radius:12px;padding:28px;">
      <h1 style="margin:0 0 16px;font-size:18px;">${esc(title)}</h1>
      ${bodyHtml}
    </div>
    <p style="margin:16px 4px 0;font-size:12px;color:#667085;">
      Ce courriel a été envoyé automatiquement par le système de réservation.
    </p>
  </div>
</body>
</html>`;
}

function rows(items: { label: string; value: string }[]): string {
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 16px;">
    ${items
      .map(
        (r) => `<tr>
      <td style="padding:6px 0;color:#667085;font-size:13px;vertical-align:top;width:38%;">${esc(r.label)}</td>
      <td style="padding:6px 0;font-size:14px;">${esc(r.value)}</td>
    </tr>`,
      )
      .join("")}
  </table>`;
}

/** Boutons « Modifier / Annuler » vers la page de gestion du rendez-vous. */
function manageButtons(url: string): string {
  const btn = (label: string, href: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;${primary ? "background:#004438;color:#ffffff;border:1px solid #004438;" : "background:#ffffff;color:#004438;border:1px solid #c9d6cf;"}text-decoration:none;padding:11px 18px;font-size:13px;font-weight:600;border-radius:8px;margin:0 8px 8px 0;">${label}</a>`;
  return `<div style="margin:18px 0 6px;padding-top:16px;border-top:1px solid #e3e6ea;">
    <p style="font-size:13px;color:#667085;margin:0 0 10px;">Un empêchement? Vous pouvez gérer votre rendez-vous en ligne :</p>
    ${btn("Modifier la date", url + "/modifier", true)}${btn("Annuler", url, false)}
  </div>`;
}

/** Bouton « Rejoindre la rencontre » (Google Meet) pour les rencontres en ligne. */
function meetBlock(url: string | null | undefined): string {
  if (!url) {
    return `<p style="font-size:14px;line-height:1.5;">Le lien Google Meet vous sera transmis avant la rencontre.</p>`;
  }
  return `<div style="margin:4px 0 18px;">
    <a href="${esc(url)}" style="display:inline-block;background:#004438;color:#ffffff;text-decoration:none;padding:12px 20px;font-size:14px;font-weight:600;border-radius:8px;">Rejoindre la rencontre (Google Meet)</a>
    <p style="font-size:12px;color:#667085;margin:8px 0 0;">${esc(url)}</p>
  </div>`;
}

/** Ligne « Lieu » : adresse de la séance, ou Google Meet pour une rencontre en ligne. */
function placeRow(p: { address: string; online?: boolean }) {
  return p.online || isOnlineAddress(p.address)
    ? { label: "Lieu", value: "En ligne (Google Meet)" }
    : { label: "Adresse", value: p.address };
}

function placeText(p: { address: string; online?: boolean; meetUrl?: string | null }) {
  return p.online || isOnlineAddress(p.address)
    ? `Lieu : en ligne (Google Meet)${p.meetUrl ? ` — ${p.meetUrl}` : ""}`
    : `Adresse : ${p.address}`;
}

type Email = { subject: string; html: string; text: string };

export function bookingConfirmationEmail(p: {
  clientName: string;
  businessName: string;
  packageName: string;
  whenLabel: string;
  address: string;
  confirmed: boolean;
  manageUrl?: string;
  rescheduled?: boolean;
  online?: boolean;
  meetUrl?: string | null;
}): Email {
  const what = p.online ? "rencontre" : "séance";
  const subject = p.rescheduled
    ? `Rendez-vous déplacé — ${p.whenLabel}`
    : p.confirmed
    ? `Confirmation de votre ${what} — ${p.whenLabel}`
    : `Demande de réservation reçue — ${p.whenLabel}`;

  const intro = p.rescheduled
    ? `Bonjour ${p.clientName}, votre rendez-vous a bien été déplacé. Voici la nouvelle date :`
    : p.confirmed
    ? `Bonjour ${p.clientName}, votre ${what} est confirmée. Voici les détails :`
    : `Bonjour ${p.clientName}, votre demande a bien été reçue. Elle sera confirmée sous peu par ${p.businessName}.`;

  const detail = rows([
    { label: "Prestation", value: p.packageName },
    { label: "Date et heure", value: p.whenLabel },
    placeRow(p),
    {
      label: "Statut",
      value: p.confirmed ? "Confirmée" : "En attente de confirmation",
    },
  ]);

  const outro = p.online
    ? p.confirmed
      ? `Un fichier d'agenda est joint à ce courriel. Au moment venu, cliquez simplement sur le lien Google Meet.`
      : `Vous recevrez un second courriel dès que la rencontre sera confirmée.`
    : p.confirmed
    ? `Un fichier d'agenda est joint à ce courriel. La facture vous sera envoyée après la séance.`
    : `Vous recevrez un second courriel dès que la séance sera confirmée.`;

  const html = layout(
    p.confirmed ? (p.online ? "Rencontre confirmée" : "Séance confirmée") : "Demande reçue",
    `<p style="font-size:14px;line-height:1.5;">${esc(intro)}</p>${detail}${p.online && p.confirmed ? meetBlock(p.meetUrl) : ""}<p style="font-size:14px;line-height:1.5;color:#667085;">${esc(outro)}</p>${p.manageUrl ? manageButtons(p.manageUrl) : ""}`,
  );

  const text = [
    intro,
    "",
    `Prestation : ${p.packageName}`,
    `Date et heure : ${p.whenLabel}`,
    placeText(p),
    `Statut : ${p.confirmed ? "Confirmée" : "En attente de confirmation"}`,
    "",
    outro,
    ...(p.manageUrl
      ? ["", `Modifier la date : ${p.manageUrl}/modifier`, `Annuler : ${p.manageUrl}`]
      : []),
  ].join("\n");

  return { subject, html, text };
}

export function bookingReminderEmail(p: {
  clientName: string;
  businessName: string;
  packageName: string;
  whenLabel: string;
  address: string;
  manageUrl?: string;
  online?: boolean;
  meetUrl?: string | null;
}): Email {
  const what = p.online ? "rencontre" : "séance";
  const subject = `Rappel — ${what} ${p.whenLabel}`;
  const detail = rows([
    { label: "Prestation", value: p.packageName },
    { label: "Date et heure", value: p.whenLabel },
    placeRow(p),
  ]);
  const tip = p.online
    ? "Prévoyez un endroit calme; le lien Google Meet fonctionne depuis un ordinateur ou un téléphone."
    : "Assurez-vous que la propriété soit prête (rangée, éclairée, stationnement dégagé).";
  const html = layout(
    p.online ? "Rappel de rencontre" : "Rappel de séance",
    `<p style="font-size:14px;line-height:1.5;">Bonjour ${esc(p.clientName)}, petit rappel de votre ${what} avec ${esc(p.businessName)} :</p>${detail}${p.online ? meetBlock(p.meetUrl) : ""}<p style="font-size:13px;color:#667085;">${esc(tip)}</p>${p.manageUrl ? manageButtons(p.manageUrl) : ""}`,
  );
  const text = [
    `Bonjour ${p.clientName}, rappel de votre ${what} avec ${p.businessName} :`,
    "",
    `Prestation : ${p.packageName}`,
    `Date et heure : ${p.whenLabel}`,
    placeText(p),
    "",
    tip,
    ...(p.manageUrl ? ["", `Gérer mon rendez-vous : ${p.manageUrl}`] : []),
  ].join("\n");
  return { subject, html, text };
}

export function invoiceSentEmail(p: {
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  totalLabel: string;
  dueLabel: string;
  viewUrl: string;
  payUrl: string | null;
  paymentInstructions: string;
}): Email {
  const subject = `Facture ${p.invoiceNumber} — ${p.businessName}`;

  const cta = p.payUrl
    ? `<p style="margin:16px 0;"><a href="${esc(p.payUrl)}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;">Payer la facture</a></p>`
    : `<p style="font-size:14px;line-height:1.5;">${esc(p.paymentInstructions || "Les modalités de paiement vous seront communiquées séparément.")}</p>`;

  const html = layout(
    `Facture ${p.invoiceNumber}`,
    `<p style="font-size:14px;line-height:1.5;">Bonjour ${esc(p.clientName)},</p>
     <p style="font-size:14px;line-height:1.5;">Voici votre facture de ${esc(p.totalLabel)}, échéance le ${esc(p.dueLabel)}.</p>
     ${cta}
     <p style="font-size:13px;color:#667085;"><a href="${esc(p.viewUrl)}" style="color:#4f46e5;">Voir la facture en ligne</a></p>`,
  );

  const text = [
    `Bonjour ${p.clientName},`,
    "",
    `Facture ${p.invoiceNumber} — ${p.totalLabel}`,
    `Échéance : ${p.dueLabel}`,
    "",
    p.payUrl ? `Payer : ${p.payUrl}` : p.paymentInstructions,
    `Voir la facture : ${p.viewUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function invoiceOverdueEmail(p: {
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  totalLabel: string;
  dueLabel: string;
  viewUrl: string;
  payUrl: string | null;
  paymentInstructions: string;
}): Email {
  const subject = `Rappel — facture ${p.invoiceNumber} échue`;
  const cta = p.payUrl
    ? `<p style="margin:16px 0;"><a href="${esc(p.payUrl)}" style="display:inline-block;background:#004438;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px;">Payer maintenant</a></p>`
    : `<p style="font-size:14px;line-height:1.5;">${esc(p.paymentInstructions || "Merci de régler dès que possible.")}</p>`;
  const html = layout(
    `Facture ${p.invoiceNumber} échue`,
    `<p style="font-size:14px;line-height:1.5;">Bonjour ${esc(p.clientName)}, la facture ${esc(p.invoiceNumber)} de ${esc(p.totalLabel)}, échue le ${esc(p.dueLabel)}, demeure impayée.</p>${cta}<p style="font-size:13px;color:#667085;"><a href="${esc(p.viewUrl)}" style="color:#004438;">Voir la facture</a></p>`,
  );
  const text = [
    `Bonjour ${p.clientName},`,
    "",
    `Rappel : la facture ${p.invoiceNumber} (${p.totalLabel}), échue le ${p.dueLabel}, est impayée.`,
    "",
    p.payUrl ? `Payer : ${p.payUrl}` : p.paymentInstructions,
    `Voir la facture : ${p.viewUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, html, text };
}

export function paymentReceiptEmail(p: {
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  totalLabel: string;
  paidLabel: string;
  viewUrl: string;
}): Email {
  const subject = `Reçu — facture ${p.invoiceNumber}`;
  const html = layout(
    "Paiement reçu",
    `<p style="font-size:14px;line-height:1.5;">Bonjour ${esc(p.clientName)}, nous confirmons la réception de votre paiement de ${esc(p.totalLabel)} pour la facture ${esc(p.invoiceNumber)} le ${esc(p.paidLabel)}. Merci !</p>
     <p style="font-size:13px;color:#667085;"><a href="${esc(p.viewUrl)}" style="color:#4f46e5;">Voir la facture</a></p>`,
  );
  const text = [
    `Bonjour ${p.clientName},`,
    "",
    `Paiement reçu : ${p.totalLabel} — facture ${p.invoiceNumber} (${p.paidLabel}).`,
    `Voir la facture : ${p.viewUrl}`,
    "",
    "Merci !",
  ].join("\n");
  return { subject, html, text };
}

export function ownerBookingNotificationEmail(p: {
  businessName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  packageName: string;
  whenLabel: string;
  address: string;
  notes: string | null;
  confirmed: boolean;
  bookingUrl: string;
  online?: boolean;
  meetUrl?: string | null;
}): Email {
  const subject = `${p.confirmed ? "Nouvelle réservation" : "Nouvelle demande"} — ${p.clientName}, ${p.whenLabel}`;

  const detail = rows([
    { label: "Client", value: p.clientName },
    { label: "Courriel", value: p.clientEmail },
    { label: "Téléphone", value: p.clientPhone ?? "—" },
    { label: "Prestation", value: p.packageName },
    { label: "Date et heure", value: p.whenLabel },
    p.online
      ? { label: "Lieu", value: p.meetUrl ?? "En ligne (Google Meet)" }
      : { label: "Adresse", value: p.address },
    { label: "Notes", value: p.notes ?? "—" },
    {
      label: "Statut",
      value: p.confirmed ? "Confirmée automatiquement" : "À confirmer",
    },
  ]);

  const html = layout(
    p.confirmed ? "Nouvelle réservation" : "Nouvelle demande de réservation",
    `${detail}<p style="font-size:14px;"><a href="${esc(p.bookingUrl)}" style="color:#4f46e5;">Ouvrir dans le CRM →</a></p>`,
  );

  const text = [
    `${p.confirmed ? "Nouvelle réservation" : "Nouvelle demande"} via la page publique.`,
    "",
    `Client : ${p.clientName}`,
    `Courriel : ${p.clientEmail}`,
    `Téléphone : ${p.clientPhone ?? "—"}`,
    `Prestation : ${p.packageName}`,
    `Date et heure : ${p.whenLabel}`,
    placeText(p),
    `Notes : ${p.notes ?? "—"}`,
    `Statut : ${p.confirmed ? "Confirmée automatiquement" : "À confirmer"}`,
    "",
    `Ouvrir : ${p.bookingUrl}`,
  ].join("\n");

  return { subject, html, text };
}

/** Message par défaut proposé dans le compositeur (modifiable avant l'envoi). */
export function defaultDeliveryMessage(p: { clientName: string; address: string; signature: string }): string {
  const first = p.clientName.split(/\s+/)[0] || p.clientName;
  return [
    `Bonjour ${first},`,
    "",
    `Les photos de l'inscription au ${p.address} sont prêtes! Vous pouvez les consulter et les télécharger avec le lien ci-dessous.`,
    "",
    "Les photos sont offertes en haute résolution et en version web, prête pour Centris.",
    "",
    "Merci de votre confiance,",
    p.signature,
  ].join("\n");
}

export function deliveryEmail(p: {
  address: string;
  message: string;
  url: string;
  summary: string;
  businessName: string;
}): Email {
  const subject = `Vos fichiers sont prêts — ${p.address}`;
  const paragraphs = p.message
    .split(/\n{2,}/)
    .map((para) => `<p style="font-size:14px;line-height:1.6;margin:0 0 14px;">${esc(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const button = `<p style="margin:22px 0 10px;"><a href="${esc(p.url)}" style="display:inline-block;background:#004438;color:#ffffff;text-decoration:none;padding:14px 22px;font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">Récupérer mes fichiers</a></p>
    <p style="font-size:12px;color:#667085;margin:0 0 4px;">${esc(p.summary)}</p>
    <p style="font-size:12px;color:#667085;margin:0;">Lien direct : <a href="${esc(p.url)}" style="color:#004438;">${esc(p.url)}</a></p>`;
  const html = layout(p.address, paragraphs + button).replace(
    "Ce courriel a été envoyé automatiquement par le système de réservation.",
    esc(p.businessName ? `${p.businessName} · Photo et vidéo immobilière` : "Photo et vidéo immobilière"),
  );
  const text = [p.message, "", `Récupérer mes fichiers : ${p.url}`, p.summary].join("\n");
  return { subject, html, text };
}

export function clientPortalLinkEmail(p: {
  clientName: string;
  url: string;
  businessName: string;
}): Email {
  const first = p.clientName.split(/\s+/)[0] || p.clientName;
  const subject = "Votre accès à votre espace client";
  const body = `<p style="font-size:14px;line-height:1.6;margin:0 0 14px;">Bonjour ${esc(first)},</p>
    <p style="font-size:14px;line-height:1.6;margin:0 0 14px;">Voici votre lien personnel vers votre espace client. Vous y retrouverez toutes vos inscriptions et vos fichiers (photos, vidéos, plans).</p>
    <p style="margin:22px 0 10px;"><a href="${esc(p.url)}" style="display:inline-block;background:#004438;color:#ffffff;text-decoration:none;padding:14px 22px;font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">Ouvrir mon espace client</a></p>
    <p style="font-size:12px;color:#667085;margin:0 0 4px;">Conservez ce courriel : ce lien est personnel et vous donne accès à vos archives en tout temps.</p>
    <p style="font-size:12px;color:#667085;margin:0;">Lien direct : <a href="${esc(p.url)}" style="color:#004438;">${esc(p.url)}</a></p>`;
  const html = layout("Votre espace client", body).replace(
    "Ce courriel a été envoyé automatiquement par le système de réservation.",
    esc(`Vous recevez ce courriel parce qu'une demande d'accès a été faite avec votre adresse. ${p.businessName || "effetmat"}`),
  );
  const text = [
    `Bonjour ${first},`,
    "",
    "Voici votre lien personnel vers votre espace client (toutes vos inscriptions et vos fichiers) :",
    p.url,
    "",
    "Conservez ce courriel : ce lien vous donne accès à vos archives en tout temps.",
  ].join("\n");
  return { subject, html, text };
}

export function bookingCancelledEmail(p: {
  clientName: string;
  businessName: string;
  packageName: string;
  whenLabel: string;
  address: string;
  rebookUrl: string;
}): Email {
  const subject = `Rendez-vous annulé — ${p.whenLabel}`;
  const intro = `Bonjour ${p.clientName}, votre rendez-vous avec ${p.businessName} a bien été annulé.`;
  const detail = rows([
    { label: "Prestation", value: p.packageName },
    { label: "Date et heure", value: p.whenLabel },
    placeRow(p),
  ]);
  const html = layout(
    "Rendez-vous annulé",
    `<p style="font-size:14px;line-height:1.5;">${esc(intro)}</p>${detail}<p style="font-size:14px;line-height:1.5;color:#667085;">Besoin d'une nouvelle date? <a href="${esc(p.rebookUrl)}" style="color:#004438;">Réserver une autre séance</a>.</p>`,
  );
  const text = [intro, "", `Prestation : ${p.packageName}`, `Date et heure : ${p.whenLabel}`, placeText(p), "", `Réserver à nouveau : ${p.rebookUrl}`].join("\n");
  return { subject, html, text };
}

export function ownerBookingChangedEmail(p: {
  kind: "cancelled" | "rescheduled";
  clientName: string;
  clientEmail: string;
  packageName: string;
  whenLabel: string;
  previousWhenLabel?: string;
  address: string;
  bookingUrl: string;
}): Email {
  const cancelled = p.kind === "cancelled";
  const subject = cancelled
    ? `Annulation par le client — ${p.clientName}, ${p.whenLabel}`
    : `Rendez-vous déplacé par le client — ${p.clientName}, ${p.whenLabel}`;
  const items = [
    { label: "Client", value: `${p.clientName} (${p.clientEmail})` },
    { label: "Prestation", value: p.packageName },
    ...(cancelled
      ? [{ label: "Date annulée", value: p.whenLabel }]
      : [
          { label: "Ancienne date", value: p.previousWhenLabel ?? "" },
          { label: "Nouvelle date", value: p.whenLabel },
        ]),
    placeRow(p),
  ];
  const html = layout(
    cancelled ? "Rendez-vous annulé par le client" : "Rendez-vous déplacé par le client",
    `${rows(items)}<p style="margin:16px 0 0;"><a href="${esc(p.bookingUrl)}" style="color:#004438;font-weight:600;">Voir dans l'agenda</a></p>`,
  );
  const text = [...items.map((i) => `${i.label} : ${i.value}`), "", p.bookingUrl].join("\n");
  return { subject, html, text };
}

/** Courriel d'action de l'espace client (confirmation, réinitialisation, compte existant). */
function accountActionEmail(p: {
  title: string;
  name: string;
  lines: string[];
  button: { label: string; url: string };
  note: string;
  footer: string;
}): Pick<Email, "html" | "text"> {
  const first = p.name.split(/\s+/)[0] || p.name;
  const body = `<p style="font-size:14px;line-height:1.6;margin:0 0 14px;">Bonjour ${esc(first)},</p>
    ${p.lines.map((l) => `<p style="font-size:14px;line-height:1.6;margin:0 0 14px;">${esc(l)}</p>`).join("")}
    <p style="margin:22px 0 10px;"><a href="${esc(p.button.url)}" style="display:inline-block;background:#004438;color:#ffffff;text-decoration:none;padding:14px 22px;font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">${esc(p.button.label)}</a></p>
    <p style="font-size:12px;color:#667085;margin:0 0 4px;">${esc(p.note)}</p>
    <p style="font-size:12px;color:#667085;margin:0;word-break:break-all;">Lien direct : <a href="${esc(p.button.url)}" style="color:#004438;">${esc(p.button.url)}</a></p>`;
  const html = layout(p.title, body).replace(
    "Ce courriel a été envoyé automatiquement par le système de réservation.",
    esc(p.footer),
  );
  const text = [`Bonjour ${first},`, "", ...p.lines, "", `${p.button.label} : ${p.button.url}`, "", p.note].join("\n");
  return { html, text };
}

export function accountVerifyEmail(p: { name: string; url: string; businessName: string }): Email {
  return {
    subject: "Confirmez votre adresse — espace client",
    ...accountActionEmail({
      title: "Bienvenue dans votre espace client",
      name: p.name,
      lines: [
        `Merci d'avoir créé votre compte ${p.businessName || "effetmat"}.`,
        "Cliquez sur le bouton ci-dessous pour confirmer votre adresse courriel et accéder à vos rendez-vous et à vos fichiers.",
      ],
      button: { label: "Confirmer mon adresse", url: p.url },
      note: "Ce lien est valide 3 jours. Si vous n'avez pas créé de compte, ignorez simplement ce courriel.",
      footer: "Vous recevez ce courriel parce qu'un compte a été créé avec votre adresse.",
    }),
  };
}

export function accountResetEmail(p: { name: string; url: string }): Email {
  return {
    subject: "Réinitialiser votre mot de passe — espace client",
    ...accountActionEmail({
      title: "Mot de passe oublié",
      name: p.name,
      lines: ["Vous avez demandé à réinitialiser le mot de passe de votre espace client. Choisissez-en un nouveau avec le bouton ci-dessous."],
      button: { label: "Choisir un nouveau mot de passe", url: p.url },
      note: "Ce lien est valide 1 heure et ne fonctionne qu'une fois. Si vous n'avez rien demandé, ignorez ce courriel : votre mot de passe reste inchangé.",
      footer: "Vous recevez ce courriel parce qu'une réinitialisation a été demandée pour votre adresse.",
    }),
  };
}

export function accountExistsEmail(p: { name: string; loginUrl: string; resetUrl: string }): Email {
  return {
    subject: "Vous avez déjà un compte — espace client",
    ...accountActionEmail({
      title: "Vous avez déjà un compte",
      name: p.name,
      lines: [
        "Quelqu'un (probablement vous) a tenté de créer un compte avec cette adresse, mais un compte existe déjà.",
        "Connectez-vous avec votre mot de passe. Vous l'avez oublié? Utilisez le lien « Mot de passe oublié » sur la page de connexion.",
      ],
      button: { label: "Me connecter", url: p.loginUrl },
      note: `Mot de passe oublié : ${p.resetUrl}`,
      footer: "Vous recevez ce courriel parce qu'une inscription a été tentée avec votre adresse.",
    }),
  };
}
