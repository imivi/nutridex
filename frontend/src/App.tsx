import { useEffect } from 'react'
import { Route, Switch, Redirect } from 'wouter'
import { Navbar } from './components/Navbar'
import { HomePage } from './pages/HomePage'
import { DiaryPage } from './pages/DiaryPage'
import { StatsPage } from './pages/StatsPage'
import { FoodsPage } from './pages/FoodsPage'
import { WeightsPage } from './pages/WeightsPage'
import { SettingsPage } from './pages/SettingsPage'
import { AuthPage } from './pages/AuthPage'
import { useAuth } from './store/authStore'
import styles from './App.module.css'

function RootRoute() {
  const { user, isLoading } = useAuth()
  if (isLoading) return null
  return user ? <DiaryPage /> : <HomePage />
}

function App() {
  const { checkAuth } = useAuth()

  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  return (
    <div className={styles.container}>
      <Navbar />
      <main>
        <Switch>
          <Route path="/" component={RootRoute} />
          <Route path="/stats" component={StatsPage} />
          <Route path="/foods" component={FoodsPage} />
          <Route path="/weight" component={WeightsPage} />
          <Route path="/weights">
            <Redirect to="/weight" />
          </Route>
          <Route path="/settings" component={SettingsPage} />
          <Route path="/login" component={AuthPage} />
          <Route>
            <Redirect to="/" />
          </Route>
        </Switch>
      </main>
    </div>
  )
}

export default App