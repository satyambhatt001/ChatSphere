import React, { useEffect, useRef, useState } from 'react'

// ---------- Email / Phone switch + input ----------
export const IdentifierField = ({ method, onMethodChange, value, onChange, autoFocus = false }) => {
    const isPhone = method === 'phone'
    return (
        <div>
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-sky-deep p-1" role="tablist" aria-label="Use email or phone">
                {[ [ 'email', 'Email', 'ri-mail-line' ], [ 'phone', 'Phone', 'ri-smartphone-line' ] ].map(([ key, label, icon ]) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={method === key}
                        onClick={() => onMethodChange(key)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${method === key ? 'bg-paper text-ink shadow-sm' : 'text-mist hover:text-ink'}`}>
                        <i className={icon} aria-hidden="true"></i>
                        {label}
                    </button>
                ))}
            </div>
            <label className="label" htmlFor="identifier">{isPhone ? 'Phone number' : 'Email'}</label>
            <input
                id="identifier"
                key={method}
                type={isPhone ? 'tel' : 'email'}
                inputMode={isPhone ? 'tel' : 'email'}
                autoComplete={isPhone ? 'tel' : 'email'}
                autoFocus={autoFocus}
                required
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="field"
                placeholder={isPhone ? '98765 43210' : 'you@example.com'}
                aria-describedby={isPhone ? 'phone-hint' : undefined}
            />
            {isPhone && (
                <p id="phone-hint" className="mt-1.5 text-xs text-mist">Indian numbers work without +91. For other countries, start with + and the country code.</p>
            )}
        </div>
    )
}

// ---------- 6-digit code boxes (typing, paste and SMS autofill) ----------
export const OtpInput = ({ value, onChange, disabled = false, onComplete }) => {
    const refs = useRef([])
    const digits = Array.from({ length: 6 }, (_, i) => value[ i ] || '')

    useEffect(() => { refs.current[ 0 ]?.focus() }, [])

    function setAt(index, chars) {
        const next = digits.slice()
        let i = index
        for (const ch of chars.replace(/\D/g, '')) {
            if (i > 5) break
            next[ i++ ] = ch
        }
        const joined = next.join('').slice(0, 6)
        onChange(joined)
        refs.current[ Math.min(i, 5) ]?.focus()
        if (joined.length === 6 && !next.includes('')) onComplete?.(joined)
    }

    return (
        <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
            {digits.map((d, i) => (
                <input
                    key={i}
                    ref={el => (refs.current[ i ] = el)}
                    value={d}
                    disabled={disabled}
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Digit ${i + 1}`}
                    maxLength={i === 0 ? 6 : 1}
                    onChange={(e) => {
                        const v = e.target.value
                        if (!v) {
                            const next = digits.slice(); next[ i ] = ''
                            onChange(next.join(''))
                        } else setAt(i, v.length > 1 ? v : v.slice(-1))
                    }}
                    onPaste={(e) => { e.preventDefault(); setAt(i, e.clipboardData.getData('text')) }}
                    onKeyDown={(e) => {
                        if (e.key === 'Backspace' && !digits[ i ] && i > 0) refs.current[ i - 1 ]?.focus()
                        if (e.key === 'ArrowLeft' && i > 0) refs.current[ i - 1 ]?.focus()
                        if (e.key === 'ArrowRight' && i < 5) refs.current[ i + 1 ]?.focus()
                    }}
                    className="h-14 w-full min-w-0 rounded-xl border border-line bg-paper text-center font-display text-2xl font-bold text-ink transition-colors focus:border-ink focus:outline-none disabled:opacity-60"
                />
            ))}
        </div>
    )
}

// ---------- Resend with a countdown ----------
export const ResendButton = ({ seconds, onResend }) => {
    const [ left, setLeft ] = useState(seconds)
    useEffect(() => setLeft(seconds), [ seconds ])
    useEffect(() => {
        if (left <= 0) return
        const t = setTimeout(() => setLeft(l => l - 1), 1000)
        return () => clearTimeout(t)
    }, [ left ])

    return left > 0 ? (
        <span className="text-sm text-mist">Send a new code in {left}s</span>
    ) : (
        <button type="button" onClick={onResend} className="text-sm font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">
            Send a new code
        </button>
    )
}

export const PasswordField = ({ id = 'password', label = 'Password', value, onChange, isNew = false }) => {
    const [ show, setShow ] = useState(false)
    return (
        <div>
            <label className="label" htmlFor={id}>{label}</label>
            <div className="relative">
                <input
                    id={id}
                    type={show ? 'text' : 'password'}
                    autoComplete={isNew ? 'new-password' : 'current-password'}
                    required
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="field pr-12"
                    aria-describedby={isNew ? `${id}-hint` : undefined}
                />
                <button type="button" onClick={() => setShow(s => !s)}
                    className="absolute inset-y-0 right-0 px-4 text-mist hover:text-ink"
                    aria-label={show ? 'Hide password' : 'Show password'}>
                    <i className={show ? 'ri-eye-off-line' : 'ri-eye-line'} aria-hidden="true"></i>
                </button>
            </div>
            {isNew && <p id={`${id}-hint`} className="mt-1.5 text-xs text-mist">At least 8 characters, with letters and numbers.</p>}
        </div>
    )
}

export const ErrorNote = ({ children }) => children ? (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{children}</p>
) : null
