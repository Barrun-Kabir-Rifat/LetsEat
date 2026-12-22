import { BrowserRouter, Routes, Route,  } from 'react-router'
import HomePage from './pages/HomePage'
import RestaurantPage from './pages/RestaurantPage'

function App() {
  return (
    <BrowserRouter>

      {/* <header className="bg-white px-8 py-5 shadow-sm">
        <Link
          to="/"
          className="text-3xl font-bold text-orange-600"
        >
          LetsEat
        </Link>
      </header> */}

      <Routes>
        <Route path="/" element={<HomePage />} />

        <Route
          path="/restaurants/:id"
          element={<RestaurantPage />}
        />
      </Routes>

    </BrowserRouter>
  )
}

export default App 