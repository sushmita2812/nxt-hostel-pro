import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { 
  FileText, 
  Search, 
  Filter, 
  Eye, 
  Building, 
  Calendar,
  TrendingUp,
  TrendingDown,
  Minus,
  Image
} from 'lucide-react';

interface Inspection {
  id: string;
  overall_score: number | null;
  status: string;
  inspection_date: string;
  is_reinspection: boolean;
  parent_inspection_id: string | null;
  rooms: {
    room_number: string;
    floor: number;
    room_type: string;
    universities: {
      id: string;
      name: string;
      location: string;
    };
  };
  issues_count?: number;
  media_count?: number;
  previous_score?: number | null;
}

export default function InspectionsList() {
  const navigate = useNavigate();
  const { userRole, universityId } = useAuth();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [universities, setUniversities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUniversity, setSelectedUniversity] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    fetchInspections();
    fetchUniversities();
  }, [userRole, universityId]);

  const fetchUniversities = async () => {
    const { data } = await supabase.from('universities').select('id, name');
    if (data) setUniversities(data);
  };

  const fetchInspections = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('inspections')
        .select(`
          id,
          overall_score,
          status,
          inspection_date,
          is_reinspection,
          parent_inspection_id,
          rooms!inner (
            room_number,
            floor,
            room_type,
            universities!inner (
              id,
              name,
              location
            )
          )
        `)
        .in('status', ['submitted', 'approved'])
        .order('inspection_date', { ascending: false });

      // Filter by university for university_admin
      if (userRole === 'university_admin' && universityId) {
        query = query.eq('rooms.universities.id', universityId);
      }

      const { data: inspData, error } = await query;

      if (error) throw error;

      // Fetch counts for each inspection
      const inspectionsWithCounts = await Promise.all(
        (inspData || []).map(async (insp: any) => {
          const [issuesResult, mediaResult] = await Promise.all([
            supabase.from('issues').select('id', { count: 'exact' }).eq('inspection_id', insp.id),
            supabase.from('inspection_media').select('id', { count: 'exact' }).eq('inspection_id', insp.id)
          ]);

          // Get previous inspection score if this is a reinspection
          let previousScore = null;
          if (insp.parent_inspection_id) {
            const { data: parentInsp } = await supabase
              .from('inspections')
              .select('overall_score')
              .eq('id', insp.parent_inspection_id)
              .single();
            previousScore = parentInsp?.overall_score;
          }

          return {
            ...insp,
            issues_count: issuesResult.count || 0,
            media_count: mediaResult.count || 0,
            previous_score: previousScore
          };
        })
      );

      setInspections(inspectionsWithCounts);
    } catch (error: any) {
      console.error('Error fetching inspections:', error);
      toast.error('Failed to load inspections');
    } finally {
      setLoading(false);
    }
  };

  const filteredInspections = inspections.filter(insp => {
    const matchesSearch = 
      insp.rooms?.room_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      insp.rooms?.universities?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesUniversity = selectedUniversity === 'all' || 
      insp.rooms?.universities?.id === selectedUniversity;
    
    const matchesStatus = statusFilter === 'all' || insp.status === statusFilter;

    return matchesSearch && matchesUniversity && matchesStatus;
  });

  const getScoreBadge = (score: number | null) => {
    if (!score) return <Badge variant="secondary">N/A</Badge>;
    if (score >= 90) return <Badge className="bg-green-100 text-green-800 border-green-300">{score}%</Badge>;
    if (score >= 70) return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">{score}%</Badge>;
    return <Badge className="bg-red-100 text-red-800 border-red-300">{score}%</Badge>;
  };

  const getScoreChange = (current: number | null, previous: number | null) => {
    if (!current || !previous) return null;
    const diff = current - previous;
    if (diff > 0) return { icon: TrendingUp, color: 'text-green-600', text: `+${diff}%` };
    if (diff < 0) return { icon: TrendingDown, color: 'text-red-600', text: `${diff}%` };
    return { icon: Minus, color: 'text-gray-600', text: '0%' };
  };

  const getRoleTitle = () => {
    switch (userRole) {
      case 'super_admin': return 'Admin';
      case 'manager': return 'Manager';
      case 'university_admin': return 'University Admin';
      default: return 'Dashboard';
    }
  };

  if (loading) {
    return (
      <DashboardLayout title={getRoleTitle()}>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-pulse">📊</div>
            <p className="text-xl text-muted-foreground">Loading inspections...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={getRoleTitle()}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Inspection Reports</h1>
            <p className="text-muted-foreground">
              View all completed inspection reports with photo evidence
            </p>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search by room number or university..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              {userRole !== 'university_admin' && (
                <Select value={selectedUniversity} onValueChange={setSelectedUniversity}>
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="All Universities" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Universities</SelectItem>
                    {universities.map(uni => (
                      <SelectItem key={uni.id} value={uni.id}>{uni.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full md:w-[150px]">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="submitted">Submitted</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Stats Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{filteredInspections.length}</div>
              <div className="text-sm text-muted-foreground">Total Reports</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {filteredInspections.filter(i => (i.overall_score || 0) >= 90).length}
              </div>
              <div className="text-sm text-muted-foreground">Ready (90%+)</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-yellow-600">
                {filteredInspections.filter(i => (i.overall_score || 0) >= 70 && (i.overall_score || 0) < 90).length}
              </div>
              <div className="text-sm text-muted-foreground">At Risk (70-89%)</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">
                {filteredInspections.filter(i => (i.overall_score || 0) < 70).length}
              </div>
              <div className="text-sm text-muted-foreground">Critical (&lt;70%)</div>
            </CardContent>
          </Card>
        </div>

        {/* Inspections Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              All Inspection Reports
            </CardTitle>
            <CardDescription>
              Click on any report to view full details with photo evidence
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredInspections.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-4">📋</div>
                <p className="text-muted-foreground">No inspection reports found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-3 px-4 font-medium">Room</th>
                      <th className="text-left py-3 px-4 font-medium">University</th>
                      <th className="text-left py-3 px-4 font-medium">Date</th>
                      <th className="text-left py-3 px-4 font-medium">Score</th>
                      <th className="text-left py-3 px-4 font-medium">Progress</th>
                      <th className="text-left py-3 px-4 font-medium">Issues</th>
                      <th className="text-left py-3 px-4 font-medium">Photos</th>
                      <th className="text-left py-3 px-4 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInspections.map((inspection) => {
                      const scoreChange = getScoreChange(
                        inspection.overall_score,
                        inspection.previous_score
                      );
                      
                      return (
                        <tr 
                          key={inspection.id} 
                          className="border-b hover:bg-muted/30 transition-colors cursor-pointer"
                          onClick={() => navigate(`/reports/inspection/${inspection.id}`)}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium">Room {inspection.rooms?.room_number}</div>
                            <div className="text-xs text-muted-foreground">
                              Floor {inspection.rooms?.floor} • {inspection.rooms?.room_type?.replace(/_/g, ' ')}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <Building className="h-4 w-4 text-muted-foreground" />
                              <span>{inspection.rooms?.universities?.name}</span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {inspection.rooms?.universities?.location}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              <span>{new Date(inspection.inspection_date).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {getScoreBadge(inspection.overall_score)}
                          </td>
                          <td className="py-3 px-4">
                            {inspection.is_reinspection && scoreChange ? (
                              <div className={`flex items-center gap-1 ${scoreChange.color}`}>
                                <scoreChange.icon className="h-4 w-4" />
                                <span className="text-sm font-medium">{scoreChange.text}</span>
                              </div>
                            ) : inspection.is_reinspection ? (
                              <Badge variant="outline">Re-inspection</Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">First inspection</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant="outline">{inspection.issues_count} issues</Badge>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1">
                              <Image className="h-4 w-4 text-muted-foreground" />
                              <span>{inspection.media_count}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Button 
                              size="sm" 
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/reports/inspection/${inspection.id}`);
                              }}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
