import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Building2, CheckCircle2, AlertCircle, XCircle, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const navigate = useNavigate();

  return (
    <DashboardLayout title="Super Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Network Overview</h2>
            <p className="text-muted-foreground">
              Complete visibility across all 16 university partnerships
            </p>
          </div>
          <Button onClick={() => navigate('/admin/users')} className="gap-2">
            <UserPlus className="h-4 w-4" />
            Manage Users
          </Button>
        </div>

        {/* Key Metrics */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Universities</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">16</div>
              <p className="text-xs text-muted-foreground">
                Across India
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ready</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">5</div>
              <p className="text-xs text-muted-foreground">
                90%+ readiness score
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">At Risk</CardTitle>
              <AlertCircle className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">8</div>
              <p className="text-xs text-muted-foreground">
                70-89% readiness
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Critical</CardTitle>
              <XCircle className="h-4 w-4 text-danger" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-danger">3</div>
              <p className="text-xs text-muted-foreground">
                Below 70% readiness
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Universities Table */}
        <Card>
          <CardHeader>
            <CardTitle>University Readiness</CardTitle>
            <CardDescription>
              Real-time status of all partnerships
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium">University</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Location</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Score</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Rooms</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  <tr className="hover:bg-muted/50">
                    <td className="px-4 py-3 font-medium">VIT Chennai</td>
                    <td className="px-4 py-3 text-muted-foreground">Chennai, TN</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-success text-success-foreground">Ready</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-success">94%</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">120/120</td>
                  </tr>
                  <tr className="hover:bg-muted/50">
                    <td className="px-4 py-3 font-medium">BITS Pilani</td>
                    <td className="px-4 py-3 text-muted-foreground">Pilani, RJ</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-warning text-warning-foreground">At Risk</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-warning">78%</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">85/100</td>
                  </tr>
                  <tr className="hover:bg-muted/50">
                    <td className="px-4 py-3 font-medium">NIIT Bangalore</td>
                    <td className="px-4 py-3 text-muted-foreground">Bangalore, KA</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-danger text-danger-foreground">Critical</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-danger">62%</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">45/150</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
