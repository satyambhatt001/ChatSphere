import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import CodeStep from '../components/CodeStep'
import { EmailField, PasswordField, ErrorNote } from '../components/AuthFields'
import { apiErrorMessage } from '../utils/apiError'

const ForgotPassword = () => {
    const [ email, setEmail ] = useState('')
    const [ newPassword, setNewPassword ] = useState('')
    const [ error, setError ] = useState('')
    const [ isSubmitting, setIsSubmitting ] = useState(false)
    const [ challenge, setChallenge ] = useState(null)

    const { setUser } = useContext(UserContext)
    const navigate = useNavigate()

    function requestCode(e) {
        e.preventDefault()
        setError('')
        setIsSubmitting(true)
        axios.post('/auth/forgot', { email })
            .then(res => setChallenge(res.data))
            .catch(err => setError(apiErrorMessage(err)))
            .finally(() => setIsSubmitting(false))
    }

    async function reset(code) {
        const res = await axios.post('/auth/reset', { challengeId: challenge.challengeId, code, password: newPassword })
        localStorage.setItem('token', res.data.token)
        setUser(res.data.user)
        navigate('/')
    }

    if (challenge) {
        return (
            <AuthLayout title="Set a new password" subtitle="If an account uses this email, a code is on its way.">
                <CodeStep
                    challenge={challenge}
                    setChallenge={setChallenge}
                    onSubmit={reset}
                    onBack={() => setChallenge(null)}
                    submitLabel="Save password and log in"
                    canSubmit={newPassword.length >= 8}>
                    <PasswordField id="new-password" label="New password" value={newPassword} onChange={setNewPassword} isNew />
                </CodeStep>
            </AuthLayout>
        )
    }

    return (
        <AuthLayout title="Reset your password" subtitle="We’ll email a code to the address on your account.">
            <form onSubmit={requestCode} className="space-y-5" noValidate>
                <EmailField value={email} onChange={setEmail} autoFocus />
                <ErrorNote>{error}</ErrorNote>
                <button type="submit" disabled={isSubmitting || !email} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Sending code…' : 'Send code'}
                </button>
            </form>
            <p className="mt-8 text-sm text-mist">
                Remembered it?{' '}
                <Link to="/login" className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">Back to log in</Link>
            </p>
        </AuthLayout>
    )
}

export default ForgotPassword
