const colors = [
  'bg-emerald-500', 'bg-sky-500', 'bg-amber-500', 'bg-rose-500',
  'bg-violet-500', 'bg-teal-500', 'bg-orange-500', 'bg-indigo-500',
];

export default function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials =
    name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  const hash = [...name].reduce((h, c) => h + c.charCodeAt(0), 0);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${colors[hash % colors.length]}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function AvatarStack({
  names,
  max = 4,
  size = 28,
}: {
  names: string[];
  max?: number;
  size?: number;
}) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <div className="flex items-center">
      {shown.map((n, i) => (
        <span key={`${n}-${i}`} className={`inline-flex rounded-full ring-2 ring-white ${i > 0 ? '-ml-2' : ''}`}>
          <Avatar name={n} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="-ml-2 grid place-items-center rounded-full bg-gray-200 font-semibold text-gray-600 ring-2 ring-white"
          style={{ width: size, height: size, fontSize: size * 0.38 }}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
