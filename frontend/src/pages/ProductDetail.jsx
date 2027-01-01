import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Minus, Plus, Star } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import ProductCard from '../components/ProductCard'
import { useCart } from '../context/useCart'
import { api } from '../services/api'

export default function ProductDetail() {
  const { id } = useParams()
  const [result, setResult] = useState({ id: '', product: null, related: [], error: '' })
  const [quantity, setQuantity] = useState(1)
  const { addItem, updateQuantity, items } = useCart()
  const { product, related, error } = result

  useEffect(() => {
    let active = true
    api(`/products/${encodeURIComponent(id)}`)
      .then(async (response) => {
        if (!active) return
        const relatedResponse = await api(`/products?category=${encodeURIComponent(response.data.category._id)}&limit=5`)
        if (active) setResult({
          id,
          product: response.data,
          related: relatedResponse.data.filter((item) => item._id !== response.data._id).slice(0, 4),
          error: '',
        })
      })
      .catch((requestError) => { if (active) setResult({ id, product: null, related: [], error: requestError.message }) })
    return () => { active = false }
  }, [id])

  if (result.id !== id) return <><Header /><main className="py-24 text-center text-slate-500">Loading product…</main><Footer /></>
  if (error || !product) return <><Header /><main role="alert" className="py-24 text-center text-red-700">{error || 'Product not found'}</main><Footer /></>

  const add = () => {
    const existing = items.find((item) => item.id === product._id)
    if (existing) updateQuantity(product._id, existing.quantity + quantity)
    else addItem(product, quantity)
  }

  return <><Header /><main className="mx-auto max-w-7xl px-4 py-12 sm:px-6"><div className="grid gap-10 lg:grid-cols-2"><img src={product.image} alt={product.name} className="aspect-square w-full rounded-3xl bg-slate-100 object-cover" /><div className="lg:py-6"><p className="text-sm font-bold uppercase tracking-wider text-brand-600">{product.category?.name}</p><h1 className="mt-3 text-4xl font-black text-slate-950">{product.name}</h1><div className="mt-4 flex items-center gap-2 text-sm"><span className="flex items-center gap-1 font-bold"><Star size={17} className="fill-amber-400 text-amber-400" /> {product.rating}</span><span className="text-slate-400">|</span><span className="text-slate-500">{product.stock} in stock</span></div><p className="mt-6 text-slate-600">{product.description}</p><div className="mt-6 flex items-center gap-3"><span className="text-3xl font-black">Rs. {product.price}</span>{product.originalPrice > product.price && <span className="text-lg text-slate-400 line-through">Rs. {product.originalPrice}</span>}</div><div className="mt-8 flex flex-wrap gap-3"><div className="flex items-center rounded-full border border-slate-200"><button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="grid h-12 w-12 place-items-center"><Minus size={17} /></button><span className="w-10 text-center font-bold">{quantity}</span><button onClick={() => setQuantity(Math.min(product.stock, quantity + 1))} disabled={quantity >= product.stock} className="grid h-12 w-12 place-items-center disabled:text-slate-300"><Plus size={17} /></button></div><button onClick={add} disabled={!product.stock} className="rounded-full bg-brand-600 px-8 font-bold text-white hover:bg-brand-700 disabled:bg-slate-300">Add to cart</button></div></div></div><section className="py-14"><h2 className="text-2xl font-black">Related products</h2><div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.map((item) => <ProductCard key={item._id} product={item} />)}</div></section></main><Footer /></>
}
