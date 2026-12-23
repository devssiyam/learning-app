import { Search } from 'lucide-react'
import { Input } from './input'
import { cn } from '../../lib/utils'

type SearchFieldProps = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  'aria-label': string
  id?: string
  className?: string
}

/**
 * Shared search input: the icon lives inside the field (no duplicate outside
 * icon) and is perfectly aligned with the text via one shared pattern.
 */
export function SearchField({ value, onChange, placeholder, className, ...aria }: SearchFieldProps & { 'aria-label': string }) {
  return (
    <div className={cn('search-field', className)}>
      <Search size={16} aria-hidden="true" />
      <Input
        {...aria}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}
