import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { DrinkDetailPage } from './pages/DrinkDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AccountPage } from './pages/AccountPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AdminPage } from './pages/AdminPage';
import { AboutPage, ContactPage } from './pages/StaticPages';

function RouterView() {
  const { currentPath } = useStore();
  const pathname = currentPath.split('?')[0];

  if (pathname === '/' || pathname === '') return <HomePage />;
  if (pathname === '/menu' || pathname === '/shop') return <ShopPage />;
  if (pathname.startsWith('/drink/')) {
    const slug = decodeURIComponent(pathname.slice('/drink/'.length));
    return <DrinkDetailPage slug={slug} />;
  }
  if (pathname === '/checkout') return <CheckoutPage />;
  if (pathname === '/account') return <AccountPage />;
  if (pathname === '/track-order') return <TrackOrderPage />;
  if (pathname === '/admin') return <AdminPage />;
  if (pathname === '/about') return <AboutPage />;
  if (pathname === '/contact') return <ContactPage />;

  return <HomePage />;
}

export default function App() {
  return (
    <StoreProvider>
      <Layout>
        <RouterView />
      </Layout>
    </StoreProvider>
  );
}
