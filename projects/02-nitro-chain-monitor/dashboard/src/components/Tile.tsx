export function Tile({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="tile">
      <div className="k">{label}</div>
      <div className="v">
        {value}
        {unit && <span className="u"> {unit}</span>}
      </div>
    </div>
  );
}
