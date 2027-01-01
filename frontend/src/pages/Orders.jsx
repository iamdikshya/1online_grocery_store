import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString('en-NP', { dateStyle: 'medium', timeStyle: 'short' })
}

function paymentMethodLabel(method) {
  return method === 'esewa' ? 'eSewa' : 'Cash on Delivery'
}

function StatusBadge({ children }) {
  return <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800">{children}</span>
}

function SignInMessage() {
  return <div className="rounded-2xl bg-white px-6 py-14 text-center">
    <h2 className="text-xl font-black text-slate-900">Sign in to view your orders</h2>
    <p className="mt-2 text-sm text-slate-500">Your order history is available only to you.</p>
    <Link to="/login?redirect=%2Forders" className="mt-5 inline-flex rounded-full bg-brand-600 px-6 py-3 font-bold text-white">Sign in</Link>
  </div>
}

export default function Orders() {
  const { user, loading: authLoading } = useAuth()
  const [result, setResult] = useState({ key: '', orders: [], error: '' })
  const [reload, setReload] = useState(0)
  const [busyOrderId, setBusyOrderId] = useState('')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const requestKey = `${user?.id || 'guest'}:${reload}`
  const { orders, error } = result
  const loading = authLoading || (Boolean(user) && result.key !== requestKey)

  useEffect(() => {
    if (authLoading || !user) return undefined

    let active = true
    api('/orders')
      .then((response) => {
        if (active) setResult({ key: requestKey, orders: response.data, error: '' })
      })
      .catch((requestError) => {
        if (active) setResult({ key: requestKey, orders: [], error: requestError.message })
      })
    return () => { active = false }
  }, [user, authLoading, requestKey])

  const cancelOrder = async (id) => {
    setBusyOrderId(id)
    setError('')
    try {
      const response = await api(`/orders/${id}/cancel`, { method: 'PATCH' })
      setOrders((current) => current.map((order) => order._id === id ? response.data : order))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyOrderId('')
    }
  }

  return <><Header /><main className="mx-auto min-h-[65vh] max-w-5xl px-4 py-10 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm font-bold uppercase tracking-wider text-brand-600">Your account</p><h1 className="mt-2 text-3xl font-black text-slate-950">My Orders</h1></div>
      <Link to="/shop" className="text-sm font-bold text-brand-700 hover:text-brand-900">Continue shopping</Link>
    </div>
    {params.get('created') && <p className="mt-5 rounded-xl bg-brand-50 p-4 text-sm font-semibold text-brand-800">Order {params.get('created')} was placed successfully.</p>}
    {error && <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700"><span>{error}</span><button onClick={() => setReload((value) => value + 1)} className="font-bold underline">Try again</button></div>}
    <div className="mt-7">
      {authLoading || loading
        ? <p role="status" className="rounded-2xl bg-white py-16 text-center text-slate-500">Loading your orders…</p>
        : !user
          ? <SignInMessage />
          : !error && orders.length === 0
            ? <div className="rounded-2xl bg-white py-16 text-center"><h2 className="text-xl font-black text-slate-900">No orders yet</h2><p className="mt-2 text-sm text-slate-500">Your grocery orders will appear here after checkout.</p><Link to="/shop" className="mt-5 inline-flex rounded-full bg-brand-600 px-6 py-3 font-bold text-white">Browse groceries</Link></div>
            : <div className="space-y-4">{orders.map((order) => <article key={order._id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">Order {order.orderNumber}</p><p className="mt-1 break-all text-xs text-slate-400">ID: {order._id}</p><p className="mt-2 text-sm text-slate-500">{formatDate(order.createdAt)}</p></div>
                <div className="flex flex-wrap gap-2"><StatusBadge>{order.status}</StatusBadge><StatusBadge>Payment: {order.paymentStatus}</StatusBadge></div>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <h2 className="text-sm font-bold text-slate-800">Items</h2>
                <ul className="mt-2 space-y-2">{order.items.map((item, index) => <li key={`${item.product?._id || item.name}-${index}`} className="flex flex-wrap justify-between gap-2 text-sm text-slate-600"><span>{item.name} <span className="text-slate-400">× {item.quantity}</span></span><span className="font-semibold text-slate-800">Rs. {(item.price * item.quantity).toLocaleString()}</span></li>)}</ul>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-sm"><span className="text-slate-500">{paymentMethodLabel(order.paymentMethod)}</span><span className="mx-2 text-slate-300">·</span><span className="font-black text-slate-950">Total Rs. {order.grandTotal?.toLocaleString()}</span></div>
                <div className="flex flex-wrap gap-3">
                  {['Pending', 'Confirmed'].includes(order.status) && order.paymentStatus !== 'Paid' && <button disabled={busyOrderId === order._id} onClick={() => cancelOrder(order._id)} className="rounded-full border border-red-200 px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50">{busyOrderId === order._id ? 'Cancelling…' : 'Cancel order'}</button>}
                  <button onClick={() => navigate(`/orders/${order._id}`)} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700">View details</button>
                </div>
              </div>
            </article>)}</div>}
    </div>
  </main><Footer /></>
}

export function OrderDetails() {
  const { user, loading: authLoading } = useAuth()
  const [result, setResult] = useState({ key: '', order: null, error: '' })
  const [reload, setReload] = useState(0)
  const { id: orderId } = useParams()
  const requestKey = `${user?.id || 'guest'}:${orderId}:${reload}`
  const { order, error } = result
  const loading = authLoading || (Boolean(user) && result.key !== requestKey)

  useEffect(() => {
    if (authLoading || !user) return undefined

    let active = true
    api(`/orders/${encodeURIComponent(orderId)}`)
      .then((response) => {
        if (active) setResult({ key: requestKey, order: response.data, error: '' })
      })
      .catch((requestError) => {
        if (active) setResult({ key: requestKey, order: null, error: requestError.message })
      })
    return () => { active = false }
  }, [orderId, user, authLoading, requestKey])

  return <><Header /><main className="mx-auto min-h-[65vh] max-w-4xl px-4 py-10 sm:px-6">
    <Link to="/orders" className="text-sm font-bold text-brand-700 hover:text-brand-900">← Back to My Orders</Link>
    <h1 className="mt-4 text-3xl font-black text-slate-950">Order details</h1>
    {authLoading || loading
      ? <p role="status" className="mt-7 rounded-2xl bg-white py-16 text-center text-slate-500">Loading order details…</p>
      : !user
        ? <div className="mt-7"><SignInMessage /></div>
        : error
          ? <div role="alert" className="mt-7 rounded-2xl bg-red-50 p-5 text-sm text-red-700"><p>{error}</p><div className="mt-4 flex gap-4"><button onClick={() => setReload((value) => value + 1)} className="font-bold underline">Try again</button><Link to="/orders" className="font-bold underline">Return to orders</Link></div></div>
          : order && <div className="mt-7 space-y-5">
            <section className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">Order {order.orderNumber}</p><p className="mt-1 break-all text-xs text-slate-400">ID: {order._id}</p><p className="mt-2 text-sm text-slate-500">Placed {new Date(order.createdAt).toLocaleString('en-NP', { dateStyle: 'long', timeStyle: 'short' })}</p></div><div className="flex flex-wrap gap-2"><StatusBadge>{order.status}</StatusBadge><StatusBadge>Payment: {order.paymentStatus}</StatusBadge></div></div>
              <h2 className="mt-6 font-black text-slate-900">Products</h2>
              <ul className="mt-3 divide-y divide-slate-100">{order.items.map((item, index) => <li key={`${item.product?._id || item.name}-${index}`} className="flex items-center gap-3 py-3">{item.product?.image && <img src={item.product.image} alt="" className="h-14 w-14 rounded-lg object-cover" />}<div className="min-w-0 flex-1"><p className="font-bold text-slate-800">{item.name}</p><p className="text-sm text-slate-500">Rs. {item.price.toLocaleString()} × {item.quantity}</p></div><p className="shrink-0 font-bold text-slate-900">Rs. {(item.price * item.quantity).toLocaleString()}</p></li>)}</ul>
              <dl className="ml-auto mt-4 max-w-sm space-y-2 border-t border-slate-100 pt-4 text-sm"><div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>Rs. {order.subtotal?.toLocaleString()}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>Rs. {order.deliveryCharge?.toLocaleString()}</dd></div>{order.discount > 0 && <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd>− Rs. {order.discount.toLocaleString()}</dd></div>}<div className="flex justify-between border-t border-slate-100 pt-3 text-base font-black"><dt>Total</dt><dd>Rs. {order.grandTotal?.toLocaleString()}</dd></div></dl>
            </section>
            <section className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-7"><h2 className="font-black text-slate-900">Delivery address</h2><address className="mt-3 space-y-1 text-sm not-italic leading-6 text-slate-600"><p className="font-semibold text-slate-800">{order.deliveryAddress.fullName}</p><p>{order.deliveryAddress.address}</p><p>{[order.deliveryAddress.area, order.deliveryAddress.city].filter(Boolean).join(', ')}</p><p>{order.deliveryAddress.phone}</p><p>{order.deliveryAddress.email}</p>{order.deliveryAddress.instructions && <p className="pt-2"><span className="font-semibold text-slate-800">Instructions: </span>{order.deliveryAddress.instructions}</p>}</address></section>
            <section className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-7"><h2 className="font-black text-slate-900">Payment</h2><p className="mt-2 text-sm text-slate-600">{paymentMethodLabel(order.paymentMethod)} · {order.paymentStatus}</p></section>
          </div>}
  </main><Footer /></>
}
