import { BrowserRouter, Route, Routes } from "react-router-dom";
import { EnquiryProvider } from "./context/EnquiryContext";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import EnquiryModal from "./components/layout/EnquiryModal";
import SearchOverlay from "./components/layout/SearchOverlay";
import Home from "./pages/Home";
import NewArrivals from "./pages/NewArrivals";
import Clothing from "./pages/Clothing";
import CategoryPage from "./pages/CategoryPage";
import ProductDetail from "./pages/ProductDetail";
import Fabrics from "./pages/Fabrics";
import FabricDetail from "./pages/FabricDetail";
import BestSellers from "./pages/BestSellers";
import FallInLove from "./pages/FallInLove";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <EnquiryProvider>
      <BrowserRouter>
        <div className="flex flex-col min-h-screen bg-brand-ivory text-brand-charcoal antialiased selection:bg-brand-gold/30 selection:text-brand-charcoal">
          <Header />
          <main className="flex-grow">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/new-arrivals" element={<NewArrivals />} />
              <Route path="/clothing" element={<Clothing />} />
              <Route path="/clothing/:category" element={<CategoryPage />} />
              <Route
                path="/clothing/:category/:slug"
                element={<ProductDetail />}
              />
              <Route path="/fabrics" element={<Fabrics />} />
              <Route path="/fabrics/:slug" element={<FabricDetail />} />
              <Route path="/best-sellers" element={<BestSellers />} />
              <Route path="/fall-in-love" element={<FallInLove />} />
              <Route path="/about-us" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
          <EnquiryModal />
          <SearchOverlay />
        </div>
      </BrowserRouter>
    </EnquiryProvider>
  );
}
