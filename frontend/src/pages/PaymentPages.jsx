import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'

export function PaymentSuccess() {
  const [params] = useSearchParams()
  const [status, setStatus] = useState('verifying')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.resolve().then(async () => {
      // Khalti returns ?pidx=... in the return_url query string
      const pidx = params.get('pidx')
      if (!pidx) {
        if (active) {
          setError('The payment confirmation was missing. Please check your order status before retrying.')
          setStatus('failed')
        }
        return
      }
      try {
        const response = await api('/payments/khalti/verify', { method: 'POST', body: { pidx } })
        if (!active) return
        setOrder(response.data)
        setStatus('verified')
      } catch (requestError) {
        if (!active) return
        setError(requestError.message)
        setStatus('failed')
      }
    })
    return () => { active = false }
  }, [params])

  return (
    <>
      <Header />
      <main className="mx-auto grid min-h-[60vh] max-w-xl content-center px-4 py-16 text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-brand-600">Khalti payment</p>
        <h1 className="mt-3 text-3xl font-black">
          {status === 'verifying'
            ? 'Verifying your payment…'
            : status === 'verified'
            ? 'Payment confirmed'
            : 'Payment not confirmed'}
        </h1>
        {status === 'verified' && (
          <p className="mt-4 text-slate-600">
            Order {order.orderNumber} is confirmed. The payment was verified with Khalti.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            {error}
          </p>
        )}
        <Link to="/orders" className="mx-auto mt-7 rounded-full bg-brand-600 px-6 py-3 font-bold text-white">
          View my orders
        </Link>
      </main>
      <Footer />
    </>
  )
}

export function PaymentFailure() {
  const [params] = useSearchParams()
  const { user, loading } = useAuth()
  const [message, setMessage] = useState('Checking payment status with Khalti…')
  const [checkAttempt, setCheckAttempt] = useState(0)

  useEffect(() => {
    let active = true
    Promise.resolve().then(async () => {
      const orderId = params.get('order')
      if (loading) return
      if (!orderId || !user) {
        setMessage(
          'The payment result could not be checked. Sign in and review your order status before trying payment again.'
        )
        return
      }
      try {
        const response = await api('/payments/khalti/failure', { method: 'POST', body: { orderId } })
        if (!active) return
        if (response.data.paymentStatus === 'Paid') {
          setMessage('Khalti verified your payment successfully. Your order is confirmed despite the return page.')
        } else {
          setMessage(
            'Khalti has not confirmed the final payment status yet. Your order remains pending and stock is still reserved. Check again before attempting another payment.'
          )
        }
      } catch (requestError) {
        if (active) setMessage(requestError.message)
      }
    })
    return () => { active = false }
  }, [params, user, loading, checkAttempt])

  return (
    <>
      <Header />
      <main className="mx-auto grid min-h-[60vh] max-w-xl content-center px-4 py-16 text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Khalti payment</p>
        <h1 className="mt-3 text-3xl font-black">Payment status check</h1>
        <p role="status" className="mt-4 text-slate-600">{message}</p>
        {user && (
          <button
            onClick={() => setCheckAttempt((n) => n + 1)}
            className="mx-auto mt-5 rounded-full border border-brand-600 px-6 py-3 font-bold text-brand-700"
          >
            Check status again
          </button>
        )}
        <Link to="/orders" className="mx-auto mt-4 rounded-full bg-brand-600 px-6 py-3 font-bold text-white">
          View my orders
        </Link>
      </main>
      <Footer />
    </>
  )
}
