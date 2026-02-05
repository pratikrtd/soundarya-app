
import React, { useState, useEffect, useMemo } from 'react';
import { 
  onSnapshot, collection, doc, getDoc, updateDoc, arrayUnion, arrayRemove 
} from 'firebase/firestore';
import { 
  ShoppingBag, BookOpen, MessageCircle, Search, Heart, ArrowLeft, X, 
  ChevronRight, Award, PlayCircle, Loader2, PhoneCall, TrendingUp, Download, Link as LinkIcon,
  UserCheck, Instagram, Youtube, Mail, ArrowRight, Image as ImageIcon, CheckCircle2, Sparkles
} from 'lucide-react';
import { db, APP_ID } from '../services/firebase';
import { Product, Student, Banner, UserProfile, OnlineClass, Category, SupportLink } from '../types';
// Import Gemini API
import { GoogleGenAI } from "@google/genai";

// Optimized Image Component to handle shimmer and lazy loading correctly
const ImageWithShimmer = ({ src, alt, className }: { src?: string; alt: string; className: string }) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  // CRITICAL: Reset states when src changes to prevent "ghosting" of previous images
  useEffect(() => {
    setLoaded(false);
    setError(false);
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-slate-50 ${!loaded ? 'shimmer-container' : ''} ${className}`}>
      {!loaded && !error && src && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-200">
          <ImageIcon size={32} className="animate-pulse" />
        </div>
      )}
      {error || !src ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 bg-slate-100 gap-2">
          <ImageIcon size={40} strokeWidth={1} />
          <span className="text-[8px] font-black uppercase tracking-widest">No Visual</span>
        </div>
      ) : (
        <img
          key={src} // Force browser to treat as new load
          src={src}
          alt={alt}
          className={`w-full h-full object-cover transition-all duration-500 ease-out ${loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'}`}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          loading="lazy"
        />
      )}
    </div>
  );
};

interface Props {
  user: any;
  profile: UserProfile;
  onToggleAdmin: () => void;
}

const CustomerApp: React.FC<Props> = ({ user, profile, onToggleAdmin }) => {
  const [activeTab, setActiveTab] = useState<'shop' | 'parlour' | 'wishlist' | 'help'>('shop');
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [classes, setClasses] = useState<OnlineClass[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [supportLinks, setSupportLinks] = useState<SupportLink[]>([]);
  const [studentData, setStudentData] = useState<Student | null>(null);
  const [regIdInput, setRegIdInput] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<number>(10000);
  const [loadingAction, setLoadingAction] = useState(false);
  const [showOrderAlert, setShowOrderAlert] = useState(false);

  // Gemini State
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiChat, setAiChat] = useState<{role: 'user' | 'model', text: string}[]>([]);

  useEffect(() => {
    if (!user) return;
    const unsubP = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'products'), (s) => setProducts(s.docs.map(d => ({id: d.id, ...d.data()})) as Product[]));
    const unsubB = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'banners'), (s) => setBanners(s.docs.map(d => ({id: d.id, ...d.data()})) as Banner[]));
    const unsubCat = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'categories'), (s) => setCategories(s.docs.map(d => ({id: d.id, ...d.data()})) as Category[]));
    const unsubCl = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'classes'), (s) => setClasses(s.docs.map(d => ({id: d.id, ...d.data()})) as OnlineClass[]));
    const unsubSupp = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'support'), (s) => setSupportLinks(s.docs.map(d => ({id: d.id, ...d.data()})) as SupportLink[]));
    return () => { unsubP(); unsubB(); unsubCat(); unsubCl(); unsubSupp(); };
  }, [user]);

  const maxPriceInStore = useMemo(() => {
    if (products.length === 0) return 10000;
    const prices = products.map(p => Number(p.price) || 0);
    return Math.max(...prices, 1000);
  }, [products]);

  useEffect(() => {
    if (priceRange === 10000) setPriceRange(maxPriceInStore);
  }, [maxPriceInStore]);

  const toggleWishlist = async (productId: string) => {
    const isWished = profile.wishlist?.includes(productId);
    const userRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'customers', user.uid);
    await updateDoc(userRef, { wishlist: isWished ? arrayRemove(productId) : arrayUnion(productId) });
  };

  const checkLedger = async () => {
    if (!regIdInput) return;
    setLoadingAction(true);
    try {
      const regRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'students', regIdInput);
      const snap = await getDoc(regRef);
      if (snap.exists()) setStudentData(snap.data() as Student);
      else alert("ID Not Found!");
    } catch (err) { alert("Error connecting."); }
    setLoadingAction(false);
  };

  const getPlatformIcon = (platform: string) => {
    switch(platform) {
      case 'whatsapp': return <MessageCircle size={32}/>;
      case 'call': return <PhoneCall size={32}/>;
      case 'email': return <Mail size={32}/>;
      case 'instagram': return <Instagram size={36}/>;
      case 'youtube': return <Youtube size={36}/>;
      default: return <LinkIcon size={32}/>;
    }
  };

  // Fix: Gemini AI Assistant implementation
  const handleAiAsk = async () => {
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    const userMsg = aiQuery;
    setAiQuery('');
    setAiChat(prev => [...prev, { role: 'user', text: userMsg }]);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: userMsg,
        config: {
          systemInstruction: "You are an elite beauty and skincare concierge for Soundary Store. Be professional, luxurious, and helpful. Advise on makeup, skincare, and parlour services provided by Soundarya Premium Studio."
        }
      });
      const text = response.text;
      setAiChat(prev => [...prev, { role: 'model', text: text || "I am currently fine-tuning my beauty tips. Please try again in a moment." }]);
    } catch (err) {
      console.error("AI Assistant Error:", err);
      setAiChat(prev => [...prev, { role: 'model', text: "I'm experiencing a slight technical glitch. Let's talk again shortly!" }]);
    }
    setAiLoading(false);
  };

  const filteredProducts = products.filter(p => {
    const matchesSearch = (p.name || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    const matchesPrice = (Number(p.price) || 0) <= priceRange;
    return matchesSearch && matchesCategory && matchesPrice;
  });

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products
      .filter(p => p.id !== selectedProduct.id && p.category === selectedProduct.category)
      .slice(0, 10);
  }, [selectedProduct, products]);

  return (
    <div className="min-h-screen bg-[#FDF9FA] pb-28 text-slate-900 font-['Plus_Jakarta_Sans'] overflow-x-hidden">
      {showOrderAlert && (
        <div className="fixed inset-0 z-[20000] bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in">
          <div className="bg-white rounded-[4rem] p-12 max-w-sm w-full text-center space-y-8 animate-slide-up shadow-2xl">
            <ShoppingBag size={48} className="mx-auto text-pink-600"/>
            <div className="space-y-4">
               <h3 className="text-3xl font-black italic leading-none uppercase">Visit Studio</h3>
               <p className="text-slate-500 font-bold">Please visit our branch to acquire this collection:</p>
               <p className="font-black text-pink-600 text-sm uppercase">Soundarya Premium Studio</p>
            </div>
            <button onClick={() => setShowOrderAlert(false)} className="w-full py-6 bg-slate-900 text-white font-black rounded-[2rem] uppercase tracking-[0.3em] text-[10px]">Close</button>
          </div>
        </div>
      )}

      <header className="sticky top-0 bg-white/80 backdrop-blur-3xl px-8 py-6 flex justify-between items-center z-[100] border-b border-pink-50">
        <div className="flex items-center gap-4 cursor-pointer active:scale-95 transition-all" onClick={onToggleAdmin}>
           <div className="w-12 h-12 rounded-2xl bg-pink-600 flex items-center justify-center text-white shadow-xl">
             <ShoppingBag size={24} />
           </div>
           <div>
              <h1 className="text-2xl font-black text-slate-800 italic leading-none tracking-tighter uppercase">Soundary Store</h1>
              <p className="text-[10px] font-black text-pink-500 uppercase tracking-[0.4em] mt-1 italic leading-none">By Svapra</p>
           </div>
        </div>
        <div className="flex gap-3">
           <button onClick={() => setActiveTab('help')} className={`p-4 rounded-2xl transition-all active:scale-90 ${activeTab === 'help' ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}><PhoneCall size={20}/></button>
           <button onClick={() => setActiveTab('wishlist')} className={`p-4 rounded-2xl transition-all active:scale-90 ${activeTab === 'wishlist' ? 'bg-pink-600 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}><Heart size={20}/></button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 md:p-10 space-y-12">
        {activeTab === 'shop' && (
          <div className="space-y-12 animate-slide-up">
            <div className="flex overflow-x-auto snap-x no-scrollbar gap-8 pb-4">
               {banners.map(b => (
                 <div key={b.id} className="min-w-[95%] md:min-w-full h-80 md:h-[500px] rounded-[4.5rem] overflow-hidden shadow-2xl relative snap-center bg-slate-200 border-[10px] border-white">
                    <ImageWithShimmer src={b.imageUrl} alt={b.title} className="w-full h-full" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/20 to-transparent flex flex-col justify-center px-12 text-white">
                       <h2 className="text-4xl md:text-7xl font-black italic mb-4 uppercase leading-none tracking-tighter">{b.title}</h2>
                       <p className="text-sm md:text-xl font-bold text-pink-400 tracking-[0.5em] uppercase italic">{b.subtitle}</p>
                    </div>
                 </div>
               ))}
               {banners.length === 0 && (
                 <div className="min-w-full h-80 rounded-[4.5rem] bg-slate-100 flex items-center justify-center text-slate-300 italic font-black uppercase tracking-widest border-4 border-dashed border-slate-200">
                   Awaiting Campaign...
                 </div>
               )}
            </div>

            <div className="space-y-8 sticky top-28 z-[90] py-4 bg-[#FDF9FA]/90 backdrop-blur-xl rounded-b-[3rem]">
              <div className="flex overflow-x-auto no-scrollbar gap-4 px-2">
                 <button onClick={() => setActiveCategory('All')} className={`px-12 py-5 rounded-full font-black text-[11px] uppercase tracking-widest italic border transition-all ${activeCategory === 'All' ? 'bg-slate-900 text-white shadow-2xl' : 'bg-white text-slate-400 border-slate-100'}`}>All Pieces</button>
                 {categories.map(cat => (
                   <button key={cat.id} onClick={() => setActiveCategory(cat.name)} className={`px-12 py-5 rounded-full font-black text-[11px] uppercase tracking-widest italic border transition-all ${activeCategory === cat.name ? 'bg-slate-900 text-white shadow-2xl' : 'bg-white text-slate-400 border-slate-100'}`}>{cat.name}</button>
                 ))}
              </div>
              <div className="relative group px-2">
                <Search className="absolute left-10 top-1/2 -translate-y-1/2 text-pink-600/30 group-focus-within:text-pink-600 transition-colors" size={24} />
                <input className="w-full bg-white rounded-full py-8 pl-20 pr-10 text-xl outline-none shadow-2xl shadow-pink-100/40 border-2 border-transparent focus:border-pink-500 font-black tracking-tight" placeholder="Seeking something exquisite?" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-8">
               {filteredProducts.map(p => (
                 <div key={p.id} onClick={() => setSelectedProduct(p)} className="bg-white rounded-[3.5rem] p-4 shadow-xl shadow-pink-100/10 border border-slate-50 group cursor-pointer active:scale-95 animate-slide-up relative hover:shadow-2xl hover:-translate-y-2 transition-all duration-500">
                    <div className="aspect-[4/5] rounded-[3rem] overflow-hidden mb-6 relative">
                       <ImageWithShimmer src={p.images?.[0]} alt={p.name} className="w-full h-full" />
                       <button onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id!); }} className={`absolute top-5 right-5 p-4 rounded-2xl shadow-xl backdrop-blur-md transition-all ${profile.wishlist?.includes(p.id!) ? 'bg-pink-600 text-white' : 'bg-white/90 text-slate-300'}`}><Heart size={18} fill={profile.wishlist?.includes(p.id!) ? 'currentColor' : 'none'}/></button>
                       {p.stock === 'out' && <div className="absolute inset-0 bg-white/70 backdrop-blur-md flex items-center justify-center"><span className="bg-slate-900 text-white px-8 py-3 rounded-full font-black text-[10px] uppercase tracking-[0.2em] italic">Sold Out</span></div>}
                    </div>
                    <div className="px-3 space-y-2 text-center pb-2">
                       <h3 className="font-black text-[13px] text-slate-800 truncate uppercase italic leading-none tracking-tight">{p.name}</h3>
                       <p className="text-pink-600 font-black text-xl tracking-tighter">₹{p.price}</p>
                    </div>
                 </div>
               ))}
            </div>
          </div>
        )}

        {activeTab === 'parlour' && (
          <div className="space-y-12 animate-slide-up">
             <div className="bg-slate-950 rounded-[4.5rem] p-12 md:p-24 text-white relative overflow-hidden shadow-2xl border-b-[20px] border-pink-600">
                {!studentData ? (
                   <div className="space-y-16 max-w-2xl relative z-10">
                      <div>
                        <h2 className="text-7xl font-black italic tracking-tighter uppercase leading-[0.9]">Academy<br/>Experience</h2>
                        <p className="text-pink-500 font-black uppercase mt-6 italic text-sm tracking-[0.5em]">Digital Academic Vault</p>
                      </div>
                      <div className="bg-white/5 p-12 rounded-[4rem] border border-white/10 backdrop-blur-sm">
                         <div className="space-y-8">
                            <input className="w-full bg-white/10 border-2 border-white/10 rounded-[2.5rem] px-12 py-10 text-2xl outline-none text-white font-black placeholder:text-white/20" placeholder="Verify ID (ST101)" value={regIdInput} onChange={e => setRegIdInput(e.target.value)} />
                            <button onClick={checkLedger} className="w-full py-10 bg-white text-slate-950 font-black rounded-[2.5rem] text-lg uppercase tracking-[0.4em] active:scale-95 transition-all shadow-2xl italic">
                              {loadingAction ? <Loader2 className="animate-spin mx-auto"/> : "Log into Vault"}
                            </button>
                         </div>
                      </div>
                      <div className="space-y-10">
                         <h3 className="text-3xl font-black italic uppercase tracking-tighter border-l-8 border-pink-600 pl-10">Public Sessions</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {classes.map(cl => (
                               <div key={cl.id} className="w-full bg-slate-900 rounded-[3.5rem] overflow-hidden border border-white/5 shadow-2xl group">
                                  <div className="h-56 relative overflow-hidden">
                                    <ImageWithShimmer src={cl.thumbnail} alt={cl.title} className="w-full h-full opacity-50 group-hover:opacity-100 transition-all duration-1000 group-hover:scale-110" />
                                    <div className="absolute inset-0 flex items-center justify-center transition-transform group-hover:scale-125"><PlayCircle size={64} className="text-pink-500/80"/></div>
                                  </div>
                                  <div className="p-10 space-y-8">
                                     <span className="block font-black italic uppercase text-xl tracking-tighter leading-none truncate">{cl.title}</span>
                                     <div className="grid gap-4">
                                        {(cl.resources || []).map((r, i) => (
                                           <button key={i} onClick={() => window.open(r.url, '_blank')} className="w-full flex justify-between items-center bg-white/5 p-6 rounded-[2rem] hover:bg-pink-600 transition-all group/btn shadow-inner">
                                              <span className="text-xs font-black uppercase italic tracking-wider">{r.title}</span>
                                              <TrendingUp size={18} className="group-hover/btn:rotate-45 transition-transform"/>
                                           </button>
                                        ))}
                                     </div>
                                  </div>
                               </div>
                            ))}
                         </div>
                      </div>
                   </div>
                ) : (
                   <div className="bg-white p-12 md:p-20 rounded-[4.5rem] text-slate-800 space-y-16 max-w-5xl mx-auto animate-slide-up relative z-10 shadow-2xl border-t-[15px] border-blue-500">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-12">
                         <div className="flex gap-10 items-center">
                            <ImageWithShimmer src={studentData.photo} alt={studentData.name} className="w-32 h-32 rounded-[3.5rem] border-8 border-pink-50 shadow-2xl" />
                            <div>
                               <h3 className="text-5xl font-black italic tracking-tighter leading-none uppercase">{studentData.name}</h3>
                               <p className="text-xs font-black text-pink-500 uppercase mt-4 italic tracking-[0.4em]">Academic Rank: {studentData.regId}</p>
                            </div>
                         </div>
                         <button onClick={() => setStudentData(null)} className="p-6 bg-slate-50 rounded-full hover:bg-red-50 hover:text-red-500 transition-all shadow-inner"><X size={32}/></button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                        <div className="bg-slate-50 p-12 rounded-[4rem] space-y-10 shadow-inner border border-slate-100">
                           <div className="space-y-6">
                              <h4 className="text-xs font-black uppercase text-slate-400 tracking-[0.3em] italic border-b border-slate-200 pb-4">Personal Details</h4>
                              <div className="space-y-4">
                                 {studentData.mobile && <div className="flex justify-between items-center"><span className="text-xs font-black text-slate-400 uppercase">Secure Line</span><span className="text-lg font-black italic text-slate-800">{studentData.mobile}</span></div>}
                                 {studentData.startDate && <div className="flex justify-between items-center"><span className="text-xs font-black text-slate-400 uppercase">Commenced</span><span className="text-lg font-black italic text-slate-800">{new Date(studentData.startDate).toLocaleDateString()}</span></div>}
                              </div>
                           </div>
                           <div className="pt-10 border-t border-slate-200">
                              <h4 className="text-xs font-black uppercase text-slate-400 tracking-[0.3em] italic mb-8">Financial Overview</h4>
                              <div className="space-y-6">
                                 <div className="flex justify-between items-end bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><span className="text-xs font-black text-slate-400 uppercase">Received</span><span className="text-2xl font-black italic text-green-600">₹{studentData.paidFees}</span></div>
                                 <div className="flex justify-between items-end bg-red-50 p-8 rounded-[3rem] border border-red-100 shadow-xl shadow-red-900/5">
                                    <span className="text-xs font-black text-red-500 italic uppercase">Balance Due</span>
                                    <span className="text-5xl font-black italic text-red-600">₹{(Number(studentData.totalFees) || 0) - (Number(studentData.paidFees) || 0)}</span>
                                 </div>
                              </div>
                           </div>
                        </div>
                        <div className="space-y-8">
                           {studentData.certificate && (
                              <button onClick={() => studentData.certificationLink && window.open(studentData.certificationLink, '_blank')} className="w-full p-10 bg-gradient-to-br from-purple-600 to-indigo-700 text-white rounded-[3.5rem] flex items-center justify-between shadow-2xl hover:shadow-purple-200 transition-all active:scale-95 group">
                                 <div className="flex flex-col items-start">
                                    <div className="flex items-center gap-6"><Award size={40} className="group-hover:rotate-12 transition-transform"/><span className="text-sm font-black uppercase italic tracking-[0.2em] leading-none">Issue Certificate</span></div>
                                    {studentData.certificationDate && <span className="text-[10px] mt-4 font-black opacity-60 uppercase italic ml-16 tracking-widest">Graduation: {new Date(studentData.certificationDate).toLocaleDateString()}</span>}
                                 </div>
                                 <Download size={32} className="group-hover:translate-y-1 transition-transform"/>
                              </button>
                           )}
                           <div className="p-12 bg-slate-900 text-white rounded-[4rem] space-y-8 shadow-2xl border-b-[12px] border-pink-600">
                              <h4 className="text-xs font-black uppercase tracking-[0.3em] text-slate-500 italic border-b border-white/5 pb-4">Academic Resource Vault</h4>
                              <div className="grid gap-4">
                                 {(studentData.resources || []).map((res, i) => (
                                    <button key={i} onClick={() => window.open(res.url, '_blank')} className="w-full flex justify-between items-center bg-white/5 p-6 rounded-[2rem] border border-white/10 hover:bg-white/10 transition-all group/btn shadow-inner">
                                       <span className="text-sm font-black italic uppercase tracking-tighter truncate max-w-[200px]">{res.title}</span>
                                       <LinkIcon size={20} className="group-hover/btn:rotate-45 transition-transform text-pink-500"/>
                                    </button>
                                 ))}
                                 {(!studentData.resources || studentData.resources.length === 0) && <p className="text-xs font-black text-slate-700 uppercase italic text-center py-6">Vault Unpopulated</p>}
                              </div>
                           </div>
                        </div>
                      </div>
                   </div>
                )}
             </div>
          </div>
        )}

        {activeTab === 'help' && (
           <div className="space-y-12 animate-slide-up">
             {/* AI Concierge Section */}
             <div className="bg-slate-950 rounded-[4.5rem] p-12 md:p-20 text-white space-y-12 border-b-[15px] border-pink-600 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-pink-600 rounded-full blur-[180px] opacity-10 -translate-y-1/2 translate-x-1/2"></div>
                <div className="flex items-center gap-6 relative z-10">
                   <div className="w-20 h-20 bg-pink-600 rounded-3xl flex items-center justify-center shadow-xl">
                      <Sparkles size={40} className="animate-pulse" />
                   </div>
                   <div>
                      <h2 className="text-5xl font-black italic uppercase tracking-tighter leading-none">AI Beauty Expert</h2>
                      <p className="text-[10px] font-black text-pink-500 uppercase mt-2 tracking-[0.4em] italic">Instant Skincare & Style Advice</p>
                   </div>
                </div>

                <div className="bg-white/5 rounded-[3.5rem] p-8 space-y-8 relative z-10 border border-white/10 min-h-[400px] flex flex-col">
                   <div className="flex-1 space-y-6 overflow-y-auto no-scrollbar max-h-[500px] px-2">
                      {aiChat.length === 0 && (
                         <div className="h-full flex flex-col items-center justify-center text-slate-500 italic space-y-4 py-20">
                            <MessageCircle size={48} className="opacity-20" />
                            <p className="font-black uppercase tracking-widest text-[10px]">Your personal beauty consultant awaits...</p>
                         </div>
                      )}
                      {aiChat.map((msg, i) => (
                         <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}>
                            <div className={`max-w-[85%] p-8 rounded-[2.5rem] text-sm font-bold shadow-xl ${msg.role === 'user' ? 'bg-white/10 rounded-tr-none border border-white/10' : 'bg-pink-600 rounded-tl-none italic tracking-tight'}`}>
                               {msg.text}
                            </div>
                         </div>
                      ))}
                      {aiLoading && (
                         <div className="flex justify-start animate-pulse">
                            <div className="bg-white/5 p-8 rounded-[2.5rem] rounded-tl-none border border-white/10">
                               <Loader2 className="animate-spin text-pink-500" />
                            </div>
                         </div>
                      )}
                   </div>
                   
                   <div className="flex gap-4 pt-4 border-t border-white/5">
                      <input 
                         className="flex-1 bg-white/10 border-2 border-white/10 rounded-[2rem] px-10 py-6 text-lg outline-none text-white font-black placeholder:text-white/20 focus:border-pink-500 transition-all" 
                         placeholder="Which lipstick suits dusky skin?"
                         value={aiQuery}
                         onChange={e => setAiQuery(e.target.value)}
                         onKeyPress={e => e.key === 'Enter' && handleAiAsk()}
                      />
                      <button 
                         onClick={handleAiAsk}
                         disabled={aiLoading}
                         className="px-10 bg-pink-600 rounded-[2rem] hover:bg-pink-500 transition-all disabled:opacity-50 active:scale-95 shadow-xl flex items-center justify-center"
                      >
                         {aiLoading ? <Loader2 className="animate-spin" /> : <ArrowRight size={32} />}
                      </button>
                   </div>
                </div>
             </div>

             <div className="bg-slate-900 rounded-[4.5rem] p-12 md:p-24 text-white space-y-16 border-b-[25px] border-pink-600 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-pink-600 rounded-full blur-[180px] opacity-10 -translate-y-1/2 translate-x-1/2"></div>
                <h2 className="text-8xl font-black italic uppercase tracking-tighter leading-[0.85] relative z-10">Soundary<br/>Support</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                   {supportLinks.map(link => (
                      <button key={link.id} onClick={() => window.open(link.value, '_blank')} className="flex items-center gap-10 p-12 bg-white/5 rounded-[4rem] border border-white/10 hover:bg-white/10 transition-all text-left group shadow-2xl">
                        <div className={`p-8 rounded-[2.5rem] transition-transform group-hover:scale-110 shadow-2xl ${link.platform === 'whatsapp' ? 'bg-green-500' : link.platform === 'call' ? 'bg-blue-500' : link.platform === 'instagram' ? 'bg-pink-600' : 'bg-slate-700'}`}>
                          {getPlatformIcon(link.platform)}
                        </div>
                        <div>
                           <p className="text-xs font-black uppercase tracking-[0.4em] text-slate-500 italic mb-2">{link.platform}</p>
                           <p className="text-2xl font-black italic tracking-tighter uppercase leading-none">{link.label}</p>
                        </div>
                      </button>
                   ))}
                </div>
             </div>
           </div>
        )}
      </main>

      <nav className="fixed bottom-0 w-full bg-white/80 backdrop-blur-3xl border-t border-pink-50 p-8 flex justify-around items-center z-[1000] rounded-t-[5rem] shadow-2xl">
        {[
          { id: 'shop', icon: ShoppingBag, label: 'Collection' },
          { id: 'parlour', icon: BookOpen, label: 'Academy' },
          { id: 'help', icon: MessageCircle, label: 'Concierge' }
        ].map(nav => (
          <button key={nav.id} onClick={() => setActiveTab(nav.id as any)} className={`flex flex-col items-center gap-3 transition-all ${activeTab === nav.id ? 'text-pink-600 scale-110' : 'text-slate-300'}`}>
            <div className={`p-6 rounded-[2rem] transition-all ${activeTab === nav.id ? 'bg-pink-600 text-white shadow-2xl shadow-pink-200' : 'hover:bg-slate-50'}`}><nav.icon size={28}/></div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic leading-none">{nav.label}</span>
          </button>
        ))}
      </nav>

      {selectedProduct && (
        <div className="fixed inset-0 bg-white z-[10000] overflow-y-auto animate-slide-up no-scrollbar">
           <div className="sticky top-0 bg-white/95 backdrop-blur-3xl px-10 py-10 flex justify-between items-center border-b z-50">
              <button onClick={() => setSelectedProduct(null)} className="p-5 bg-slate-50 rounded-[2rem] text-slate-900 hover:bg-slate-100 transition-all active:scale-90 shadow-inner"><ArrowLeft size={32}/></button>
              <div className="text-center">
                 <h3 className="font-black text-slate-800 uppercase text-[14px] italic leading-none tracking-tight">Soundary Store</h3>
                 <p className="text-[10px] font-black text-pink-500 uppercase tracking-[0.5em] leading-none italic mt-2">Premium Collective</p>
              </div>
              <button onClick={() => toggleWishlist(selectedProduct.id!)} className={`p-5 rounded-[2rem] active:scale-90 transition-all shadow-xl ${profile.wishlist?.includes(selectedProduct.id!) ? 'bg-pink-600 text-white' : 'bg-white text-slate-300 border border-slate-50'}`}><Heart size={32} fill={profile.wishlist?.includes(selectedProduct.id!) ? 'currentColor' : 'none'}/></button>
           </div>
           
           <div className="max-w-6xl mx-auto p-10 space-y-16 pb-40">
              <div className="flex overflow-x-auto snap-x gap-8 no-scrollbar pb-8 h-[450px] md:h-[700px]">
                 {(selectedProduct.images || []).map((img, i) => (
                    <div key={i} className="min-w-[90%] md:min-w-full h-full rounded-[5.5rem] overflow-hidden shadow-2xl relative snap-center bg-slate-100 border-[15px] border-white">
                       <ImageWithShimmer src={img} alt={`${selectedProduct.name} - ${i}`} className="w-full h-full" />
                    </div>
                 ))}
                 {(!selectedProduct.images || selectedProduct.images.length === 0) && (
                   <div className="min-w-full h-full rounded-[5.5rem] bg-slate-100 flex items-center justify-center text-slate-200 border-4 border-dashed border-slate-200"><ImageIcon size={100} strokeWidth={0.5}/></div>
                 )}
              </div>

              <div className="space-y-16">
                 <div className="space-y-8">
                    <div className="flex justify-between items-end border-b border-slate-100 pb-10">
                       <span className="text-[12px] font-black text-pink-500 uppercase tracking-[0.5em] bg-pink-50 px-10 py-5 rounded-full italic">{selectedProduct.category}</span>
                       <span className="text-7xl font-black text-pink-600 tracking-tighter italic leading-none">₹{selectedProduct.price}</span>
                    </div>
                    <h1 className="text-6xl md:text-9xl font-black text-slate-900 leading-[0.85] italic uppercase tracking-tighter">{selectedProduct.name}</h1>
                 </div>

                 <div className="space-y-8">
                    <h4 className="text-[14px] font-black text-slate-400 uppercase tracking-[0.6em] italic border-b border-slate-100 pb-6">Product Narrative</h4>
                    <p className="text-2xl text-slate-600 leading-relaxed italic whitespace-pre-wrap font-medium">{selectedProduct.description}</p>
                 </div>

                 {selectedProduct.howToUse && (
                    <button onClick={() => window.open(selectedProduct.howToUse, '_blank')} className="w-full flex items-center justify-between p-14 bg-slate-900 text-white rounded-[4.5rem] font-black uppercase tracking-[0.3em] shadow-2xl group transition-all hover:bg-slate-950">
                      <div className="flex items-center gap-10"><PlayCircle size={64} className="text-pink-500 group-hover:scale-125 transition-transform duration-700"/><span className="text-xl italic uppercase tracking-[0.4em]">View Masterclass</span></div>
                      <ChevronRight size={48} className="group-hover:translate-x-6 transition-transform text-white/20"/>
                    </button>
                 )}

                 <button onClick={() => setShowOrderAlert(true)} className="w-full py-12 bg-pink-600 text-white font-black rounded-[4.5rem] text-2xl uppercase tracking-[0.5em] shadow-2xl hover:shadow-pink-200/60 active:scale-95 transition-all italic shadow-xl">Inquire Availability</button>

                 {relatedProducts.length > 0 && (
                   <div className="space-y-12 pt-24 border-t border-slate-100">
                      <div className="flex justify-between items-center">
                        <h4 className="text-4xl font-black italic uppercase tracking-tighter border-l-[12px] border-pink-600 pl-12">Related Treasures</h4>
                        <div className="flex items-center gap-4 text-pink-500 font-black uppercase text-[10px] tracking-widest italic animate-pulse">Swipe Explore <ArrowRight size={20}/></div>
                      </div>
                      <div className="flex overflow-x-auto no-scrollbar gap-10 pb-12 px-2 snap-x">
                        {relatedProducts.map(p => (
                          <div key={p.id} onClick={() => { setSelectedProduct(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="min-w-[240px] bg-white rounded-[4rem] p-6 shadow-2xl shadow-pink-100/30 border border-slate-50 group cursor-pointer hover:shadow-pink-100 transition-all duration-700 snap-center">
                            <div className="aspect-square rounded-[3rem] overflow-hidden mb-8 shadow-inner">
                              <ImageWithShimmer src={p.images?.[0]} alt={p.name} className="w-full h-full group-hover:scale-110 duration-1000" />
                            </div>
                            <h5 className="font-black text-[14px] uppercase italic truncate text-center text-slate-800 tracking-tight">{p.name}</h5>
                            <p className="text-pink-600 font-black text-2xl mt-3 text-center tracking-tighter">₹{p.price}</p>
                          </div>
                        ))}
                      </div>
                   </div>
                 )}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default CustomerApp;
