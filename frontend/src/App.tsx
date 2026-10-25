import { Route, Switch, Redirect } from 'wouter'
import { Navbar } from './components/Navbar'
import { DiaryPage } from './pages/DiaryPage'
import { FoodsPage } from './pages/FoodsPage'
import { AuthPage } from './pages/AuthPage'
import styles from './App.module.css'

function App() {
  return (
    <div className={styles.container}>
      <Navbar />
      <main>
        <Switch>
          <Route path="/" component={DiaryPage} />
          <Route path="/foods" component={FoodsPage} />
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