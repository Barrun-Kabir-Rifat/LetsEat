import { BrowserRouter, Routes, Route } from 'react-router'
import FoodSearchPage from './pages/FoodSearchPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import Layout from './components/layout'
import AdminPage from './pages/AdminPage'
import HomePage from './pages/HomePage'
import RestaurantPage from './pages/RestaurantPage'
import LoginPage from './pages/LoginPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import VerifyEmailPage from './pages/VerifyEmailPage'
import CartPage from './pages/CartPage'
import MyOrdersPage from './pages/MyOrdersPage'
import ProfilePage from './pages/ProfilePage'
import OwnerPage from './pages/OwnerPage'
import PaymentPage from './pages/PaymentPage'
import InvoicePage from './pages/InvoicePage'
import RiderPage from './pages/RiderPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/restaurants/:id" element={<RestaurantPage />} />
          <Route path="/food" element={<FoodSearchPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/orders" element={<MyOrdersPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/my-restaurants" element={<OwnerPage />} />
          <Route path="/pay/:id" element={<PaymentPage />} />
          <Route path="/rider" element={<RiderPage />} />
          <Route path="*" element={<p className="p-8">Page not found.</p>} />
          <Route path="/invoice/:id" element={<InvoicePage />} />
          
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App