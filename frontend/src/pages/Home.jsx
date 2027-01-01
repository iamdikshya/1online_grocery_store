import { useEffect, useState } from 'react'
import { ArrowRight, Headphones, ShieldCheck, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import ProductCard from '../components/ProductCard'
import { api } from '../services/api'

export default function Home() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/categories'), api('/products?limit=4&sort=popularity')])
      .then(([categoryResponse, productResponse]) => {
        setCategories(categoryResponse.data)
        setProducts(productResponse.data)
      })
      .catch((requestError) => setError(requestError.message))
  }, [])

  return <>
    <Header />
    <main>
      <section className="overflow-hidden bg-brand-50">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
          <div className="relative z-10">
            <span className="inline-flex rounded-full bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-700 shadow-sm">100% fresh & organic</span>
            <h1 className="mt-6 max-w-xl text-4xl font-black leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">Fresh Groceries Delivered to Your Doorstep</h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">Discover farm-fresh fruits, pantry essentials, and everyday favorites—carefully selected and delivered on time.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link to="/shop" className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3.5 font-bold text-white hover:bg-brand-700">Shop Now <ArrowRight size={18} /></Link><Link to="/shop" className="rounded-full border border-brand-600 px-6 py-3.5 font-bold text-brand-700">Explore Categories</Link></div>
          </div>
          <div className="relative min-h-[330px]"><div className="absolute inset-0 rounded-[3rem] bg-brand-100/70"></div><img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=90" alt="Fresh grocery baskets" className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] rounded-[2.5rem] object-cover shadow-2xl shadow-brand-900/10" /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between"><div><p className="text-sm font-bold uppercase tracking-wider text-brand-600">Browse</p><h2 className="mt-2 text-3xl font-black text-slate-950">Shop by category</h2></div><Link to="/shop" className="hidden text-sm font-bold text-brand-700 sm:block">View all →</Link></div>
        {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">{categories.map((category) => <Link key={category._id} to={`/shop?category=${encodeURIComponent(category.slug)}`} className="group rounded-2xl border border-slate-100 bg-white p-4 text-center transition hover:-translate-y-1 hover:shadow-lg"><span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-3xl">{category.icon}</span><h3 className="mt-3 text-sm font-bold text-slate-800">{category.name}</h3></Link>)}</div>
      </section>

      <section className="bg-white"><div className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><div className="flex items-end justify-between"><div><p className="text-sm font-bold uppercase tracking-wider text-brand-600">Handpicked for you</p><h2 className="mt-2 text-3xl font-black text-slate-950">Featured products</h2></div><Link to="/shop" className="text-sm font-bold text-brand-700">View shop →</Link></div><div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product._id} product={product} />)}</div></div></section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><div className="grid gap-5 md:grid-cols-3"><div className="rounded-3xl bg-brand-600 p-7 text-white"><span className="grid h-12 w-12 place-items-center rounded-full bg-white/15"><Truck /></span><h3 className="mt-5 text-xl font-bold">Fast Delivery</h3><p className="mt-2 text-sm leading-6 text-brand-50">Same-day delivery in selected locations.</p></div><div className="rounded-3xl bg-orange-50 p-7"><span className="grid h-12 w-12 place-items-center rounded-full bg-orange-100 text-orange-600"><ShieldCheck /></span><h3 className="mt-5 text-xl font-bold">Secure Payment</h3><p className="mt-2 text-sm leading-6 text-slate-600">eSewa and cash on delivery options.</p></div><div className="rounded-3xl bg-sky-50 p-7"><span className="grid h-12 w-12 place-items-center rounded-full bg-sky-100 text-sky-600"><Headphones /></span><h3 className="mt-5 text-xl font-bold">Friendly Support</h3><p className="mt-2 text-sm leading-6 text-slate-600">We are ready to help every day.</p></div></div></section>

      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6"><div className="rounded-3xl bg-brand-900 px-6 py-10 text-center text-white sm:px-12"><p className="text-sm font-bold uppercase tracking-wider text-brand-100">Fresh deals in your inbox</p><h2 className="mt-3 text-3xl font-black">Get 10% off your first order</h2><form className="mx-auto mt-6 flex max-w-xl flex-col gap-3 sm:flex-row"><input type="email" required placeholder="Enter your email address" className="min-w-0 flex-1 rounded-full px-5 py-3.5 text-slate-900 outline-none" /><button className="rounded-full bg-orange-500 px-6 py-3.5 font-bold hover:bg-orange-600">Subscribe</button></form></div></section>
    </main>
    <Footer />
  </>
}
