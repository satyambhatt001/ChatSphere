import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import CodeStep from '../components/CodeStep'
import { IdentifierField, PasswordField, ErrorNote } from '../components/AuthFields'
import { apiErrorMessage } from '../utils/apiError'

const Register = () => {
    const [ name, setName ] = useState('')
    const [ method, setMethod ] = useState('email')
    const [ identifier, setIdentifier ] = useState('')
    const [ password, setPassword ] = useState('')
    const [ error, setError ] = useState('')
    const [ isSubmitting, setIsSubmitting ] = useState(false)
    const [ challenge, setChallenge ] = useState(null)

    const { setUser } = useContext(UserContext)
    const navigate = useNavigate()

    function submitDetails(e) {
        e.preventDefault()
        setError('')
        setIsSubmitting(true)
        axios.post('/auth/register', { name, channel: method, identifier, password })
            .then(res => setChallenge(res.data))
            .catch(err => setError(apiErrorMessage(err)))
            .finally(() => setIsSubmitting(false))
    }

    async function verify(code) {
        const res = await axios.post('/auth/verify', { challengeId: challenge.challengeId, code })
        localStorage.setItem('token', res.data.token)
        setUser(res.data.user)
        navigate('/')
    }

    if (challenge) {
        return (
            <AuthLayout title="Confirm it’s you" subtitle="Enter the code to finish creating your account.">
                <CodeStep
                    challenge={challenge}
                    setChallenge={setChallenge}
                    onSubmit={verify}
                    onBack={() => setChallenge(null)}
                    submitLabel="Create account"
                />
            </AuthLayout>
        )
    }

    return (
        <AuthLayout title="Create your account" subtitle="Sign up with your email or phone number.">
            <form onSubmit={submitDetails} className="space-y-5" noValidate>
                <div>
                    <label className="label" htmlFor="name">Your name</label>
                    <input id="name" autoComplete="name" required maxLength={40}
                        value={name} onChange={(e) => setName(e.target.value)}
                        className="field" placeholder="How others will see you" />
                </div>
                <IdentifierField method={method} onMethodChange={(m) => { setMethod(m); setIdentifier('') }} value={identifier} onChange={setIdentifier} />
                <PasswordField value={password} onChange={setPassword} isNew />

                <ErrorNote>{error}</ErrorNote>

                <button type="submit" disabled={isSubmitting || !name.trim() || !identifier || !password} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Sending code…' : 'Continue'}
                </button>
                <p className="text-center text-xs text-mist">
                    We’ll send a one-time code to your {method === 'phone' ? 'phone' : 'email'} to confirm it’s yours.
                </p>
            </form>

            <p className="mt-8 text-sm text-mist">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">Log in</Link>
            </p>
        </AuthLayout>
    )
}

export default Register
