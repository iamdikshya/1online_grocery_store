import { Leaf, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Footer() {
  return <footer className="bg-slate-950 text-slate-300">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
      <div><div className="flex items-center gap-2 text-xl font-black text-white"><span className="grid h-9 w-9 place-items-center rounded-full bg-brand-600"><Leaf size={20} /></span>FreshBasket</div><p className="mt-5 text-sm leading-7">Fresh groceries, handpicked with care and delivered to your doorstep across Nepal.</p></div>
      <div><h3 className="font-bold text-white">Quick Links</h3><div className="mt-5 flex flex-col gap-3 text-sm"><Link to="/shop">Shop Products</Link><Link to="/about">About Us</Link><Link to="/cart">My Cart</Link><Link to="/login">My Account</Link></div></div>
      <div><h3 className="font-bold text-white">Customer Support</h3><div className="mt-5 flex flex-col gap-3 text-sm"><span>Delivery Information</span><span>Returns & Refunds</span><span>Privacy Policy</span><Link to="/contact">Contact Support</Link></div></div>
      <div><h3 className="font-bold text-white">Contact Us</h3><div className="mt-5 flex flex-col gap-4 text-sm"><span className="flex items-start gap-2"><MapPin size={17} className="shrink-0 text-brand-500" /> Kathmandu, Nepal</span><span className="flex gap-2"><Phone size={17} className="text-brand-500" /> +977 9800000000</span><span className="flex gap-2"><Mail size={17} className="text-brand-500" /> hello@freshbasket.com</span></div><div className="mt-5 flex gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xs font-bold">f</span><span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xs font-bold">ig</span></div></div>
    </div>
    <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-slate-400">© 2026 FreshBasket Grocery. All rights reserved.</div>
  </footer>
}
