import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import { apiErrorMessage } from '../utils/apiError'

const Register = () => {
    const [ email, setEmail ] = useState('')
    const [ password, setPassword ] = useState('')
    const [ error, setError ] = useState('')
    const [ isSubmitting, setIsSubmitting ] = useState(false)

    const { setUser } = useContext(UserContext)
    const navigate = useNavigate()

    function submitHandler(e) {
        e.preventDefault()
        setError('')
        setIsSubmitting(true)

        axios.post('/users/register', { email, password })
            .then((res) => {
                localStorage.setItem('token', res.data.token)
                setUser(res.data.user)
                navigate('/')
            })
            .catch((err) => {
                setError(apiErrorMessage(err, 'Couldn’t create your account. Please try again.'))
            })
            .finally(() => setIsSubmitting(false))
    }

    return (
        <AuthLayout title="Create your account" subtitle="Start a project, invite your team, and chat with @ai.">
            <form onSubmit={submitHandler} className="space-y-5" noValidate>
                <div>
                    <label className="label" htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="field"
                        placeholder="you@example.com"
                    />
                </div>
                <div>
                    <label className="label" htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="field"
                        aria-describedby="password-hint"
                    />
                    <p id="password-hint" className="mt-1.5 text-xs text-mist">At least 6 characters.</p>
                </div>

                {error && (
                    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
                )}

                <button type="submit" disabled={isSubmitting} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Creating account…' : 'Create account'}
                </button>
            </form>

            <p className="mt-8 text-sm text-mist">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">
                    Log in
                </Link>
            </p>
        </AuthLayout>
    )
}

export default Register
