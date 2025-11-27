import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Building2, CheckCircle2, AlertCircle, XCircle, UserPlus, Loader2, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useCriticalIssueNotifications } from '@/hooks/useCriticalIssueNotifications';

interface UniversityStats {
  id: string;
  name: string;
  location: string;
  totalRooms: number;
  inspectedRooms: number;
  avgScore: number;
  status: 'ready' | 'at_risk' | 'critical';
  criticalIssues: number;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [universities, setUniversities] = useState<UniversityStats[]>([]);
  
  // Enable real-time critical issue notifications for super admins (all universities)
  useCriticalIssueNotifications();
  const [stats, setStats] = useState({
    total: 0,
    ready: 0,
    atRisk: 0,
    critical: 0
  });

  useEffect(() => {
    fetchDashboardData();
    
    // Set up real-time subscription
    const channel = supabase
      .channel('admin-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inspections' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, () => {
        fetchDashboardData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Fetch all universities
      const { data: universitiesData, error: uniError } = await supabase
        .from('universities')
        .select('*')
        .order('name');

      if (uniError) throw uniError;

      // Fetch all rooms with their inspections
      const { data: roomsData, error: roomsError } = await supabase
        .from('rooms')
        .select(`
          id,
          university_id,
          latest_score,
          current_status
        `);

      if (roomsError) throw roomsError;

      // Fetch critical issues count per university
      const { data: issuesData, error: issuesError } = await supabase
        .from('issues')
        .select(`
          id,
          room_id,
          severity,
          status,
          rooms!inner(university_id)
        `)
        .eq('severity', 'critical')
        .eq('status', 'open');

      if (issuesError) throw issuesError;

      // Process university stats
      const uniStats: UniversityStats[] = (universitiesData || []).map(uni => {
        const uniRooms = (roomsData || []).filter(r => r.university_id === uni.id);
        const inspectedRooms = uniRooms.filter(r => r.latest_score !== null);
        const totalScore = inspectedRooms.reduce((sum, r) => sum + (r.latest_score || 0), 0);
        const avgScore = inspectedRooms.length > 0 ? Math.round(totalScore / inspectedRooms.length) : 0;
        
        const criticalIssues = (issuesData || []).filter(
          i => (i.rooms as any)?.university_id === uni.id
        ).length;

        let status: 'ready' | 'at_risk' | 'critical' = 'critical';
        if (avgScore >= 90) status = 'ready';
        else if (avgScore >= 70) status = 'at_risk';

        return {
          id: uni.id,
          name: uni.name,
          location: uni.location,
          totalRooms: uni.total_rooms || uniRooms.length,
          inspectedRooms: inspectedRooms.length,
          avgScore,
          status,
          criticalIssues
        };
      });

      setUniversities(uniStats);
      setStats({
        total: uniStats.length,
        ready: uniStats.filter(u => u.status === 'ready').length,
        atRisk: uniStats.filter(u => u.status === 'at_risk').length,
        critical: uniStats.filter(u => u.status === 'critical').length
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ready':
        return <Badge className="bg-success text-success-foreground">Ready</Badge>;
      case 'at_risk':
        return <Badge className="bg-warning text-warning-foreground">At Risk</Badge>;
      case 'critical':
        return <Badge className="bg-destructive text-destructive-foreground">Critical</Badge>;
      default:
        return <Badge variant="secondary">Unknown</Badge>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-success';
    if (score >= 70) return 'text-warning';
    return 'text-destructive';
  };

  if (loading) {
    return (
      <DashboardLayout title="Super Admin">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Super Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Network Overview</h2>
            <p className="text-muted-foreground">
              Complete visibility across all {stats.total} university partnerships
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
              <div className="text-2xl font-bold">{stats.total}</div>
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
              <div className="text-2xl font-bold text-success">{stats.ready}</div>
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
              <div className="text-2xl font-bold text-warning">{stats.atRisk}</div>
              <p className="text-xs text-muted-foreground">
                70-89% readiness
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Critical</CardTitle>
              <XCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{stats.critical}</div>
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
                    <th className="px-4 py-3 text-left text-sm font-medium">Critical Issues</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {universities.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        No universities found. Add universities to get started.
                      </td>
                    </tr>
                  ) : (
                    universities.map(uni => (
                      <tr key={uni.id} className="hover:bg-muted/50">
                        <td className="px-4 py-3 font-medium">{uni.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{uni.location}</td>
                        <td className="px-4 py-3">{getStatusBadge(uni.status)}</td>
                        <td className="px-4 py-3">
                          <span className={`font-bold ${getScoreColor(uni.avgScore)}`}>
                            {uni.avgScore > 0 ? `${uni.avgScore}%` : 'N/A'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {uni.inspectedRooms}/{uni.totalRooms}
                        </td>
                        <td className="px-4 py-3">
                          {uni.criticalIssues > 0 ? (
                            <Badge variant="destructive">{uni.criticalIssues}</Badge>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/admin/university/${uni.id}`)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
