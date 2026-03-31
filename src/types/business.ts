export interface Business {
  id: string;
  userId: string;
  name: string;
  category: string;
  description?: string;
  isActive?: boolean;
  createdAt: Date;
}
