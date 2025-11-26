import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Download, AlertCircle, Calendar, CheckCircle2, Eye, FileText, Building } from 'lucide-react';
import { toast } from 'sonner';

interface RoomInspection {
  id: string;
  room_number: string;
  floor: number;
  room_type: string;
  latest_score: number | null;
  inspection_id: string | null;
  inspection_date: string | null;
  issues_count: number;
}

export default function UniversityDashboard() {
  const navigate = useNavigate();
  const { universityId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [university, setUniversity] = useState<any>(null);
  const [rooms, setRooms] = useState<RoomInspection[]>([]);
  const [stats, setStats] = useState({
    avgScore: 0,
    readyCount: 0,
    atRiskCount: 0,
    criticalCount: 0,
    notInspectedCount: 0,
    totalIssues: 0
  });
  const [topIssues, setTopIssues] = useState<any[]>([]);

  useEffect(() => {
    if (universityId) {
      fetchDashboardData();
    }
  }, [universityId]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch university details
      const { data: uniData, error: uniError } = await supabase
        .from('universities')
        .select('*')
        .eq('id', universityId)
        .single();

      if (uniError) throw uniError;
      setUniversity(uniData);

      // Fetch rooms with their latest inspections
      const { data: roomsData, error: roomsError } = await supabase
        .from('rooms')
        .select('*')
        .eq('university_id', universityId)
        .order('floor', { ascending: true })
        .order('room_number', { ascending: true });

      if (roomsError) throw roomsError;

      // Fetch inspections for these rooms
      const roomIds = roomsData?.map(r => r.id) || [];
      
      const { data: inspections } = await supabase
        .from('inspections')
        .select('id, room_id, overall_score, inspection_date')
        .in('room_id', roomIds)
        .in('status', ['submitted', 'approved'])
        .order('inspection_date', { ascending: false });

      // Get latest inspection per room
      const latestByRoom: Record<string, any> = {};
      inspections?.forEach(insp => {
        if (!latestByRoom[insp.room_id]) {
          latestByRoom[insp.room_id] = insp;
        }
      });

      // Fetch issue counts for inspections
      const inspectionIds = Object.values(latestByRoom).map((i: any) => i.id);
      const { data: issuesData } = await supabase
        .from('issues')
        .select('inspection_id, severity')
        .in('inspection_id', inspectionIds);

      const issuesByInspection: Record<string, number> = {};
      issuesData?.forEach(issue => {
        issuesByInspection[issue.inspection_id] = (issuesByInspection[issue.inspection_id] || 0) + 1;
      });

      // Build rooms with stats
      const roomsWithStats: RoomInspection[] = (roomsData || []).map(room => {
        const latestInsp = latestByRoom[room.id];
        return {
          id: room.id,
          room_number: room.room_number,
          floor: room.floor,
          room_type: room.room_type,
          latest_score: latestInsp?.overall_score || null,
          inspection_id: latestInsp?.id || null,
          inspection_date: latestInsp?.inspection_date || null,
          issues_count: latestInsp ? (issuesByInspection[latestInsp.id] || 0) : 0
        };
      });

      setRooms(roomsWithStats);

      // Calculate stats
      const inspectedRooms = roomsWithStats.filter(r => r.latest_score !== null);
      const scores = inspectedRooms.map(r => r.latest_score!);
      
      setStats({
        avgScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
        readyCount: scores.filter(s => s >= 90).length,
        atRiskCount: scores.filter(s => s >= 70 && s < 90).length,
        criticalCount: scores.filter(s => s < 70).length,
        notInspectedCount: roomsWithStats.filter(r => r.latest_score === null).length,
        totalIssues: Object.values(issuesByInspection).reduce((a, b) => a + b, 0)
      });

      // Fetch top critical issues
      const { data: criticalIssues } = await supabase
        .from('issues')
        .select(`
          *,
          inspections!inner (
            rooms!inner (
              room_number,
              university_id
            )
          )
        `)
        .eq('inspections.rooms.university_id', universityId)
        .in('severity', ['critical', 'high'])
        .order('created_at', { ascending: false })
        .limit(5);

      setTopIssues(criticalIssues || []);
    } catch (error: any) {
      console.error('Error fetching dashboard:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (score: number | null) => {
    if (score === null) return <Badge variant="secondary">Not Inspected</Badge>;
    if (score >= 90) return <Badge className="bg-green-100 text-green-800">Ready</Badge>;
    if (score >= 70) return <Badge className="bg-yellow-100 text-yellow-800">At Risk</Badge>;
    return <Badge className="bg-red-100 text-red-800">Critical</Badge>;
  };

  const getOverallStatus = () => {
    if (stats.avgScore >= 90) return { text: 'Ready', color: 'text-green-600', badge: 'bg-green-100 text-green-800' };
    if (stats.avgScore >= 70) return { text: 'At Risk - Action Required', color: 'text-yellow-600', badge: 'bg-yellow-100 text-yellow-800' };
    return { text: 'Critical - Immediate Action Needed', color: 'text-red-600', badge: 'bg-red-100 text-red-800' };
  };

  if (loading) {
    return (
      <DashboardLayout title="University Admin">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-pulse">🏛️</div>
            <p className="text-xl text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const overallStatus = getOverallStatus();
  const daysUntilOpening = university?.opening_date 
    ? Math.ceil((new Date(university.opening_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <DashboardLayout title="University Admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{university?.name || 'University'}</h2>
            <p className="text-muted-foreground flex items-center gap-2">
              <Building className="h-4 w-4" />
              {university?.location} • Hostel Readiness Report
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate('/university/inspections')}>
              <FileText className="mr-2 h-4 w-4" />
              View All Reports
            </Button>
            <Button className="gap-2">
              <Download className="h-4 w-4" />
              Download Report
            </Button>
          </div>
        </div>

        {/* Overall Readiness Score */}
        <Card className={`border-2 ${
          stats.avgScore >= 90 ? 'border-green-300' :
          stats.avgScore >= 70 ? 'border-yellow-300' :
          'border-red-300'
        }`}>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className={`mb-2 text-6xl font-bold ${overallStatus.color}`}>
                {stats.avgScore > 0 ? `${stats.avgScore}%` : 'N/A'}
              </div>
              <p className="text-lg font-medium">Overall Readiness</p>
              <Badge className={`mt-2 ${overallStatus.badge}`}>
                {overallStatus.text}
              </Badge>
            </div>
            <div className="mt-6 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Target: 90%</span>
                <span className="font-medium">
                  {stats.avgScore >= 90 ? 'Target met!' : `${90 - stats.avgScore}% to go`}
                </span>
              </div>
              <Progress value={stats.avgScore} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Status Breakdown */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                Ready Rooms
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-green-600">{stats.readyCount}</div>
                <div className="text-sm text-muted-foreground">/ {rooms.length} rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">90%+ quality score</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-yellow-600" />
                At Risk
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-yellow-600">{stats.atRiskCount}</div>
                <div className="text-sm text-muted-foreground">rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">70-89% quality score</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600" />
                Critical Issues
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-red-600">{stats.criticalCount}</div>
                <div className="text-sm text-muted-foreground">rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Below 70% - urgent fix</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Not Inspected</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-gray-600">{stats.notInspectedCount}</div>
                <div className="text-sm text-muted-foreground">rooms</div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Pending inspection</p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold">View All Inspection Reports</h3>
                <p className="text-muted-foreground">Access detailed reports with photo evidence for all your rooms</p>
              </div>
              <Button size="lg" onClick={() => navigate('/university/inspections')}>
                <Eye className="mr-2 h-5 w-5" />
                Open Reports
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Top Priority Issues */}
        {topIssues.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                Top Priority Issues
              </CardTitle>
              <CardDescription>
                Most critical problems requiring immediate attention
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topIssues.map((issue, i) => (
                  <div key={issue.id} className="flex items-center justify-between rounded-lg border p-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">
                          Room {issue.inspections?.rooms?.room_number}
                        </span>
                        <Badge 
                          variant={issue.severity === 'critical' ? 'destructive' : 'secondary'}
                          className="text-xs"
                        >
                          {issue.severity}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm font-medium">{issue.title}</p>
                      <p className="text-sm text-muted-foreground">{issue.description}</p>
                    </div>
                    {issue.estimated_fix_cost && (
                      <div className="text-right">
                        <p className="font-medium">₹{issue.estimated_fix_cost}</p>
                        <p className="text-xs text-muted-foreground">Est. cost</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Timeline */}
        {university?.opening_date && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Opening Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Opening Date</p>
                  <p className="text-2xl font-bold">
                    {new Date(university.opening_date).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Days Remaining</p>
                  <p className={`text-2xl font-bold ${
                    daysUntilOpening && daysUntilOpening <= 30 ? 'text-red-600' :
                    daysUntilOpening && daysUntilOpening <= 60 ? 'text-yellow-600' :
                    'text-green-600'
                  }`}>
                    {daysUntilOpening !== null ? `${daysUntilOpening} days` : 'TBD'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Room List with Quick Status */}
        <Card>
          <CardHeader>
            <CardTitle>Room Status Overview</CardTitle>
            <CardDescription>Quick view of all room inspection statuses</CardDescription>
          </CardHeader>
          <CardContent>
            {rooms.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">🏠</div>
                <p className="text-muted-foreground">No rooms found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium">Room</th>
                      <th className="text-left py-3 px-4 font-medium">Floor</th>
                      <th className="text-left py-3 px-4 font-medium">Type</th>
                      <th className="text-left py-3 px-4 font-medium">Status</th>
                      <th className="text-left py-3 px-4 font-medium">Score</th>
                      <th className="text-left py-3 px-4 font-medium">Issues</th>
                      <th className="text-left py-3 px-4 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.slice(0, 10).map((room) => (
                      <tr key={room.id} className="border-b hover:bg-muted/50 transition-colors">
                        <td className="py-3 px-4 font-medium">{room.room_number}</td>
                        <td className="py-3 px-4 text-muted-foreground">{room.floor}</td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {room.room_type?.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-4">{getStatusBadge(room.latest_score)}</td>
                        <td className="py-3 px-4">
                          <span className={`font-bold ${
                            room.latest_score === null ? 'text-gray-400' :
                            room.latest_score >= 90 ? 'text-green-600' :
                            room.latest_score >= 70 ? 'text-yellow-600' :
                            'text-red-600'
                          }`}>
                            {room.latest_score !== null ? `${room.latest_score}%` : 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {room.issues_count > 0 ? (
                            <Badge variant="outline">{room.issues_count}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {room.inspection_id && (
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => navigate(`/reports/inspection/${room.inspection_id}`)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rooms.length > 10 && (
                  <div className="text-center py-4">
                    <Button variant="outline" onClick={() => navigate('/university/inspections')}>
                      View All {rooms.length} Rooms
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
