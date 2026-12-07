import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import CodeStep from '../components/CodeStep'
import { IdentifierField, PasswordField, ErrorNote } from '../components/AuthFields'
import { apiErrorMessage } from '../utils/apiError'

const linkClass = 'font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep'

const Login = () => {
    const [ method, setMethod ] = useState('email')
    const [ identifier, setIdentifier ] = useState('')
    const [ password, setPassword ] = useState('')
    const [ error, setError ] = useState('')
    const [ isSubmitting, setIsSubmitting ] = useState(false)
    const [ challenge, setChallenge ] = useState(null)

    const { setUser } = useContext(UserContext)
    const navigate = useNavigate()

    function switchMethod(m) {
        setMethod(m)
        setIdentifier('')
        setError('')
    }

    function submitDetails(e) {
        e.preventDefault()
        setError('')
        setIsSubmitting(true)
        axios.post('/auth/login', { channel: method, identifier, password })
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
            <AuthLayout title="Enter your code" subtitle="This keeps your account safe even if someone knows your password.">
                <CodeStep
                    challenge={challenge}
                    setChallenge={setChallenge}
                    onSubmit={verify}
                    onBack={() => { setChallenge(null); setPassword('') }}
                    submitLabel="Log in"
                />
            </AuthLayout>
        )
    }

    return (
        <AuthLayout title="Log in" subtitle="Pick up where your team left off.">
            <form onSubmit={submitDetails} className="space-y-5" noValidate>
                <IdentifierField method={method} onMethodChange={switchMethod} value={identifier} onChange={setIdentifier} />
                <PasswordField value={password} onChange={setPassword} />
                <div className="-mt-2 text-right">
                    <Link to="/forgot-password" className="text-sm text-mist hover:text-ink">Forgot password?</Link>
                </div>

                <ErrorNote>{error}</ErrorNote>

                <button type="submit" disabled={isSubmitting || !identifier || !password} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Sending code…' : 'Continue'}
                </button>
                <p className="text-center text-xs text-mist">We’ll send a one-time code to confirm it’s you.</p>
            </form>

            <p className="mt-8 text-sm text-mist">
                New to ChatSphere? <Link to="/register" className={linkClass}>Create an account</Link>
            </p>
        </AuthLayout>
    )
}

export default Login
