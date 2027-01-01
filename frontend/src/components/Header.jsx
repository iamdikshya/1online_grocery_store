import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Leaf, Menu, Search, ShoppingBag, User, X } from 'lucide-react'
import { useCart } from '../context/useCart'
import { useAuth } from '../context/useAuth'

export default function Header() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const { count } = useCart()
  const { user, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')

  const submitSearch = (event) => {
    event.preventDefault()
    navigate(`/shop?search=${encodeURIComponent(search.trim())}`)
  }

  const navClass = ({ isActive }) => `text-sm font-medium transition ${isActive ? 'text-brand-700' : 'text-slate-600 hover:text-brand-700'}`

  return <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur">
    <div className="bg-brand-900 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 text-xs sm:px-6">
        <span>Free delivery on orders above Rs. 1,499</span>
        <span className="hidden sm:block">Call us: +977 9800000000</span>
      </div>
    </div>
    <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-4 sm:px-6">
      <Link to="/" className="flex shrink-0 items-center gap-2 text-xl font-black text-brand-700">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white"><Leaf size={22} /></span>
        FreshBasket
      </Link>
      <nav className="hidden items-center gap-7 lg:flex">
        <NavLink to="/" className={navClass}>Home</NavLink>
        <NavLink to="/shop" className={navClass}>Shop</NavLink>
        <NavLink to="/shop" className={navClass}>Categories</NavLink>
        <NavLink to="/about" className={navClass}>About</NavLink>
        <NavLink to="/contact" className={navClass}>Contact</NavLink>
      </nav>
      <form onSubmit={submitSearch} className="ml-auto hidden w-full max-w-xs items-center rounded-full border border-slate-200 bg-slate-50 px-4 md:flex">
        <Search size={18} className="text-slate-400" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search groceries..." className="w-full bg-transparent px-3 py-2.5 text-sm outline-none" />
      </form>
      <Link to="/cart" className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-700 hover:border-brand-500 hover:text-brand-700">
        <ShoppingBag size={20} /><span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">{count}</span>
      </Link>
      {user
        ? <div className="hidden items-center gap-3 sm:flex"><Link to="/orders" className="text-sm font-semibold text-slate-700 hover:text-brand-700">My Orders</Link><button onClick={async () => { try { await logout(); navigate('/') } catch (error) { setLogoutError(error.message) } }} className="text-sm font-semibold text-slate-500 hover:text-brand-700">Logout</button></div>
        : <Link to="/login" className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200 px-3 text-sm font-semibold text-slate-700 sm:flex"><User size={18} /> Login</Link>}
      <button onClick={() => setOpen(!open)} className="grid h-10 w-10 place-items-center rounded-full border lg:hidden" aria-label="Toggle menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
    </div>
    {open && <nav className="border-t border-slate-100 px-4 py-4 lg:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-4">
        <NavLink to="/" onClick={() => setOpen(false)}>Home</NavLink>
        <NavLink to="/shop" onClick={() => setOpen(false)}>Shop</NavLink>
        <NavLink to="/about" onClick={() => setOpen(false)}>About</NavLink>
        <NavLink to="/contact" onClick={() => setOpen(false)}>Contact</NavLink>
        <NavLink to="/orders" onClick={() => setOpen(false)}>My Orders</NavLink>
        {user
          ? <button onClick={async () => { try { await logout(); setOpen(false); navigate('/') } catch (error) { setLogoutError(error.message) } }} className="text-left text-slate-600">Logout</button>
          : <NavLink to="/login" onClick={() => setOpen(false)}>Login</NavLink>}
      </div>
    </nav>}
    {logoutError && <p role="alert" className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">{logoutError}</p>}
  </header>
}
