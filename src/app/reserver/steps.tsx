const STEPS = ["Prestation", "Adresse", "Horaire", "Coordonnées"];

/**
 * Fil d'étapes de la réservation (1 à 4). Une rencontre en ligne n'a pas
 * d'étape « Adresse » : elle est masquée, la numérotation suit.
 */
export function BookingSteps({
  current,
  online = false,
}: {
  current: 1 | 2 | 3 | 4;
  online?: boolean;
}) {
  const steps = STEPS.map((label, i) => ({ label, n: i + 1 })).filter(
    (s) => !(online && s.n === 2),
  );
  return (
    <ol className="pt-steps" aria-label="Étapes de la réservation">
      {steps.map(({ label, n }, i) => {
        const cls = n < current ? "is-done" : n === current ? "is-current" : "";
        return (
          <li key={label} className={cls} aria-current={n === current ? "step" : undefined}>
            <b>{n < current ? "✓" : i + 1}</b>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
