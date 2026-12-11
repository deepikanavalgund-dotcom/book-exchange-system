import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import './index.css';

const googleId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const tree = (
  <BrowserRouter>
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <App />
          <Toaster position="top-right" toastOptions={{ className: '!rounded-xl !bg-white !text-navy-900 dark:!bg-navy-800 dark:!text-white', style: { fontSize: 14 } }} />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{googleId ? <GoogleOAuthProvider clientId={googleId}>{tree}</GoogleOAuthProvider> : tree}</React.StrictMode>
);
