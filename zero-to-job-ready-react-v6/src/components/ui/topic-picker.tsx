import { Check, ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from './dropdown-menu'
import { cn } from '../../lib/utils'

export type TopicPickerOption = { value: string; label: string }

type Props = {
  value: string
  onValueChange: (value: string) => void
  /** Ordered option list; the first entry is the default/none scope (e.g. "Whole topic"). */
  options: TopicPickerOption[]
  /** Group heading rendered above the options after the first one (e.g. "Topics", "Subtopics"). */
  groupLabel?: string
  id?: string
  className?: string
  'aria-label'?: string
  /** Optional visible-label association (e.g. syllabus filter group headings). */
  'aria-labelledby'?: string
}

/**
 * Shared topic/subtopic selection dropdown used across dialogs and the Topic
 * Details screens: one premium surface, check indicator for the selected
 * option, keyboard navigation and hover/focus states from Radix Menu.
 * Selection values and option lists are provided by the caller — no filtering
 * or persistence logic lives here.
 */
export function TopicPicker({ value, onValueChange, options, groupLabel, id, className, ...aria }: Props) {
  const current = options.find((o) => o.value === value) ?? options[0]
  const [first, ...rest] = options
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={id}
        className={cn('native-select topic-picker-trigger', className)}
        aria-label={aria['aria-label']}
        aria-labelledby={aria['aria-labelledby']}
      >
        <span className="topic-picker-value">{current?.label ?? 'Select…'}</span>
        <ChevronDown size={15} className="topic-picker-chevron" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="topic-picker-content" align="start">
        <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
          <DropdownMenuRadioItem className="topic-picker-item" value={first.value}>
            <span className="topic-picker-check" aria-hidden="true">
              {value === first.value && <Check size={14} strokeWidth={2.5} />}
            </span>
            <span className="topic-picker-item-text">{first.label}</span>
          </DropdownMenuRadioItem>
          {rest.length > 0 && (
            <>
              <DropdownMenuSeparator className="topic-picker-separator" />
              {groupLabel && <DropdownMenuLabel className="topic-picker-label">{groupLabel}</DropdownMenuLabel>}
              {rest.map((opt) => (
                <DropdownMenuRadioItem className="topic-picker-item" key={opt.value} value={opt.value}>
                  <span className="topic-picker-check" aria-hidden="true">
                    {value === opt.value && <Check size={14} strokeWidth={2.5} />}
                  </span>
                  <span className="topic-picker-item-text">{opt.label}</span>
                </DropdownMenuRadioItem>
              ))}
            </>
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default TopicPicker
