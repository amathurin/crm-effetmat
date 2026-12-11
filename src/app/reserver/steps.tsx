const STEPS = ["Prestation", "Adresse", "Horaire", "Coordonnées"];

/** Fil d'étapes de la réservation (1 à 4). */
export function BookingSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="pt-steps" aria-label="Étapes de la réservation">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const cls = n < current ? "is-done" : n === current ? "is-current" : "";
        return (
          <li key={label} className={cls} aria-current={n === current ? "step" : undefined}>
            <b>{n < current ? "✓" : n}</b>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
