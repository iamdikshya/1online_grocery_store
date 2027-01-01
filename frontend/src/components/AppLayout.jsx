import { useCart } from '../context/useCart'

export default function AppLayout({ children }) {
  const { error } = useCart()
  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      {error && <div role="alert" className="bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-700">{error}</div>}
      {children}
    </div>
  )
}
