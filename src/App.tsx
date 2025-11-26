import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Login from "./pages/Login";
import Unauthorized from "./pages/Unauthorized";
import AdminDashboard from "./pages/admin/AdminDashboard";
import UserManagement from "./pages/admin/UserManagement";
import ManagerDashboard from "./pages/manager/ManagerDashboard";
import UniversityDashboard from "./pages/university/UniversityDashboard";
import InspectorDashboard from "./pages/inspector/InspectorDashboard";
import ChangePassword from "./pages/ChangePassword";
import NotFound from "./pages/NotFound";
import NewInspection from "./pages/inspector/NewInspection";
import InspectionSession from "./pages/inspector/InspectionSession";
import InspectionReport from "./pages/inspector/InspectionReport";
import InspectionDetails from "./pages/inspector/InspectionDetails";
import InspectionsList from "./pages/shared/InspectionsList";
import ViewInspectionReport from "./pages/shared/ViewInspectionReport";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            
            {/* Super Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'manager']}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />
            
            {/* Manager Routes */}
            <Route
              path="/manager/dashboard"
              element={
                <ProtectedRoute allowedRoles={['manager']}>
                  <ManagerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/manager/inspections"
              element={
                <ProtectedRoute allowedRoles={['manager']}>
                  <InspectionsList />
                </ProtectedRoute>
              }
            />
            
            {/* University Admin Routes */}
            <Route
              path="/university/dashboard"
              element={
                <ProtectedRoute allowedRoles={['university_admin']}>
                  <UniversityDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/university/inspections"
              element={
                <ProtectedRoute allowedRoles={['university_admin']}>
                  <InspectionsList />
                </ProtectedRoute>
              }
            />

            {/* Admin Inspections Route */}
            <Route
              path="/admin/inspections"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <InspectionsList />
                </ProtectedRoute>
              }
            />

            {/* Shared Report View - accessible by all roles */}
            <Route
              path="/reports/inspection/:inspectionId"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'manager', 'university_admin', 'inspector']}>
                  <ViewInspectionReport />
                </ProtectedRoute>
              }
            />
            
            {/* Inspector Routes */}
            <Route
              path="/inspector/dashboard"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <InspectorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inspector/inspect/new"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <NewInspection />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inspector/inspect/:inspectionId"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <InspectionSession />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inspector/inspection/:inspectionId/report"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <InspectionReport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inspector/inspection/:inspectionId/session"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <InspectionSession />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inspector/inspection/:inspectionId"
              element={
                <ProtectedRoute allowedRoles={['inspector']}>
                  <InspectionDetails />
                </ProtectedRoute>
              }
            />
            
            {/* Change Password - Available to all authenticated users */}
            <Route
              path="/change-password"
              element={
                <ProtectedRoute>
                  <ChangePassword />
                </ProtectedRoute>
              }
            />
            
            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
