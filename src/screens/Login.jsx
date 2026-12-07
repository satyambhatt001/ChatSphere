import React, { useState, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AuthLayout from '../components/AuthLayout'
import { EmailField, PasswordField, ErrorNote } from '../components/AuthFields'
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
        axios.post('/auth/login', { email, password })
            .then(res => {
                localStorage.setItem('token', res.data.token)
                setUser(res.data.user)
                navigate('/')
            })
            .catch(err => setError(apiErrorMessage(err)))
            .finally(() => setIsSubmitting(false))
    }

    return (
        <AuthLayout title="Log in" subtitle="Pick up where your team left off.">
            <form onSubmit={submitHandler} className="space-y-5" noValidate>
                <EmailField value={email} onChange={setEmail} />
                <PasswordField value={password} onChange={setPassword} />
                <div className="-mt-2 text-right">
                    <Link to="/forgot-password" className="text-sm text-mist hover:text-ink">Forgot password?</Link>
                </div>

                <ErrorNote>{error}</ErrorNote>

                <button type="submit" disabled={isSubmitting || !email || !password} className="btn-ink w-full py-3 text-base">
                    {isSubmitting ? 'Logging in…' : 'Log in'}
                </button>
            </form>

            <p className="mt-8 text-sm text-mist">
                New to ChatSphere?{' '}
                <Link to="/register" className="font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">Create an account</Link>
            </p>
        </AuthLayout>
    )
}

export default Login
