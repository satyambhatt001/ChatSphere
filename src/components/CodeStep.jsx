import React, { useState } from 'react'
import axios from '../config/axios'
import { OtpInput, ResendButton, ErrorNote } from './AuthFields'
import { apiErrorMessage } from '../utils/apiError'

// Second step of every auth flow: enter the code we sent.
// `onSubmit(code)` returns a promise; `children` adds fields (e.g. new password).
const CodeStep = ({ challenge, setChallenge, onSubmit, onBack, submitLabel = 'Confirm', canSubmit = true, children }) => {
    const [ code, setCode ] = useState('')
    const [ error, setError ] = useState('')
    const [ notice, setNotice ] = useState('')
    const [ isBusy, setIsBusy ] = useState(false)

    async function submit(value = code) {
        if (value.length !== 6 || !canSubmit || isBusy) return
        setError('')
        setIsBusy(true)
        try {
            await onSubmit(value)
        } catch (err) {
            setError(apiErrorMessage(err))
            if (err.response?.status === 410 || err.response?.status === 429) setCode('')
        } finally {
            setIsBusy(false)
        }
    }

    async function resend() {
        setError('')
        setNotice('')
        try {
            const res = await axios.post('/auth/resend', { challengeId: challenge.challengeId })
            setChallenge(res.data)
            setCode('')
            setNotice('New code sent.')
        } catch (err) {
            setError(apiErrorMessage(err))
        }
    }

    const where = challenge.channel === 'sms' ? 'by SMS to' : 'to'

    return (
        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-5" noValidate>
            <p className="text-ink">
                We sent a 6-digit code {where} <span className="font-semibold">{challenge.destination}</span>.
            </p>

            <OtpInput value={code} onChange={setCode} disabled={isBusy} onComplete={(v) => !children && submit(v)} />

            {children}

            <ErrorNote>{error}</ErrorNote>
            {notice && !error && <p role="status" className="text-sm text-emerald-700">{notice}</p>}

            <button type="submit" disabled={isBusy || code.length !== 6 || !canSubmit} className="btn-ink w-full py-3 text-base">
                {isBusy ? 'Checking…' : submitLabel}
            </button>

            <div className="flex items-center justify-between">
                <ResendButton seconds={challenge.resendIn ?? 30} onResend={resend} />
                <button type="button" onClick={onBack} className="text-sm text-mist hover:text-ink">
                    {challenge.channel === 'sms' ? 'Wrong number?' : 'Wrong email?'}
                </button>
            </div>
        </form>
    )
}

export default CodeStep
