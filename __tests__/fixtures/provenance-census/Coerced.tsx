export function CoercedChild({ value }: { value: number }) {
  return <span>{String(value)}</span>;
}

export function CoercedTemplate({ value }: { value: number }) {
  return <span>{`${value}%`}</span>;
}

export function CoercedProp({ value }: { value: number }) {
  return <output value={String(value)} />;
}

export function LayoutTemplate({ value }: { value: number }) {
  return <span className={`w-${value}`} style={{ width: `${value}px` }} />;
}

export function BoundString({ value }: { value: number }) {
  const label = String(value);
  return <span>{label}</span>;
}

export function JoinedVersions(
  { version, templateVersion }: { version: number; templateVersion: number },
) {
  return (
    <p>
      {[
        `Case version ${version}`,
        `Template version ${templateVersion}`,
      ].join(". ")}.
    </p>
  );
}

export function JoinedBinding({ parts }: { parts: readonly string[] }) {
  return <p>{parts.join(". ")}</p>;
}
