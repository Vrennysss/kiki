import { COLOR_LIST, type KikiColor } from '../kiki'

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="sw" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
}

export function KikiColors({ value, onChange }: { value: KikiColor; onChange: (id: KikiColor) => void }) {
  return (
    <div className="swatches">
      {COLOR_LIST.map((c) => (
        <button
          key={c.id}
          type="button"
          className="neon"
          style={{ ['--c1' as string]: c.c1, ['--c2' as string]: c.c2 }}
          aria-label={c.name}
          title={c.name}
          aria-pressed={c.id === value}
          onClick={() => onChange(c.id)}
        />
      ))}
    </div>
  )
}

export function SpaceColors({
  value,
  onChange,
  colors,
}: {
  value: string
  onChange: (id: never) => void
  colors: { id: string; name: string }[]
}) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`c-${c.id}`}
          aria-label={c.name}
          title={c.name}
          aria-pressed={c.id === value}
          onClick={() => onChange(c.id as never)}
        />
      ))}
    </div>
  )
}