import { create } from 'zustand'
import type { User } from '../types'
import { api } from '../api'

interface AuthState {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  login: (
    userDataOrUsername: User | string,
    password?: string,
    userData?: User
  ) => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<User | null>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  login: (userDataOrUsername, _password, userData) => {
    const user =
      typeof userDataOrUsername === 'object' && userDataOrUsername !== null
        ? userDataOrUsername
        : (userData ?? null)
    set({ user })
  },
  logout: async () => {
    try {
      await api.post('/users/logout')
    } catch {
      // Ignore network errors on logout
    }
    set({ user: null })
  },
  checkAuth: async () => {
    try {
      const res = await api.get<User>('/users/me')
      set({ user: res.data, isLoading: false })
      return res.data
    } catch {
      set({ user: null, isLoading: false })
      return null
    }
  },
}))

// Convenient alias for backwards-compatibility with existing imports
export const useAuth = useAuthStore
