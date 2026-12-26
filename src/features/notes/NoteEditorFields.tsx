import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from '../../components/ui/tooltip'
import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, Code, Eye } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
type Props = {
  title: string
  body: string
  onTitle: (value: string) => void
  onBody: (value: string) => void
  titleId?: string
  bodyId?: string
  titlePlaceholder?: string
  bodyPlaceholder?: string
  autoFocus?: boolean
  required?: boolean
  invalidTitle?: boolean
  invalidBody?: boolean
}
export default function NoteEditorFields({
  title,
  body,
  onTitle,
  onBody,
  titleId = 'sharedNoteTitle',
  bodyId = 'sharedNoteBody',
  titlePlaceholder = 'Note title',
  bodyPlaceholder = 'Capture an insight, question, or summary…',
  autoFocus = false,
  required = false,
  invalidTitle = false,
  invalidBody = false,
}: Props) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const wasInvalid = useRef(false)
  const [preview, setPreview] = useState(false)
  useEffect(() => {
    const invalid = invalidTitle || invalidBody
    if (invalid && !wasInvalid.current) {
      const field = invalidTitle ? titleInput.current : editor.current
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center' })
    }
    wasInvalid.current = invalid
  }, [invalidTitle, invalidBody])
  function format(mark: string) {
    const field = editor.current
    if (!field) return
    const { selectionStart: start, selectionEnd: end } = field
    onBody(
      body.slice(0, start) +
        mark +
        body.slice(start, end) +
        mark +
        body.slice(end),
    )
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + mark.length, end + mark.length)
    })
  }
  return (
    <div className="shared-note-fields">
      <label className="field-label title-field-label" htmlFor={titleId}>
        Title {required && <span className="required-mark">Required</span>}
      </label>
      <Input
        ref={titleInput}
        id={titleId}
        className="shared-note-title title-field"
        autoFocus={autoFocus}
        maxLength={140}
        value={title}
        onChange={(e) => onTitle(e.target.value)}
        placeholder={titlePlaceholder}
        aria-invalid={invalidTitle}
      />
      {invalidTitle && (
        <small className="inline-error" role="alert">
          A title is required.
        </small>
      )}
      <label className="field-label" htmlFor={bodyId}>
        Note {required && <span className="required-mark">Required</span>}
      </label>
      <TooltipProvider delayDuration={350}>
        <div
          role="group"
          aria-label="Markdown formatting"
          className="format-tools"
        >
          {(
            [
              ['Bold', '**', Bold],
              ['Italic', '_', Italic],
              ['Code', '`', Code],
            ] as const
          ).map(([label, mark, Icon]) => (
            <Tooltip key={label}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={preview}
                  aria-label={label}
                  onClick={() => format(mark)}
                >
                  <Icon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
          >
            <Eye />
            {preview ? 'Edit' : 'Preview'}
          </Button>
        </div>
      </TooltipProvider>
      {preview ? (
        <div className="note-preview">
          {body.split(/(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g).map((part, i) => {
            if (i % 2 === 0) return part
            if (part.startsWith('**'))
              return <strong key={i}>{part.slice(2, -2)}</strong>
            if (part.startsWith('_'))
              return <em key={i}>{part.slice(1, -1)}</em>
            return <code key={i}>{part.slice(1, -1)}</code>
          })}
        </div>
      ) : (
        <Textarea
          ref={editor}
          id={bodyId}
          className="note-textarea"
          rows={5}
          value={body}
          onChange={(e) => onBody(e.target.value)}
          placeholder={bodyPlaceholder}
          aria-invalid={invalidBody}
        />
      )}
      {invalidBody && (
        <small className="inline-error" role="alert">
          Add the note text before saving.
        </small>
      )}
    </div>
  )
}
