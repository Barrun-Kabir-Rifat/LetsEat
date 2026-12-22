export interface MenuItem {
  id: number
  restaurant_id: number
  category_id: number
  name: string
  description?: string
  price: string
  is_available: boolean
  created_at: string
  updated_at: string
}