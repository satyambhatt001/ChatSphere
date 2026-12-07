// Turn the different error shapes the API returns into one readable sentence.
export function apiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
    if (!err?.response) return 'Can’t reach the server. Check that ChatSphere is running.'
    const data = err.response.data
    if (typeof data === 'string' && data) {
        if (data.includes('E11000') && data.includes('email')) return 'An account with this email already exists. Log in instead.'
        return data
    }
    if (typeof data?.errors === 'string') return data.errors
    if (Array.isArray(data?.errors) && data.errors[ 0 ]?.msg) return data.errors[ 0 ].msg
    return data?.error || data?.message || fallback
}
