import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, CheckCircle2, AlertTriangle, AlertCircle, Users } from 'lucide-react';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';

const ManagerDashboard = () => {
  const { userRole, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && userRole !== 'manager') {
      navigate('/unauthorized');
    }
  }, [userRole, loading, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <DashboardLayout title="Manager">
      <div className="space-y-8">
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Manager Dashboard</h1>
            <p className="text-muted-foreground mt-2">
              Managing University Operations Across the Network
            </p>
          </div>
          <Button onClick={() => navigate('/admin/users')} size="lg">
            <Users className="mr-2 h-5 w-5" />
            Manage Users
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Universities</CardTitle>
              <Building2 className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">16</div>
              <p className="text-xs text-muted-foreground mt-1">Across India</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ready</CardTitle>
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">5</div>
              <p className="text-xs text-muted-foreground mt-1">90%+ readiness score</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">At Risk</CardTitle>
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-600">8</div>
              <p className="text-xs text-muted-foreground mt-1">70-89% readiness</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Critical</CardTitle>
              <AlertCircle className="h-5 w-5 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">3</div>
              <p className="text-xs text-muted-foreground mt-1">Below 70% readiness</p>
            </CardContent>
          </Card>
        </div>

        {/* University Readiness Table */}
        <Card>
          <CardHeader>
            <CardTitle>University Readiness Status</CardTitle>
            <CardDescription>Real-time status of all partnerships</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">University</th>
                    <th className="text-left py-3 px-4 font-medium">Location</th>
                    <th className="text-left py-3 px-4 font-medium">Status</th>
                    <th className="text-left py-3 px-4 font-medium">Score</th>
                    <th className="text-left py-3 px-4 font-medium">Rooms</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-muted/50 transition-colors">
                    <td className="py-3 px-4 font-medium">VIT Chennai</td>
                    <td className="py-3 px-4 text-muted-foreground">Chennai, TN</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-green-100 text-green-800">
                        Ready
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-green-600">94%</td>
                    <td className="py-3 px-4 text-muted-foreground">120/120</td>
                  </tr>
                  <tr className="border-b hover:bg-muted/50 transition-colors">
                    <td className="py-3 px-4 font-medium">BITS Pilani</td>
                    <td className="py-3 px-4 text-muted-foreground">Pilani, RJ</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-yellow-100 text-yellow-800">
                        At Risk
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-yellow-600">78%</td>
                    <td className="py-3 px-4 text-muted-foreground">85/100</td>
                  </tr>
                  <tr className="border-b hover:bg-muted/50 transition-colors">
                    <td className="py-3 px-4 font-medium">NIIT Bangalore</td>
                    <td className="py-3 px-4 text-muted-foreground">Bangalore, KA</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-red-100 text-red-800">
                        Critical
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-red-600">62%</td>
                    <td className="py-3 px-4 text-muted-foreground">45/150</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ManagerDashboard;
