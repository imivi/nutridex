import axios from 'axios'

// In-memory credential storage as specified in project outline
let inMemoryCredentials: { username: string; password: string } | null = null

export const setCredentials = (username: string, password: string) => {
  inMemoryCredentials = { username, password }
}

export const clearCredentials = () => {
  inMemoryCredentials = null
}

export const getStoredCredentials = () => {
  return inMemoryCredentials
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Automatically attach HTTP Basic auth headers to every outgoing request
api.interceptors.request.use((config) => {
  if (inMemoryCredentials) {
    const token = btoa(`${inMemoryCredentials.username}:${inMemoryCredentials.password}`)
    config.headers.Authorization = `Basic ${token}`
  }
  return config
})

