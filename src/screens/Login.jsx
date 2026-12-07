import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import { apiErrorMessage } from '../utils/apiError'

const Login = () => {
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

        axios.post('/users/login', { email, password })
            .then((res) => {
                localStorage.setItem('token', res.data.token)
                setUser(res.data.user)
                navigate('/')
            })
            .catch((err) => {
                setError(apiErrorMessage(err, 'Wrong email or password.'))
            })
            .finally(() => setIsSubmitting(false))
    }

    return (
        <AuthLayout title="Log in" subtitle="Pick up where your team left off.">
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
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="field"
                    />
                </div>

                {error && (
                    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
                )}

                <button type="submit" disabled={isSubmitting} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Logging in…' : 'Log in'}
                </button>
            </form>

            <p className="mt-8 text-sm text-mist">
                New to ChatSphere?{' '}
                <Link to="/register" className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">
                    Create an account
                </Link>
            </p>
        </AuthLayout>
    )
}

export default Login
