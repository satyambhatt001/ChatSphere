import React, { useContext, useEffect } from "react";
import { UserContext } from '../context/user.context'
import { useNavigate } from "react-router-dom";

const UserAuth = ({ children }) => {
    const { user } = useContext(UserContext)
    const token = localStorage.getItem('token')
    const navigate = useNavigate()
    const isLoggedIn = Boolean(user && token)

    useEffect(() => {
        if (!isLoggedIn) {
            navigate('/login')
        }
    }, [ isLoggedIn, navigate ])

    if (!isLoggedIn) {
        return <div>Loading..</div>
    }

    return <>{children}</>
}

export default UserAuth
