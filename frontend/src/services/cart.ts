export type CartItem = { menu_item_id: number; name: string; price: string; quantity: number }
export type Cart = { restaurantId: number; items: CartItem[] }

export function getCart(): Cart {
  try {
    const saved = JSON.parse(localStorage.getItem('cart') ?? '')
    if (Array.isArray(saved.items)) return saved
  } catch {
    // nothing saved yet
  }
  return { restaurantId: 0, items: [] }
}

export function saveCart(cart: Cart) {
  localStorage.setItem('cart', JSON.stringify(cart))
}

export function addToCart(
  restaurantId: number,
  item: { id: number; name: string; price: string },
): boolean {
  let cart = getCart()
  if (cart.items.length > 0 && cart.restaurantId !== restaurantId) {
    if (!confirm('Your cart has dishes from another restaurant. Start a new cart?')) return false
    cart = { restaurantId, items: [] }
  }
  cart.restaurantId = restaurantId

  const existing = cart.items.find((i) => i.menu_item_id === item.id)
  if (existing) existing.quantity = Math.min(existing.quantity + 1, 50)
  else cart.items.push({ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1 })

  saveCart(cart)
  return true
}