
export interface Review {
  userName: string;
  rating: number;
  comment: string;
  date: string;
}

export interface ResourceLink {
  title: string;
  url: string;
}

export interface Product {
  id?: string;
  name: string;
  price: string;
  mrp: string;
  category: string;
  images: string[];
  description: string;
  stock: 'in' | 'out';
  howToUse?: string;
  reviews?: Review[];
  createdAt?: string;
}

export interface Student {
  regId: string;
  name: string;
  batchId?: string;
  category?: string;
  time?: string;
  startDate?: string;
  mobile?: string;
  totalFees: string;
  paidFees: string;
  photo?: string;
  certificate?: boolean;
  certificationLink?: string;
  certificationDate?: string;
  resources?: ResourceLink[]; 
  updatedAt?: string;
}

export interface OnlineClass {
  id?: string;
  title: string;
  thumbnail?: string;
  resources?: ResourceLink[];
}

export interface Banner {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
}

export interface Category {
  id?: string;
  name: string;
}

export interface SupportLink {
  id?: string;
  platform: 'whatsapp' | 'call' | 'email' | 'instagram' | 'youtube' | 'other';
  label: string;
  value: string;
}

export interface UserProfile {
  name: string;
  phone: string;
  joinedAt: string;
  wishlist?: string[];
}

export type AppRole = 'user' | 'admin';
