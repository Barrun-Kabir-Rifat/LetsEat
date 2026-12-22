import type { Restaurant } from '../types/restaurant'
import type { MenuItem } from '../types/menuItem'
export async function getRestaurants(): Promise<Restaurant[]> {
  const response = await fetch('/api/v1/restaurants')

  if (!response.ok) {
    throw new Error('Failed to fetch restaurants')
  }

  const result = await response.json()

  return result.data ?? []
}

export async function getRestaurantById(
  id: string
): Promise<Restaurant> {
  const response = await fetch(`/api/v1/restaurants/${id}`)

  if (!response.ok) {
    throw new Error('Restaurant not found')
  }

  const result = await response.json()

  return result.data
}

export async function getMenuItems(
  id: string
): Promise<MenuItem[]> {
  const response = await fetch(
    `/api/v1/restaurants/${id}/menu-items`
  )

  if (!response.ok) {
    throw new Error('Failed to fetch menu items')
  }

  const result = await response.json()

  return result.data ?? []
}