export function ResearchStatTile({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-lacuna-pink/10 p-3">
      <p className="text-xl font-bold text-lacuna-plum tabular-nums">{value}</p>
      <p className="lacuna-kicker mt-1 text-lacuna-blue">{label}</p>
    </div>
  );
}
