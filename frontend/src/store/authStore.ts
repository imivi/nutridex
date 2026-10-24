import { create } from 'zustand'
import type { User } from '../types'
import { setCredentials, clearCredentials } from '../api'

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
  login: (username: string, password: string, userData: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  login: (username, password, userData) => {
    setCredentials(username, password)
    set({ user: userData })
  },
  logout: () => {
    clearCredentials()
    set({ user: null })
  },
}))

// Convenient alias for backwards-compatibility with existing imports
export const useAuth = useAuthStore

