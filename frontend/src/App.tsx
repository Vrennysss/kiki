import { useEffect } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { RequireAuth } from './components/RequireAuth'
import { AcceptInvite } from './pages/AcceptInvite'
import { Admin } from './pages/Admin'
import { Calendar } from './pages/Calendar'
import { Birthdays } from './pages/Birthdays'
import { CalendarManage } from './pages/CalendarManage'
import { ListDetail } from './pages/ListDetail'
import { Lists } from './pages/Lists'
import { Login } from './pages/Login'
import { Notes } from './pages/Notes'
import { PublicNote } from './pages/PublicNote'
import { PublicWishlist } from './pages/PublicWishlist'
import { ResetPassword } from './pages/ResetPassword'
import { Settings } from './pages/Settings'
import { Today } from './pages/Today'
import { Vault } from './pages/Vault'
import { ZoneDetail } from './pages/ZoneDetail'
import { WishlistDetail } from './pages/WishlistDetail'
import { Wishlists } from './pages/Wishlists'
import { useAuth } from './store/auth'

function NotFound() {
  return (
    <div className="auth">
      <div className="auth-card panel">
        <h1>Такой страницы нет</h1>
        <p className="sub">Возможно, ссылка устарела.</p>
        <div className="fbtns">
          <Link className="btn block" to="/">
            На главную
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const init = useAuth((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/invite/:token" element={<AcceptInvite />} />
        <Route path="/w/:token" element={<PublicWishlist />} />
        <Route path="/n/:token" element={<PublicNote />} />
        <Route path="/reset/:token" element={<ResetPassword />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<Today />} />
            <Route path="lists" element={<Lists />} />
            <Route path="lists/:id" element={<ListDetail />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="birthdays" element={<Birthdays />} />
            <Route path="calendar/:id" element={<CalendarManage />} />
            <Route path="notes" element={<Notes />} />
            <Route path="wishlists" element={<Wishlists />} />
            <Route path="wishlists/:id" element={<WishlistDetail />} />
            <Route path="vault" element={<Vault />} />
            <Route path="vault/zones/:id" element={<ZoneDetail />} />
            <Route path="settings" element={<Settings />} />
            <Route path="admin" element={<Admin />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
