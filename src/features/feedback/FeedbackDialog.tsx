import { useState } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '../../components/ui/dialog'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group'
import { Loader2, RefreshCw, Send } from 'lucide-react'

// Integration boundary for "Give us feedback".
//
// The app is a static SPA with no backend, serverless functions, or configured
// Admin destination in this repository. Delivery therefore POSTs JSON to a
// same-origin endpoint (`/api/feedback`, overridable via VITE_FEEDBACK_ENDPOINT
// for deployments that add one). Without a server route the request 404s and the
// form shows an actionable error with retry — success is NEVER shown unless the
// server responds 2xx. No credentials or private endpoints ship in this file.
const ENDPOINT = (import.meta.env.VITE_FEEDBACK_ENDPOINT as string | undefined) || '/api/feedback'

type Category = 'bug' | 'suggestion' | 'other'
type Status = 'idle' | 'sending' | 'success' | 'error'

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'bug', label: 'Bug report' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'other', label: 'Other' },
]

export default function FeedbackDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [category, setCategory] = useState<Category | ''>('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [detail, setDetail] = useState('')
  const [fieldError, setFieldError] = useState('')

  const reset = () => {
    setCategory(''); setMessage(''); setEmail('')
    setStatus('idle'); setDetail(''); setFieldError('')
  }

  const submit = async () => {
    if (status === 'sending') return // prevent duplicate submissions
    if (!category) { setFieldError('Choose a category.'); return }
    if (!message.trim()) { setFieldError('Enter a message.'); return }
    setFieldError('')
    setStatus('sending'); setDetail('')
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          message: message.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
        }),
      })
      if (res.ok) { setStatus('success'); return }
      setStatus('error')
      setDetail(res.status === 404
        ? 'Feedback delivery is not configured on this deployment (no server endpoint). Your message is kept below.'
        : `The server rejected the submission (${res.status}). Your message is kept below.`)
    } catch {
      setStatus('error')
      setDetail('Could not reach the feedback endpoint. Check your connection — your message is kept below.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { onOpenChange(o); if (!o && status === 'success') reset() }}>
      <DialogContent className="app-dialog feedback-dialog" showCloseButton={false}>
        <div className="dialog-eyebrow">FEEDBACK</div>
        <DialogTitle>{status === 'success' ? 'Feedback sent' : 'Give us feedback'}</DialogTitle>
        {status === 'success' ? (
          <>
            <DialogDescription>Thanks — the server accepted your submission.</DialogDescription>
            <div className="dialog-actions">
              <DialogClose className="secondary-dialog-button">Close</DialogClose>
            </div>
          </>
        ) : (
          <>
            {/* Subtitle removed from view; kept for assistive tech via aria-describedby. */}
            <DialogDescription className="sr-only">Sent to the app administrators. Fields marked required must be filled.</DialogDescription>
            <div className="feedback-form">
              <fieldset className="feedback-field">
                <legend className="field-label">Category</legend>
                <RadioGroup value={category} onValueChange={v => { setCategory(v as Category); setFieldError('') }} className="feedback-categories" aria-label="Category">
                  {CATEGORIES.map(c => (
                    <label key={c.value} className={`feedback-category${category === c.value ? ' selected' : ''}`}>
                      <RadioGroupItem value={c.value} id={`fb-${c.value}`} />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </RadioGroup>
              </fieldset>
              <div className="feedback-field">
                <label className="field-label" htmlFor="fb-message">Message <b>Required</b></label>
                <Textarea id="fb-message" className="feedback-message" placeholder="What happened, or what would you like to see?" maxLength={4000} value={message} onChange={e => { setMessage(e.target.value); setFieldError('') }} />
              </div>
              <div className="feedback-field">
                <label className="field-label" htmlFor="fb-email">Contact email</label>
                <Input id="fb-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              {fieldError && <p className="field-error" role="alert">{fieldError}</p>}
              {status === 'error' && (
                <div className="feedback-error" role="alert">
                  <p>{detail}</p>
                  <Button variant="outline" size="sm" className="feedback-retry" onClick={submit}>
                    <RefreshCw size={14} /> Retry submission
                  </Button>
                </div>
              )}
            </div>
            <div className="dialog-actions feedback-form-actions">
              <DialogClose className="secondary-dialog-button">Cancel</DialogClose>
              <button className="onboarding-next feedback-submit" onClick={submit} disabled={status === 'sending'}>
                {status === 'sending' ? <><Loader2 size={15} className="spin" /> Sending…</> : <><Send size={15} /> Send</>}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
