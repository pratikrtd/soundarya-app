
import React, { useState, useEffect, useRef } from 'react';
import { 
  onSnapshot, collection, addDoc, setDoc, doc, deleteDoc 
} from 'firebase/firestore';
import { 
  ref, uploadBytes, getDownloadURL 
} from 'firebase/storage';
import { 
  LayoutDashboard, Image as ImageIcon, ClipboardList, Users, 
  UploadCloud, Loader2, Camera, Trash2, Phone, UserCheck, 
  BarChart3, AlertCircle, X, CheckCircle2, PlayCircle, Edit3, Plus, Tags, ArrowLeft, ArrowRight, Link as LinkIcon,
  MessageCircle, Mail, Instagram, Youtube, Calendar, GripVertical, Check
} from 'lucide-react';
import { db, storage, APP_ID } from '../services/firebase';
import { Product, Student, Banner, UserProfile, OnlineClass, Category, ResourceLink, SupportLink } from '../types';

interface Props {
  user: any;
  onExitAdmin: () => void;
}

const AdminApp: React.FC<Props> = ({ user, onExitAdmin }) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'banners' | 'inventory' | 'students' | 'classes' | 'categories' | 'support'>('dashboard');
  const [products, setProducts] = useState<Product[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<OnlineClass[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [supportLinks, setSupportLinks] = useState<SupportLink[]>([]);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newItem, setNewItem] = useState<Product>({ name: '', price: '', mrp: '', category: 'Beauty', images: [], description: '', stock: 'in', howToUse: '' });
  const [newBanner, setNewBanner] = useState<Banner>({ title: '', subtitle: '', imageUrl: '' });
  const [newStudent, setNewStudent] = useState<Student>({ regId: '', name: '', totalFees: '', paidFees: '', photo: '', certificate: false, resources: [], mobile: '', startDate: '', certificationLink: '', certificationDate: '' });
  const [newClass, setNewClass] = useState<OnlineClass>({ title: '', resources: [], thumbnail: '' });
  const [newSupport, setNewSupport] = useState<SupportLink>({ platform: 'whatsapp', label: '', value: '' });
  
  const [tempRes, setTempRes] = useState<ResourceLink>({ title: '', url: '' });
  const [tempClassRes, setTempClassRes] = useState<ResourceLink>({ title: '', url: '' });
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{col: string, id: string} | null>(null);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const studentPhotoRef = useRef<HTMLInputElement>(null);
  const classThumbRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    const unsubP = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'products'), (s) => setProducts(s.docs.map(d => ({id: d.id, ...d.data()})) as Product[]));
    const unsubS = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'students'), (s) => setStudents(s.docs.map(d => ({id: d.id, ...d.data()})) as Student[]));
    const unsubB = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'banners'), (s) => setBanners(s.docs.map(d => ({id: d.id, ...d.data()})) as Banner[]));
    const unsubC = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'customers'), (s) => setCustomers(s.docs.map(d => ({...d.data()})) as UserProfile[]));
    const unsubL = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'classes'), (s) => setClasses(s.docs.map(d => ({id: d.id, ...d.data()})) as OnlineClass[]));
    const unsubCat = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'categories'), (s) => setCategories(s.docs.map(d => ({id: d.id, ...d.data()})) as Category[]));
    const unsubSupp = onSnapshot(collection(db, 'artifacts', APP_ID, 'public', 'data', 'support'), (s) => setSupportLinks(s.docs.map(d => ({id: d.id, ...d.data()})) as SupportLink[]));
    return () => { unsubP(); unsubS(); unsubB(); unsubC(); unsubL(); unsubCat(); unsubSupp(); };
  }, [user]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: string) => {
    const files = Array.from(e.target.files || []) as File[];
    if (!files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const storageRef = ref(storage, `artifacts/${APP_ID}/public/assets/${type}/${Date.now()}_${file.name}`);
        const snap = await uploadBytes(storageRef, file);
        const url = await getDownloadURL(snap.ref);
        urls.push(url);
      }
      if (type === 'products') setNewItem(prev => ({ ...prev, images: [...prev.images, ...urls] }));
      if (type === 'banners') setNewBanner(prev => ({ ...prev, imageUrl: urls[0] }));
      if (type === 'students') setNewStudent(prev => ({ ...prev, photo: urls[0] }));
      if (type === 'classes') setNewClass(prev => ({ ...prev, thumbnail: urls[0] }));
    } catch (err) { console.error(err); }
    setUploading(false);
  };

  const onDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const onDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null) return;
    const newImages = [...newItem.images];
    const draggedItem = newImages[draggedIdx];
    newImages.splice(draggedIdx, 1);
    newImages.splice(index, 0, draggedItem);
    setNewItem({ ...newItem, images: newImages });
    setDraggedIdx(null);
  };

  const pushToDatabase = async (colName: string, data: any, clearFn: () => void) => {
    setSyncing(true);
    try {
      if (editingId) {
        await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', colName, editingId), {...data, updatedAt: new Date().toISOString()});
        setEditingId(null);
      } else {
        const colRef = collection(db, 'artifacts', APP_ID, 'public', 'data', colName);
        const docId = data.regId || undefined;
        if (docId) await setDoc(doc(colRef, docId), {...data, createdAt: new Date().toISOString()});
        else await addDoc(colRef, {...data, createdAt: new Date().toISOString()});
      }
      clearFn();
      setSyncSuccess(true);
      setTimeout(() => setSyncSuccess(false), 3000);
    } catch (err) { console.error(err); }
    setSyncing(false);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', itemToDelete.col, itemToDelete.id));
      setItemToDelete(null);
    } catch (err) { console.error(err); }
  };

  const editItem = (type: string, item: any) => {
    setEditingId(item.id || item.regId);
    if (type === 'inventory') { setNewItem(item); setActiveTab('inventory'); }
    if (type === 'banners') { setNewBanner(item); setActiveTab('banners'); }
    if (type === 'students') { setNewStudent(item); setActiveTab('students'); }
    if (type === 'classes') { setNewClass(item); setActiveTab('classes'); }
    if (type === 'support') { setNewSupport(item); setActiveTab('support'); }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-['Plus_Jakarta_Sans'] overflow-x-hidden">
      <div className="w-full md:w-80 bg-slate-900 p-8 flex flex-col gap-10 border-r border-slate-800 shadow-2xl z-10 shrink-0">
        <div className="flex items-center gap-4 cursor-pointer" onClick={onExitAdmin}>
          <div className="w-12 h-12 bg-pink-600 rounded-2xl flex items-center justify-center shadow-lg"><LayoutDashboard size={24}/></div>
          <div>
            <h1 className="text-xl font-black text-white italic uppercase tracking-tighter leading-none">Soundary Master</h1>
            <p className="text-[10px] font-bold text-pink-500 uppercase tracking-widest mt-1">Exit Console</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 overflow-y-auto no-scrollbar">
          {[
            { id: 'dashboard', icon: BarChart3, label: 'Analytics' },
            { id: 'banners', icon: ImageIcon, label: 'Banners' },
            { id: 'inventory', icon: ClipboardList, label: 'Inventory' },
            { id: 'categories', icon: Tags, label: 'Categories' },
            { id: 'students', icon: Users, label: 'Academy' },
            { id: 'classes', icon: PlayCircle, label: 'Classes' },
            { id: 'support', icon: Phone, label: 'Support Center' }
          ].map(tab => (
            <button key={tab.id} onClick={() => {setActiveTab(tab.id as any); setEditingId(null);}} 
              className={`p-5 rounded-2xl flex items-center gap-5 text-[10px] font-black uppercase transition-all tracking-widest ${activeTab === tab.id ? 'bg-pink-600 text-white shadow-xl shadow-pink-900/20' : 'text-slate-500 hover:bg-slate-800'}`}>
              <tab.icon size={18}/> {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 p-6 md:p-14 overflow-y-auto max-h-screen no-scrollbar relative bg-slate-950">
        {/* Modern Toast Notification for Sync Status */}
        <div className={`fixed top-10 right-10 z-[100000] transition-all duration-700 transform ${syncing || syncSuccess ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0 pointer-events-none'}`}>
           <div className={`flex items-center gap-4 px-8 py-5 rounded-[2rem] shadow-2xl backdrop-blur-3xl border ${syncSuccess ? 'bg-green-600/90 border-green-400' : 'bg-pink-600/90 border-pink-400'}`}>
              {syncing ? <Loader2 className="animate-spin text-white" size={24}/> : <CheckCircle2 className="text-white" size={24}/>}
              <span className="text-[10px] font-black uppercase tracking-widest text-white italic">
                {syncing ? 'Syncing Database...' : 'Database Synchronized!'}
              </span>
           </div>
        </div>

        {itemToDelete && (
          <div className="fixed inset-0 z-[10000] bg-black/90 flex items-center justify-center p-6 backdrop-blur-md animate-fade-in">
            <div className="bg-slate-900 border border-slate-800 p-12 rounded-[4rem] max-w-sm w-full text-center space-y-6 animate-slide-up">
              <AlertCircle size={48} className="text-red-500 mx-auto" />
              <h3 className="text-2xl font-black uppercase italic tracking-tighter text-white">Confirm Removal</h3>
              <p className="text-slate-500 text-sm">This action cannot be undone. Are you sure?</p>
              <div className="flex gap-4">
                <button onClick={() => setItemToDelete(null)} className="flex-1 py-4 bg-slate-800 rounded-2xl font-black uppercase text-[10px] text-white">Cancel</button>
                <button onClick={confirmDelete} className="flex-1 py-4 bg-red-600 rounded-2xl font-black uppercase text-[10px] text-white">Delete</button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-12 animate-slide-up">
            <div className="bg-slate-900 p-10 rounded-[4rem] border border-slate-800 space-y-10 shadow-2xl">
              <div className="flex justify-between items-center">
                <h3 className="text-3xl font-black text-pink-500 italic uppercase">{editingId ? 'Update Piece' : 'Add Piece'}</h3>
                {editingId && (
                  <button onClick={() => { setEditingId(null); setNewItem({ name: '', price: '', mrp: '', category: 'Beauty', images: [], description: '', stock: 'in', howToUse: '' }); }} className="p-3 bg-slate-800 rounded-2xl hover:bg-slate-700 text-white transition-all shadow-xl"><X size={20}/></button>
                )}
              </div>
              
              <div className="space-y-6">
                <div className="flex justify-between items-center px-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 italic">Visual Assets</label>
                  {uploading && <div className="flex items-center gap-3 text-pink-500"><Loader2 className="animate-spin" size={18}/><span className="text-[8px] font-black uppercase tracking-widest animate-pulse">Uploading Photos...</span></div>}
                </div>
                <div className="min-h-64 border-4 border-dashed border-slate-800 rounded-[3rem] p-8 bg-slate-950 flex flex-wrap gap-8 items-center">
                  {(newItem.images || []).map((img, i) => (
                    <div 
                      key={img} // Use the actual image URL as key to prevent visual ghosting
                      draggable 
                      onDragStart={(e) => onDragStart(e, i)}
                      onDragOver={onDragOver}
                      onDrop={(e) => onDrop(e, i)}
                      className="relative w-44 h-44 rounded-[2.5rem] overflow-hidden border-4 border-white/5 cursor-move group animate-slide-up shadow-2xl bg-slate-800"
                    >
                      <img src={img} className="w-full h-full object-cover transition-transform group-hover:scale-110" loading="lazy" />
                      <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-all flex flex-col items-center justify-center gap-4">
                        <div className="flex gap-3">
                           <button onClick={(e) => { e.stopPropagation(); setNewItem(prev => ({...prev, images: prev.images.filter((_, idx) => idx !== i)})); }} className="p-4 bg-red-600 rounded-2xl shadow-xl hover:scale-110 active:scale-95 transition-all">
                             <Trash2 size={20} className="text-white"/>
                           </button>
                           <div className="p-4 bg-white/20 rounded-2xl"><GripVertical size={20}/></div>
                        </div>
                        <span className="text-[9px] font-black uppercase text-white/70 tracking-widest">{i === 0 ? 'Cover' : `Slide ${i+1}`}</span>
                      </div>
                    </div>
                  ))}
                  <button onClick={() => fileInputRef.current?.click()} className="w-44 h-44 rounded-[2.5rem] border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500 hover:text-pink-500 hover:border-pink-500 transition-all gap-4 bg-slate-900 shadow-inner group">
                    <div className="p-5 bg-slate-800 rounded-[1.5rem] group-hover:bg-pink-600/20 transition-colors shadow-2xl">
                       {uploading ? <Loader2 className="animate-spin" size={32}/> : <Plus size={32}/>}
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest italic">Add Visual</span>
                  </button>
                  <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => handleFileUpload(e, 'products')} multiple accept="image/*" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-slate-600 ml-6 italic tracking-widest">Product Name</label>
                  <input className="w-full bg-slate-800 p-8 rounded-[2.5rem] font-black text-lg outline-none border-2 border-transparent focus:border-pink-500 transition-all text-white shadow-inner" placeholder="Foundation Silk..." value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-slate-600 ml-6 italic tracking-widest">Category</label>
                  <select className="w-full bg-slate-800 p-8 rounded-[2.5rem] font-black text-slate-400 outline-none border-2 border-transparent focus:border-pink-500 shadow-inner" value={newItem.category} onChange={e => setNewItem({...newItem, category: e.target.value})}>
                    <option value="">Select Category</option>
                    {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-slate-600 ml-6 italic tracking-widest">Price (₹)</label>
                  <input className="w-full bg-slate-800 p-8 rounded-[2.5rem] font-black text-lg outline-none border-2 border-transparent focus:border-pink-500 text-white shadow-inner" placeholder="2499" value={newItem.price} onChange={e => setNewItem({...newItem, price: e.target.value})} />
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-slate-600 ml-6 italic tracking-widest">Tutorial Link</label>
                  <input className="w-full bg-slate-800 p-8 rounded-[2.5rem] font-black text-sm outline-none border-2 border-transparent focus:border-pink-500 text-white shadow-inner" placeholder="YouTube URL" value={newItem.howToUse} onChange={e => setNewItem({...newItem, howToUse: e.target.value})} />
                </div>
                <div className="md:col-span-2 space-y-3">
                  <label className="text-[9px] font-black uppercase text-slate-600 ml-6 italic tracking-widest">Description</label>
                  <textarea className="w-full bg-slate-800 p-10 rounded-[3.5rem] font-black text-sm h-48 outline-none border-2 border-transparent focus:border-pink-500 text-white shadow-inner leading-relaxed" placeholder="Describe the artisan detail..." value={newItem.description} onChange={e => setNewItem({...newItem, description: e.target.value})} />
                </div>
              </div>
              <button onClick={() => pushToDatabase('products', newItem, () => setNewItem({ name: '', price: '', mrp: '', category: 'Beauty', images: [], description: '', stock: 'in', howToUse: '' }))} className="w-full py-10 bg-pink-600 text-white font-black rounded-[4rem] uppercase tracking-[0.4em] shadow-2xl hover:bg-pink-700 active:scale-[0.98] transition-all flex items-center justify-center gap-6 italic shadow-xl disabled:opacity-50" disabled={syncing}>
                {syncing ? <Loader2 className="animate-spin" /> : <Check size={32}/>}
                {editingId ? 'Sync Updates' : 'Publish Collection'}
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-10">
              {products.map(p => (
                <div key={p.id} className="bg-slate-900 rounded-[4rem] p-6 border border-slate-800 group relative shadow-2xl hover:shadow-pink-900/10 transition-all duration-700">
                   <div className="aspect-square w-full rounded-[3rem] overflow-hidden mb-8 bg-slate-950 border-4 border-white/5 shadow-inner flex items-center justify-center">
                     {p.images?.[0] ? (
                       <img key={p.images[0]} src={p.images[0]} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" loading="lazy" />
                     ) : (
                       <div className="flex flex-col items-center gap-2 text-slate-800">
                         <ImageIcon size={48} />
                         <span className="text-[8px] font-black uppercase">No Photo</span>
                       </div>
                     )}
                   </div>
                   <h4 className="font-black italic uppercase truncate leading-none text-white text-center mb-4 tracking-tight px-2">{p.name}</h4>
                   <p className="text-pink-500 font-black text-2xl mt-2 text-center tracking-tighter">₹{p.price}</p>
                   <div className="flex gap-3 mt-8 opacity-0 group-hover:opacity-100 transition-all translate-y-4 group-hover:translate-y-0">
                     <button onClick={() => editItem('inventory', p)} className="flex-1 py-5 bg-white/10 rounded-[2rem] text-[10px] font-black uppercase tracking-widest text-white hover:bg-pink-600 transition-all shadow-2xl">Modify</button>
                     <button onClick={() => setItemToDelete({col: 'products', id: p.id!})} className="p-5 bg-red-600/10 text-red-600 rounded-[2rem] hover:bg-red-600 hover:text-white transition-all shadow-xl"><Trash2 size={24}/></button>
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dashboards and other tabs keep their high-quality styles but benefit from the new Sync Toast */}
        {activeTab === 'dashboard' && (
           <div className="space-y-12 animate-slide-up">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                 <div className="bg-slate-900 p-12 rounded-[4rem] border border-slate-800 shadow-2xl space-y-4">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">Inventory Size</p>
                    <p className="text-6xl font-black italic tracking-tighter text-white leading-none">{products.length}</p>
                    <p className="text-[8px] font-black text-pink-500 uppercase italic">Artisan Collections</p>
                 </div>
                 <div className="bg-slate-900 p-12 rounded-[4rem] border border-slate-800 shadow-2xl space-y-4">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">Academy Members</p>
                    <p className="text-6xl font-black italic tracking-tighter text-blue-500 leading-none">{students.length}</p>
                    <p className="text-[8px] font-black text-blue-400 uppercase italic">Verified Students</p>
                 </div>
                 <div className="bg-slate-900 p-12 rounded-[4rem] border border-slate-800 shadow-2xl space-y-4">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">Banner Campaigns</p>
                    <p className="text-6xl font-black italic tracking-tighter text-green-500 leading-none">{banners.length}</p>
                    <p className="text-[8px] font-black text-green-400 uppercase italic">Live Spotlights</p>
                 </div>
              </div>
           </div>
        )}
      </div>
    </div>
  );
};

export default AdminApp;
