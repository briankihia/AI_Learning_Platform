import React, { createContext, useState, useEffect, useContext } from "react";
import { api } from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [workspaceName, setWorkspaceName] = useState("");

  const fetchUserProfile = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const profile = await api.auth.getMe();
      setUser(profile);
      
      // If user belongs to a workspace, load the workspace details to show its name in UI
      if (profile.workspace_id) {
        try {
          const workspaces = await api.workspaces.list().catch(() => []);
          // Since SuperAdmin lists all workspaces, or for others we can filter
          // In a multi-tenant setup, let's find the matching workspace
          const match = workspaces.find(w => w.id === profile.workspace_id);
          if (match) {
            setWorkspaceName(match.name);
          } else {
            setWorkspaceName("Active Workspace");
          }
        } catch (err) {
          setWorkspaceName("Active Workspace");
        }
      } else {
        setWorkspaceName("");
      }
    } catch (err) {
      console.error("Session verification failed: ", err);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const data = await api.auth.login(email, password);
      localStorage.setItem("token", data.access_token);
      await fetchUserProfile();
      return data.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const register = async (email, password, role, workspaceId) => {
    setLoading(true);
    try {
      const newUser = await api.auth.register(email, password, role, workspaceId);
      setLoading(false);
      return newUser;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
    setWorkspaceName("");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        workspaceName,
        login,
        register,
        logout,
        refreshProfile: fetchUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
