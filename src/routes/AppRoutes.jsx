import React from "react";
import { Route, BrowserRouter, Routes } from "react-router-dom";
import Login from '../screens/Login'
import Register from "../screens/Register";
import ForgotPassword from "../screens/ForgotPassword";
import Account from "../screens/Account";
import Home from "../screens/Home"
import Chats from "../screens/Chats";
import Project from "../screens/Project"; 
import UserAuth from "../auth/UserAuth";

const AppRoutes = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<UserAuth><Chats/></UserAuth>} />
        <Route path="/projects" element={<UserAuth><Home/></UserAuth>} />
        <Route path="/account" element={<UserAuth><Account/></UserAuth>} />
        <Route path="/login" element={<Login/>} />
        <Route path="/register" element={<Register/>} />
        <Route path="/forgot-password" element={<ForgotPassword/>} />
        <Route path="/project" element={<UserAuth><Project/></UserAuth>} />
      </Routes>
    </BrowserRouter>
  );
};

export default AppRoutes;
