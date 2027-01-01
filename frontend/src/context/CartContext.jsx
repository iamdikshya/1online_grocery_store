import { useEffect, useMemo, useState } from 'react'
import { useAuth } from './useAuth'
import { CartContext } from './cartContext'
import { api } from '../services/api'

function readGuestCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('freshbasket-cart'))
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === 'string') : []
  } catch {
    return []
  }
}

function normalizeCart(response) {
  return (response.data?.items || []).map(({ product, quantity }) => ({
    ...product,
    id: product._id,
    categoryName: product.category?.name || '',
    quantity,
  }))
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const [items, setItems] = useState(readGuestCart)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!userId) return

    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const guestItems = readGuestCart().filter((item) => /^[a-f\d]{24}$/i.test(item.id))
        if (guestItems.length) {
          await api('/cart/merge', {
            method: 'POST',
            body: { items: guestItems.map(({ id, quantity }) => ({ productId: id, quantity })) },
          })
        }
        const response = await api('/cart')
        if (active) {
          setItems(normalizeCart(response))
          setError('')
          localStorage.removeItem('freshbasket-cart')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [userId, authLoading])

  useEffect(() => {
    if (!userId && !authLoading) localStorage.setItem('freshbasket-cart', JSON.stringify(items))
  }, [items, userId, authLoading])

  const addItem = async (product, requestedQuantity = 1) => {
    setError('')
    if (user) {
      try {
        const response = await api('/cart/items', {
          method: 'POST',
          body: { productId: product._id || product.id, quantity: requestedQuantity },
        })
        setItems(normalizeCart(response))
      } catch (requestError) {
        setError(requestError.message)
      }
      return
    }

    setItems((current) => {
      const id = product._id || product.id
      const existing = current.find((item) => item.id === id)
      const quantity = (existing?.quantity || 0) + requestedQuantity
      if (quantity > product.stock) {
        setError(`Only ${product.stock} available`)
        return current
      }
      return existing
        ? current.map((item) => item.id === id ? { ...item, quantity } : item)
        : [...current, { ...product, id, quantity }]
    })
  }

  const updateQuantity = async (id, quantity) => {
    setError('')
    if (user) {
      try {
        const response = quantity > 0
          ? await api(`/cart/items/${id}`, { method: 'PATCH', body: { quantity } })
          : await api(`/cart/items/${id}`, { method: 'DELETE' })
        setItems(normalizeCart(response))
      } catch (requestError) {
        setError(requestError.message)
      }
      return
    }
    setItems((current) => quantity > 0
      ? current.flatMap((item) => {
        if (item.id !== id) return [item]
        const nextQuantity = Math.min(quantity, item.stock)
        return nextQuantity > 0 ? [{ ...item, quantity: nextQuantity }] : []
      })
      : current.filter((item) => item.id !== id))
  }

  const removeItem = async (id) => updateQuantity(id, 0)
  const clearCart = async () => {
    setItems([])
  }
  const count = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items])
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.price * item.quantity, 0), [items])

  return <CartContext.Provider value={{ items, addItem, updateQuantity, removeItem, clearCart, count, subtotal, error, loading }}>{children}</CartContext.Provider>
}
