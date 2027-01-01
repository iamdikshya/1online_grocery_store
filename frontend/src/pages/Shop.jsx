import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import ProductCard from '../components/ProductCard'
import { api } from '../services/api'

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || ''
  const [sort, setSort] = useState('featured')
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [availability, setAvailability] = useState('')
  const search = params.get('search') || ''

  useEffect(() => {
    let active = true
    const query = new URLSearchParams()
    if (category) query.set('category', category)
    if (search) query.set('search', search)
    if (sort !== 'featured') query.set('sort', sort)
    if (minPrice) query.set('minPrice', minPrice)
    if (maxPrice) query.set('maxPrice', maxPrice)
    if (availability) query.set('availability', availability)
    Promise.all([api('/categories'), api(`/products?${query.toString()}`)])
      .then(([categoryResponse, productResponse]) => {
        if (!active) return
        setCategories(categoryResponse.data)
        setProducts(productResponse.data)
        setError('')
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [category, search, sort, minPrice, maxPrice, availability])

  const selectCategory = (slug) => {
    const next = new URLSearchParams(params)
    if (slug) next.set('category', slug)
    else next.delete('category')
    setParams(next)
  }

  return <><Header /><main className="mx-auto min-h-[70vh] max-w-7xl px-4 py-10 sm:px-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-bold uppercase tracking-wider text-brand-600">Fresh selections</p><h1 className="mt-2 text-3xl font-black text-slate-950">Shop groceries</h1></div><select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"><option value="featured">Featured</option><option value="low">Price: Low to high</option><option value="high">Price: High to low</option><option value="rating">Highest rated</option></select></div>
  <div className="mt-8 grid gap-7 lg:grid-cols-[220px_1fr]"><aside className="h-fit rounded-2xl border border-slate-100 bg-white p-5"><h2 className="font-black text-slate-900">Categories</h2><div className="mt-4 flex flex-col gap-1"><button onClick={() => selectCategory('')} className={`rounded-lg px-3 py-2 text-left text-sm ${!category ? 'bg-brand-50 font-bold text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`}>All</button>{categories.map((item) => <button key={item._id} onClick={() => selectCategory(item.slug)} className={`rounded-lg px-3 py-2 text-left text-sm ${category === item.slug ? 'bg-brand-50 font-bold text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`}>{item.name}</button>)}</div><h3 className="mt-6 font-black text-slate-900">Price range</h3><div className="mt-3 grid grid-cols-2 gap-2"><input aria-label="Minimum price" type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Min" className="min-w-0 rounded-lg border border-slate-200 px-2 py-2 text-sm" /><input aria-label="Maximum price" type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Max" className="min-w-0 rounded-lg border border-slate-200 px-2 py-2 text-sm" /></div><h3 className="mt-6 font-black text-slate-900">Availability</h3><select value={availability} onChange={(event) => setAvailability(event.target.value)} className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">All products</option><option value="in">In stock</option><option value="out">Out of stock</option></select></aside>
  <div>{search && <p className="mb-5 text-sm text-slate-500">Results for <b className="text-slate-900">“{search}”</b></p>}{error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{loading && <p className="py-10 text-center text-slate-500">Loading products…</p>}<div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{products.map((product) => <ProductCard key={product._id} product={product} />)}</div>{!loading && !error && products.length === 0 && <div className="rounded-2xl bg-white py-20 text-center text-slate-500">No products match your search.</div>}</div></div></main><Footer /></>
}
