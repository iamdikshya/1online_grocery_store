import { Heart, Plus, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/useCart'

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const productId = product._id || product.id
  const categoryName = product.category?.name || product.categoryName || product.category || ''
  const discount = product.originalPrice > product.price
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0

  return <article className="group overflow-hidden rounded-2xl border border-slate-100 bg-white transition hover:-translate-y-1 hover:border-brand-100 hover:shadow-xl hover:shadow-slate-200/60">
    <div className="relative aspect-square overflow-hidden bg-slate-50">
      <Link to={`/product/${productId}`}><img src={product.image} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /></Link>
      {discount > 0 && <span className="absolute left-3 top-3 rounded-full bg-orange-500 px-2.5 py-1 text-xs font-bold text-white">-{discount}%</span>}
      <button className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white text-slate-500 shadow-sm hover:text-red-500" aria-label="Add to wishlist"><Heart size={17} /></button>
    </div>
    <div className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{categoryName}</p>
      <Link to={`/product/${productId}`}><h3 className="mt-1 font-bold text-slate-900 hover:text-brand-700">{product.name}</h3></Link>
      <div className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Star size={14} className="fill-amber-400 text-amber-400" /> {product.rating} <span>· {product.unit}</span></div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <div><span className="text-lg font-black text-slate-950">Rs. {product.price}</span>{product.originalPrice > product.price && <span className="ml-2 text-xs text-slate-400 line-through">Rs. {product.originalPrice}</span>}</div>
        <button onClick={() => addItem(product)} disabled={!product.stock} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300" aria-label={`Add ${product.name} to cart`}><Plus size={19} /></button>
      </div>
    </div>
  </article>
}
