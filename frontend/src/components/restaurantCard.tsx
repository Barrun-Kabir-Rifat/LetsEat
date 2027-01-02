import type { Restaurant } from '../types/restaurant'
import { Link } from 'react-router'
import { Photo } from '../components/Photo'
import { Distance } from '../components/Location'
interface Props {
  restaurant: Restaurant
}

function RestaurantCard({ restaurant }: Props) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      
     <Photo path={`/restaurants/${restaurant.id}/image`} />

      <h3 className="text-xl font-bold text-gray-900">
        {restaurant.name}
      </h3>
      <Distance restaurantId={restaurant.id} />
      
      <p className="mt-2 text-sm text-gray-500">
        {restaurant.address}
      </p>

      <p className="mt-3 text-gray-600">
        {restaurant.description}
      </p>

      <span
        className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-medium ${
          restaurant.is_active
            ? 'bg-green-100 text-green-700'
            : 'bg-red-100 text-red-700'
        }`}
      >
        {restaurant.is_active ? 'Active' : 'Inactive'}
      </span>
    <Link
        to={`/restaurants/${restaurant.id}`}
        className="mt-5 block rounded-xl bg-orange-600 px-4 py-3 text-center font-semibold text-white hover:bg-orange-700"
        >
        View Menu
    </Link>
    </div>
    
  )
}

export default RestaurantCard