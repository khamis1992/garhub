import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

// Components
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import ErrorBoundary from '@/components/ui/ErrorBoundary';

// Layout components
import Layout from '@/components/layout/Layout';
import AuthLayout from '@/components/layout/AuthLayout';

// Lazy load pages
const HomePage = React.lazy(() => import('@/pages/Home'));
const LoginPage = React.lazy(() => import('@/pages/auth/Login'));
const RegisterPage = React.lazy(() => import('@/pages/auth/Register'));
const ForgotPasswordPage = React.lazy(() => import('@/pages/auth/ForgotPassword'));
const DashboardPage = React.lazy(() => import('@/pages/dashboard/Overview'));
const InventoryPage = React.lazy(() => import('@/pages/dashboard/Inventory'));
const AnalyticsPage = React.lazy(() => import('@/pages/dashboard/Analytics'));
const PartsSearchPage = React.lazy(() => import('@/pages/parts/Search'));
const PartDetailsPage = React.lazy(() => import('@/pages/parts/Details'));
const PartsComparePage = React.lazy(() => import('@/pages/parts/Compare'));
const ProfilePage = React.lazy(() => import('@/pages/profile/Settings'));
const OrdersPage = React.lazy(() => import('@/pages/profile/Orders'));
const NotFoundPage = React.lazy(() => import('@/pages/NotFound'));
const ServerErrorPage = React.lazy(() => import('@/pages/ServerError'));

// Hooks
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useDirection } from '@/store/settingsStore';

// Animation variants
const pageVariants = {
  initial: {
    opacity: 0,
    y: 20,
  },
  in: {
    opacity: 1,
    y: 0,
  },
  out: {
    opacity: 0,
    y: -20,
  },
};

const pageTransition = {
  type: 'tween',
  ease: 'anticipate',
  duration: 0.3,
};

// Protected Route component
const ProtectedRoute: React.FC<{ children: React.ReactNode; requiredRole?: string }> = ({
  children,
  requiredRole,
}) => {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRole && user?.role?.name !== requiredRole) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

// Public Route component (redirects to dashboard if authenticated)
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (isAuthenticated) {
    const from = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
};

// App component
const App: React.FC = () => {
  const { isLoading: authLoading } = useAuthStore();
  const { theme, language } = useSettingsStore();
  const direction = useDirection();

  // Apply theme and direction to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [theme, language, direction]);

  // Show loading spinner while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className={`min-h-screen ${direction === 'rtl' ? 'rtl' : 'ltr'}`}>
        <AnimatePresence mode="wait">
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <LoadingSpinner size="lg" />
              </div>
            }
          >
            <Routes location={location} key={location.pathname}>
              {/* Public routes */}
              <Route
                path="/"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <HomePage />
                    </motion.div>
                  </Layout>
                }
              />

              <Route
                path="/parts/search"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <PartsSearchPage />
                    </motion.div>
                  </Layout>
                }
              />

              <Route
                path="/parts/:id"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <PartDetailsPage />
                    </motion.div>
                  </Layout>
                }
              />

              <Route
                path="/parts/compare"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <PartsComparePage />
                    </motion.div>
                  </Layout>
                }
              />

              {/* Auth routes */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <AuthLayout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <LoginPage />
                      </motion.div>
                    </AuthLayout>
                  </PublicRoute>
                }
              />

              <Route
                path="/register"
                element={
                  <PublicRoute>
                    <AuthLayout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <RegisterPage />
                      </motion.div>
                    </AuthLayout>
                  </PublicRoute>
                }
              />

              <Route
                path="/forgot-password"
                element={
                  <PublicRoute>
                    <AuthLayout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <ForgotPasswordPage />
                      </motion.div>
                    </AuthLayout>
                  </PublicRoute>
                }
              />

              {/* Protected routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Layout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <DashboardPage />
                      </motion.div>
                    </Layout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/dashboard/inventory"
                element={
                  <ProtectedRoute requiredRole="dealer">
                    <Layout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <InventoryPage />
                      </motion.div>
                    </Layout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/dashboard/analytics"
                element={
                  <ProtectedRoute requiredRole="dealer">
                    <Layout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <AnalyticsPage />
                      </motion.div>
                    </Layout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Layout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <ProfilePage />
                      </motion.div>
                    </Layout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/orders"
                element={
                  <ProtectedRoute>
                    <Layout>
                      <motion.div
                        initial="initial"
                        animate="in"
                        exit="out"
                        variants={pageVariants}
                        transition={pageTransition}
                      >
                        <OrdersPage />
                      </motion.div>
                    </Layout>
                  </ProtectedRoute>
                }
              />

              {/* Error routes */}
              <Route
                path="/500"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <ServerErrorPage />
                    </motion.div>
                  </Layout>
                }
              />

              {/* 404 route */}
              <Route
                path="*"
                element={
                  <Layout>
                    <motion.div
                      initial="initial"
                      animate="in"
                      exit="out"
                      variants={pageVariants}
                      transition={pageTransition}
                    >
                      <NotFoundPage />
                    </motion.div>
                  </Layout>
                }
              />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </div>
    </ErrorBoundary>
  );
};

export default App;