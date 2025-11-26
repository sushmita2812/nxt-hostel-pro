import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, CheckCircle2, AlertTriangle, AlertCircle, Users, FileText, Eye } from 'lucide-react';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { toast } from 'sonner';

interface UniversityStats {
  id: string;
  name: string;
  location: string;
  total_rooms: number;
  inspected_rooms: number;
  avg_score: number;
  ready_count: number;
  at_risk_count: number;
  critical_count: number;
}

const ManagerDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [universities, setUniversities] = useState<UniversityStats[]>([]);
  const [totalStats, setTotalStats] = useState({
    total: 0,
    ready: 0,
    atRisk: 0,
    critical: 0
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch all universities
      const { data: uniData, error: uniError } = await supabase
        .from('universities')
        .select('*')
        .order('name');

      if (uniError) throw uniError;

      // Fetch inspections with room data for each university
      const universitiesWithStats = await Promise.all(
        (uniData || []).map(async (uni) => {
          // Get rooms for this university
          const { data: rooms } = await supabase
            .from('rooms')
            .select('id')
            .eq('university_id', uni.id);

          const roomIds = rooms?.map(r => r.id) || [];

          if (roomIds.length === 0) {
            return {
              id: uni.id,
              name: uni.name,
              location: uni.location,
              total_rooms: uni.total_rooms,
              inspected_rooms: 0,
              avg_score: 0,
              ready_count: 0,
              at_risk_count: 0,
              critical_count: 0
            };
          }

          // Get latest inspections for these rooms
          const { data: inspections } = await supabase
            .from('inspections')
            .select('overall_score, room_id')
            .in('room_id', roomIds)
            .in('status', ['submitted', 'approved']);

          // Get unique room inspections (latest per room)
          const latestScores: Record<string, number> = {};
          inspections?.forEach(insp => {
            if (insp.overall_score !== null) {
              latestScores[insp.room_id] = insp.overall_score;
            }
          });

          const scores = Object.values(latestScores);
          const avgScore = scores.length > 0 
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) 
            : 0;

          return {
            id: uni.id,
            name: uni.name,
            location: uni.location,
            total_rooms: uni.total_rooms,
            inspected_rooms: scores.length,
            avg_score: avgScore,
            ready_count: scores.filter(s => s >= 90).length,
            at_risk_count: scores.filter(s => s >= 70 && s < 90).length,
            critical_count: scores.filter(s => s < 70).length
          };
        })
      );

      setUniversities(universitiesWithStats);

      // Calculate totals
      setTotalStats({
        total: universitiesWithStats.length,
        ready: universitiesWithStats.filter(u => u.avg_score >= 90).length,
        atRisk: universitiesWithStats.filter(u => u.avg_score >= 70 && u.avg_score < 90).length,
        critical: universitiesWithStats.filter(u => u.avg_score > 0 && u.avg_score < 70).length
      });
    } catch (error: any) {
      console.error('Error fetching dashboard:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (score: number) => {
    if (score === 0) return <Badge variant="secondary">Not Inspected</Badge>;
    if (score >= 90) return <Badge className="bg-green-100 text-green-800">Ready</Badge>;
    if (score >= 70) return <Badge className="bg-yellow-100 text-yellow-800">At Risk</Badge>;
    return <Badge className="bg-red-100 text-red-800">Critical</Badge>;
  };

  if (loading) {
    return (
      <DashboardLayout title="Manager">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-pulse">📊</div>
            <p className="text-xl text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </DashboardLayout>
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
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate('/manager/inspections')}>
              <FileText className="mr-2 h-5 w-5" />
              View All Reports
            </Button>
            <Button onClick={() => navigate('/admin/users')}>
              <Users className="mr-2 h-5 w-5" />
              Manage Users
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Universities</CardTitle>
              <Building2 className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{totalStats.total}</div>
              <p className="text-xs text-muted-foreground mt-1">Across India</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ready</CardTitle>
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{totalStats.ready}</div>
              <p className="text-xs text-muted-foreground mt-1">90%+ readiness score</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">At Risk</CardTitle>
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-600">{totalStats.atRisk}</div>
              <p className="text-xs text-muted-foreground mt-1">70-89% readiness</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Critical</CardTitle>
              <AlertCircle className="h-5 w-5 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">{totalStats.critical}</div>
              <p className="text-xs text-muted-foreground mt-1">Below 70% readiness</p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold">View Inspection Reports</h3>
                <p className="text-muted-foreground">Access all completed inspection reports with photo evidence and AI analysis</p>
              </div>
              <Button size="lg" onClick={() => navigate('/manager/inspections')}>
                <Eye className="mr-2 h-5 w-5" />
                Open Reports
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* University Readiness Table */}
        <Card>
          <CardHeader>
            <CardTitle>University Readiness Status</CardTitle>
            <CardDescription>Real-time status of all partnerships</CardDescription>
          </CardHeader>
          <CardContent>
            {universities.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">🏛️</div>
                <p className="text-muted-foreground">No universities found</p>
              </div>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium">University</th>
                      <th className="text-left py-3 px-4 font-medium">Location</th>
                      <th className="text-left py-3 px-4 font-medium">Status</th>
                      <th className="text-left py-3 px-4 font-medium">Avg Score</th>
                      <th className="text-left py-3 px-4 font-medium">Inspected</th>
                      <th className="text-left py-3 px-4 font-medium">Breakdown</th>
                    </tr>
                  </thead>
                  <tbody>
                    {universities.map((uni) => (
                      <tr key={uni.id} className="border-b hover:bg-muted/50 transition-colors">
                        <td className="py-3 px-4 font-medium">{uni.name}</td>
                        <td className="py-3 px-4 text-muted-foreground">{uni.location}</td>
                        <td className="py-3 px-4">
                          {getStatusBadge(uni.avg_score)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`font-bold ${
                            uni.avg_score >= 90 ? 'text-green-600' :
                            uni.avg_score >= 70 ? 'text-yellow-600' :
                            uni.avg_score > 0 ? 'text-red-600' : 'text-gray-400'
                          }`}>
                            {uni.avg_score > 0 ? `${uni.avg_score}%` : 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {uni.inspected_rooms}/{uni.total_rooms} rooms
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex gap-2">
                            {uni.ready_count > 0 && (
                              <Badge variant="outline" className="text-green-600 border-green-300">
                                ✓ {uni.ready_count}
                              </Badge>
                            )}
                            {uni.at_risk_count > 0 && (
                              <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                                ⚠ {uni.at_risk_count}
                              </Badge>
                            )}
                            {uni.critical_count > 0 && (
                              <Badge variant="outline" className="text-red-600 border-red-300">
                                ✕ {uni.critical_count}
                              </Badge>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ManagerDashboard;
