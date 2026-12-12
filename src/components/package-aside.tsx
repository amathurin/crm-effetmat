import Link from "next/link";
import { Clock, Globe, MapPin, Video } from "lucide-react";

/** Colonne d'infos à gauche du calendrier de réservation. */
export function PackageAside({
  name,
  color,
  description,
  durationMin,
  price,
  address,
  changeHref,
  online = false,
}: {
  name: string;
  color?: string;
  description?: string | null;
  durationMin: number;
  price?: string;
  address: string;
  changeHref?: string;
  /** Rencontre en visioconférence : affiche Google Meet au lieu de l'adresse. */
  online?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold leading-snug text-text">
        {color ? <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} /> : null}
        {name}
      </h2>
      {description ? <p className="text-sm leading-relaxed text-text-muted">{description}</p> : null}
      <ul className="flex flex-col gap-2.5 text-sm text-text">
        <li className="flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-text-muted" /> {durationMin} min
          {price ? <span className="ml-auto font-semibold">{price}</span> : null}
        </li>
        {online ? (
          <li className="flex items-start gap-2">
            <Video className="mt-0.5 size-4 shrink-0 text-text-muted" />
            <span>Google Meet — le lien vous est envoyé par courriel</span>
          </li>
        ) : (
        <li className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-text-muted" />
          <span>
            {address}
            {changeHref ? (
              <>
                {" "}
                <Link href={changeHref} className="text-text-muted underline hover:text-text">
                  Modifier
                </Link>
              </>
            ) : null}
          </span>
        </li>
        )}
        <li className="flex items-center gap-2 text-text-muted">
          <Globe className="size-4 shrink-0" /> Heure du Québec (heure de l&apos;Est)
        </li>
      </ul>
    </div>
  );
}
