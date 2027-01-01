import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import { api } from '../services/api'

export function About() {
  return <><Header /><main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-16 sm:px-6"><p className="text-sm font-bold uppercase tracking-wider text-brand-600">Our story</p><h1 className="mt-3 text-4xl font-black text-slate-950">Fresh food, thoughtfully delivered.</h1><p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">FreshBasket connects families with trusted growers and suppliers to make everyday grocery shopping simpler, fresher, and more reliable.</p><div className="mt-10 grid gap-5 md:grid-cols-3"><div className="rounded-2xl bg-brand-50 p-6"><h2 className="font-black">Fresh daily</h2><p className="mt-2 text-sm text-slate-600">Carefully sourced produce and essentials.</p></div><div className="rounded-2xl bg-orange-50 p-6"><h2 className="font-black">Fair prices</h2><p className="mt-2 text-sm text-slate-600">Great value without compromising quality.</p></div><div className="rounded-2xl bg-sky-50 p-6"><h2 className="font-black">Reliable delivery</h2><p className="mt-2 text-sm text-slate-600">Convenient service across Kathmandu.</p></div></div></main><Footer /></>
}

export function Contact() {
  return <><Header /><main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-16 sm:px-6"><h1 className="text-4xl font-black text-slate-950">Contact us</h1><p className="mt-3 text-slate-600">Questions or delivery support? Send us a message.</p><form onSubmit={(event) => event.preventDefault()} className="mt-8 grid gap-4 rounded-3xl border border-slate-100 bg-white p-6"><input required placeholder="Your name" className="rounded-xl border border-slate-200 px-4 py-3" /><input required type="email" placeholder="Email address" className="rounded-xl border border-slate-200 px-4 py-3" /><textarea required rows="5" placeholder="How can we help?" className="rounded-xl border border-slate-200 px-4 py-3" /><button className="rounded-full bg-brand-600 px-6 py-3 font-bold text-white">Send message</button><p className="text-xs text-slate-500">Contact form delivery will be connected in a later stage.</p></form></main><Footer /></>
}

export function Login() {
  const { user, loading, login, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!loading && user) navigate(params.get('redirect') || '/orders', { replace: true })
  }, [loading, user, navigate, params])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    if (creatingAccount && values.password !== values.confirmPassword) {
      setError('Passwords do not match')
      setBusy(false)
      return
    }
    try {
      if (creatingAccount) {
        await register({ fullName: values.fullName, email: values.email, phone: values.phone, password: values.password })
      } else {
        await login({ email: values.email, password: values.password })
      }
      navigate(params.get('redirect') || '/orders', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return <><Header /><main className="mx-auto grid min-h-[65vh] max-w-md items-center px-4 py-12"><form onSubmit={submit} className="rounded-3xl border border-slate-100 bg-white p-7 shadow-xl shadow-slate-200/50"><h1 className="text-3xl font-black text-slate-950">{creatingAccount ? 'Create account' : 'Welcome back'}</h1><p className="mt-2 text-sm text-slate-500">{creatingAccount ? 'Join FreshBasket to place and track orders.' : 'Login to manage your orders.'}</p>{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="mt-6 space-y-4">{creatingAccount && <><input name="fullName" required maxLength="100" placeholder="Full name" autoComplete="name" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="phone" required maxLength="30" placeholder="Phone number" autoComplete="tel" className="w-full rounded-xl border border-slate-200 px-4 py-3" /></>}<input name="email" type="email" required autoComplete="email" placeholder="Email address" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="password" type="password" minLength="8" maxLength="72" required autoComplete={creatingAccount ? 'new-password' : 'current-password'} placeholder="Password (minimum 8 characters)" className="w-full rounded-xl border border-slate-200 px-4 py-3" />{creatingAccount && <input name="confirmPassword" type="password" minLength="8" maxLength="72" required autoComplete="new-password" placeholder="Confirm password" className="w-full rounded-xl border border-slate-200 px-4 py-3" />}</div><button disabled={busy} className="mt-5 w-full rounded-full bg-brand-600 py-3.5 font-bold text-white disabled:opacity-60">{busy ? 'Please wait…' : creatingAccount ? 'Create account' : 'Login'}</button><p className="mt-5 text-center text-sm text-slate-500">{creatingAccount ? 'Already registered?' : 'New customer?'} <button type="button" onClick={() => { setCreatingAccount(!creatingAccount); setError('') }} className="font-bold text-brand-700">{creatingAccount ? 'Login' : 'Create account'}</button></p></form></main><Footer /></>
}

export function Checkout() {
  const { user, loading: authLoading } = useAuth()
  const { items, subtotal, clearCart } = useCart()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [paymentForm, setPaymentForm] = useState(null)
  const delivery = subtotal >= 1499 || subtotal === 0 ? 0 : 100

  useEffect(() => {
    if (!authLoading && !user) navigate('/login?redirect=%2Fcheckout', { replace: true })
  }, [user, authLoading, navigate])

  useEffect(() => {
    if (!paymentForm) return
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = paymentForm.action
    for (const [name, value] of Object.entries(paymentForm.fields)) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = value
      form.appendChild(input)
    }
    document.body.appendChild(form)
    form.submit()
  }, [paymentForm])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const deliveryAddress = Object.fromEntries(['fullName', 'phone', 'email', 'address', 'city', 'area', 'instructions'].map((key) => [key, form.get(key)]))
    try {
      const response = await api('/orders', {
        method: 'POST',
        body: { deliveryAddress, paymentMethod: form.get('paymentMethod') },
      })
      if (response.data.payment) {
        setPaymentForm(response.data.payment)
      } else {
        await clearCart()
        navigate(`/orders?created=${encodeURIComponent(response.data.order.orderNumber)}`)
      }
    } catch (requestError) {
      setError(requestError.message)
      setBusy(false)
    }
  }

  return <><Header /><main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-10 sm:px-6"><h1 className="text-3xl font-black">Checkout</h1>{!items.length ? <div className="mt-6 rounded-2xl bg-white p-6 text-slate-600">Your cart is empty. <button onClick={() => navigate('/shop')} className="font-bold text-brand-700">Continue shopping</button></div> : <div className="mt-8 grid gap-8 lg:grid-cols-2"><form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6"><h2 className="font-black">Delivery details</h2>{error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<input name="fullName" required maxLength="100" defaultValue={user?.fullName || ''} placeholder="Full name" autoComplete="name" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="phone" required maxLength="30" defaultValue={user?.phone || ''} placeholder="Phone number" autoComplete="tel" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="email" required type="email" defaultValue={user?.email || ''} placeholder="Email address" autoComplete="email" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="address" required maxLength="300" placeholder="Street address" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><div className="grid grid-cols-2 gap-3"><input name="city" required placeholder="City" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><input name="area" placeholder="Area (optional)" className="w-full rounded-xl border border-slate-200 px-4 py-3" /></div><textarea name="instructions" maxLength="500" placeholder="Delivery instructions (optional)" className="w-full rounded-xl border border-slate-200 px-4 py-3" /><label className="block text-sm font-bold">Payment method<select name="paymentMethod" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"><option value="cod">Cash on Delivery</option><option value="esewa">eSewa</option></select></label><button disabled={busy} className="w-full rounded-full bg-brand-600 py-3.5 font-bold text-white disabled:opacity-60">{busy ? 'Preparing order…' : 'Place order'}</button></form><aside className="h-fit rounded-2xl bg-brand-900 p-6 text-white"><h2 className="text-xl font-black">Order summary</h2><div className="mt-5 space-y-3">{items.map((item) => <div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.name} × {item.quantity}</span><span>Rs. {item.price * item.quantity}</span></div>)}</div><div className="mt-5 space-y-2 border-t border-white/20 pt-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>Rs. {subtotal}</span></div><div className="flex justify-between"><span>Delivery</span><span>{delivery ? `Rs. ${delivery}` : 'Free'}</span></div><div className="flex justify-between pt-2 text-base font-black"><span>Total</span><span>Rs. {subtotal + delivery}</span></div></div></aside></div>}</main><Footer /></>
}
