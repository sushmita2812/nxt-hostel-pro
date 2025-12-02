import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Download, 
  Printer, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Camera,
  Calendar,
  MapPin,
  User,
  Building
} from 'lucide-react';

interface CategoryScore {
  score: number;
  status: string;
  notes: string;
}

interface DetailedFinding {
  category: string;
  item: string;
  status: string;
  issue?: string;
  severity?: string;
  recommendation?: string;
}

interface Recommendation {
  priority: string;
  action: string;
  estimatedCost?: string;
  timeframe?: string;
}

interface AIAnalysis {
  summary?: {
    overallScore: number;
    status: string;
    totalIssues: number;
    criticalIssues: number;
    highIssues: number;
    mediumIssues: number;
    lowIssues: number;
  };
  executiveSummary?: string;
  categoryScores?: Record<string, CategoryScore>;
  detailedFindings?: DetailedFinding[];
  recommendations?: Recommendation[];
  conclusion?: string;
  hostelType?: string;
  block?: string;
}

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  timestamp: string;
  mediaUrl?: string;
  mediaType?: string;
}

export default function InspectionReport() {
  const { inspectionId } = useParams();
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [inspection, setInspection] = useState<any>(null);
  const [issues, setIssues] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pastInspections, setPastInspections] = useState<any[]>([]);

  useEffect(() => {
    if (inspectionId) {
      fetchInspectionReport();
    }
  }, [inspectionId]);

  const fetchInspectionReport = async () => {
    try {
      const { data: inspData, error: inspError } = await supabase
        .from('inspections')
        .select(`
          *,
          rooms (
            id,
            room_number,
            room_type,
            floor,
            capacity,
            has_ac,
            universities (name, location)
          )
        `)
        .eq('id', inspectionId)
        .single();

      if (inspError) throw inspError;

      setInspection(inspData);

      // Fetch past inspections for the same room (for reinspection comparison)
      if (inspData.rooms?.id) {
        const { data: pastData } = await supabase
          .from('inspections')
          .select(`
            *,
            rooms (room_number, universities (name))
          `)
          .eq('room_id', inspData.rooms.id)
          .neq('id', inspectionId)
          .order('inspection_date', { ascending: false });

        if (pastData && pastData.length > 0) {
          // Fetch issues for each past inspection
          const pastWithIssues = await Promise.all(pastData.map(async (pi) => {
            const { data: pastIssues } = await supabase
              .from('issues')
              .select('*')
              .eq('inspection_id', pi.id);
            return { ...pi, issues: pastIssues || [] };
          }));
          setPastInspections(pastWithIssues);
        }
      }

      // Fetch all media from inspection_media table
      const { data: mediaData, error: mediaError } = await supabase
        .from('inspection_media')
        .select('*')
        .eq('inspection_id', inspectionId)
        .order('uploaded_at', { ascending: true });

      if (!mediaError && mediaData) {
        setMedia(mediaData);
      }

      // Fetch issues
      const { data: issuesData, error: issuesError } = await supabase
        .from('issues')
        .select('*')
        .eq('inspection_id', inspectionId)
        .order('severity', { ascending: true });

      if (issuesError) throw issuesError;
      setIssues(issuesData || []);

    } catch (error) {
      console.error('Error fetching report:', error);
      toast.error('Failed to load inspection report');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getMediaUrl = (path: string) => {
    const { data } = supabase.storage.from('inspection-media').getPublicUrl(path);
    return data.publicUrl;
  };

  if (loading || !inspection) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-pulse">📊</div>
          <p className="text-xl text-muted-foreground">Loading inspection report...</p>
        </div>
      </div>
    );
  }

  const aiAnalysis: AIAnalysis = inspection.ai_analysis || {};
  const chatHistory: ChatMessage[] = inspection.manual_checklist?.chatHistory || [];
  const score = inspection.overall_score || aiAnalysis.summary?.overallScore || 0;
  
  const getStatusColor = (score: number) => {
    if (score >= 90) return { bg: 'bg-green-500', text: 'text-green-600', label: 'Excellent' };
    if (score >= 70) return { bg: 'bg-yellow-500', text: 'text-yellow-600', label: 'Needs Attention' };
    return { bg: 'bg-red-500', text: 'text-red-600', label: 'Critical Issues' };
  };

  const statusInfo = getStatusColor(score);
  
  const criticalIssues = issues.filter(i => i.severity === 'critical');
  const highIssues = issues.filter(i => i.severity === 'high');
  const mediumIssues = issues.filter(i => i.severity === 'medium');
  const lowIssues = issues.filter(i => i.severity === 'low');

  // Get media from chat history
  const chatMedia = chatHistory.filter(m => m.mediaUrl);

  const displayRoomType = (aiAnalysis as any)?.roomType ||
    inspection.rooms?.room_type?.replace(/_/g, ' ');

  const getSeverityBadge = (severity: string) => {
    const colors: Record<string, string> = {
      critical: 'bg-red-100 text-red-800 border-red-300',
      high: 'bg-orange-100 text-orange-800 border-orange-300',
      medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      low: 'bg-blue-100 text-blue-800 border-blue-300'
    };
    return colors[severity] || 'bg-gray-100 text-gray-800';
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      flooring: '🏠',
      walls: '🧱',
      ceiling: '🔝',
      windows: '🪟',
      doors: '🚪',
      electrical: '⚡',
      plumbing: '🚿',
      furniture: '🛏️',
      bathroom: '🚽',
      safety: '🔥',
      cleanliness: '🧹'
    };
    return icons[category.toLowerCase()] || '📋';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted print:bg-white">
      {/* Header */}
      <div className="bg-primary text-primary-foreground p-3 sm:p-4 print:bg-white print:text-black print:border-b-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="text-primary-foreground hover:bg-primary-foreground/10 print:hidden shrink-0"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold flex items-center gap-2 truncate">
                Inspection Report
                {inspection.is_reinspection && (
                  <Badge className="bg-amber-500 text-white text-xs">Reinspect</Badge>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-primary-foreground/70 print:text-gray-600 truncate">
                Room {inspection.rooms?.room_number} • {inspection.rooms?.universities?.name}
              </p>
            </div>
          </div>
          <div className="flex gap-2 print:hidden shrink-0">
            <Button variant="secondary" size="sm" onClick={handlePrint} className="text-xs sm:text-sm">
              <Printer className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">Print</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-3 sm:p-6 space-y-4 sm:space-y-6">
        {/* Score Overview */}
        <Card className="overflow-hidden">
          <div className={`h-2 ${statusInfo.bg}`} />
          <CardContent className="p-4 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {/* Score */}
              <div className="text-center">
                <div className={`text-5xl sm:text-7xl font-black ${statusInfo.text}`}>
                  {score}%
                </div>
                <div className={`text-lg sm:text-xl font-semibold ${statusInfo.text}`}>
                  {statusInfo.label}
                </div>
                <div className="mt-2 h-2 sm:h-3 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`h-full ${statusInfo.bg} transition-all duration-1000`}
                    style={{ width: `${score}%` }}
                  />
                </div>
              </div>

              {/* Issues Summary */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div className="bg-red-50 dark:bg-red-950/20 rounded-lg p-2 sm:p-3 text-center border border-red-200 dark:border-red-800">
                  <div className="text-2xl sm:text-3xl font-bold text-red-600">{criticalIssues.length}</div>
                  <div className="text-xs text-red-700">Critical</div>
                </div>
                <div className="bg-orange-50 dark:bg-orange-950/20 rounded-lg p-2 sm:p-3 text-center border border-orange-200 dark:border-orange-800">
                  <div className="text-2xl sm:text-3xl font-bold text-orange-600">{highIssues.length}</div>
                  <div className="text-xs text-orange-700">High</div>
                </div>
                <div className="bg-yellow-50 dark:bg-yellow-950/20 rounded-lg p-2 sm:p-3 text-center border border-yellow-200 dark:border-yellow-800">
                  <div className="text-2xl sm:text-3xl font-bold text-yellow-600">{mediumIssues.length}</div>
                  <div className="text-xs text-yellow-700">Medium</div>
                </div>
                <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-2 sm:p-3 text-center border border-blue-200 dark:border-blue-800">
                  <div className="text-2xl sm:text-3xl font-bold text-blue-600">{lowIssues.length}</div>
                  <div className="text-xs text-blue-700">Low</div>
                </div>
              </div>

              {/* Room Info */}
              <div className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2">
                  <Building className="w-3 h-3 sm:w-4 sm:h-4 text-muted-foreground" />
                  <span className="font-medium truncate">{inspection.rooms?.universities?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-muted-foreground" />
                  <span className="truncate">{inspection.rooms?.universities?.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-3 h-3 sm:w-4 sm:h-4 text-muted-foreground" />
                  <span className="text-xs sm:text-sm">{new Date(inspection.inspection_date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Floor:</span>
                  <span className="font-semibold">{inspection.rooms?.floor}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Room:</span>
                  <span className="font-semibold">{inspection.rooms?.room_number}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-muted-foreground">Type:</span>
                  <Badge variant="outline" className="text-xs">{inspection.rooms?.room_type?.replace(/_/g, ' ')}</Badge>
                </div>
                {aiAnalysis.hostelType && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-muted-foreground">Hostel:</span>
                    <Badge variant="outline" className="text-xs">{aiAnalysis.hostelType === 'boys' ? '👨 Boys' : '👩 Girls'}</Badge>
                  </div>
                )}
                {aiAnalysis.block && (
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Block:</span>
                    <span className="font-semibold text-xs sm:text-sm truncate">{aiAnalysis.block}</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reinspection History Comparison */}
        {pastInspections.length > 0 && (
          <Card className="border-2 border-blue-200 dark:border-blue-800">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30">
              <CardTitle className="flex items-center gap-2">
                📊 Inspection History Comparison
                <Badge variant="secondary">{pastInspections.length + 1} inspections</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2">
                      <th className="text-left p-2 font-semibold">Date</th>
                      <th className="text-center p-2 font-semibold">Score</th>
                      <th className="text-center p-2 font-semibold">Critical</th>
                      <th className="text-center p-2 font-semibold">High</th>
                      <th className="text-center p-2 font-semibold">Medium</th>
                      <th className="text-center p-2 font-semibold">Low</th>
                      <th className="text-center p-2 font-semibold">Status</th>
                      <th className="text-center p-2 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Current inspection */}
                    <tr className="bg-green-50 dark:bg-green-950/20 border-b">
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-green-500 text-white text-xs">Current</Badge>
                          <span className="text-xs sm:text-sm">
                            {new Date(inspection.inspection_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                      </td>
                      <td className="text-center p-2">
                        <span className={`font-bold text-lg ${score >= 90 ? 'text-green-600' : score >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                          {score}%
                        </span>
                      </td>
                      <td className="text-center p-2"><Badge variant="destructive">{criticalIssues.length}</Badge></td>
                      <td className="text-center p-2"><Badge variant="default">{highIssues.length}</Badge></td>
                      <td className="text-center p-2"><Badge variant="secondary">{mediumIssues.length}</Badge></td>
                      <td className="text-center p-2"><Badge variant="outline">{lowIssues.length}</Badge></td>
                      <td className="text-center p-2"><Badge className="bg-green-100 text-green-700">{inspection.status}</Badge></td>
                      <td className="text-center p-2">-</td>
                    </tr>
                    
                    {/* Past inspections */}
                    {pastInspections.map((pi, idx) => {
                      const piCritical = pi.issues?.filter((i: any) => i.severity === 'critical').length || 0;
                      const piHigh = pi.issues?.filter((i: any) => i.severity === 'high').length || 0;
                      const piMedium = pi.issues?.filter((i: any) => i.severity === 'medium').length || 0;
                      const piLow = pi.issues?.filter((i: any) => i.severity === 'low').length || 0;
                      const piScore = pi.overall_score || 0;
                      const scoreImprovement = score - piScore;
                      
                      return (
                        <tr key={pi.id} className={`border-b hover:bg-muted/50 ${idx === 0 ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}`}>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              {idx === 0 && <Badge variant="outline" className="text-xs">Previous</Badge>}
                              <span className="text-xs sm:text-sm">
                                {new Date(pi.inspection_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                          </td>
                          <td className="text-center p-2">
                            <div className="flex flex-col items-center">
                              <span className={`font-bold ${piScore >= 90 ? 'text-green-600' : piScore >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                                {piScore}%
                              </span>
                              {scoreImprovement !== 0 && (
                                <span className={`text-xs ${scoreImprovement > 0 ? 'text-green-500' : 'text-red-500'}`}>
                                  {scoreImprovement > 0 ? '↑' : '↓'} {Math.abs(scoreImprovement)}%
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="text-center p-2">
                            <div className="flex flex-col items-center">
                              <span>{piCritical}</span>
                              {criticalIssues.length !== piCritical && (
                                <span className={`text-xs ${criticalIssues.length < piCritical ? 'text-green-500' : 'text-red-500'}`}>
                                  {criticalIssues.length < piCritical ? '↓' : '↑'} {Math.abs(criticalIssues.length - piCritical)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="text-center p-2">{piHigh}</td>
                          <td className="text-center p-2">{piMedium}</td>
                          <td className="text-center p-2">{piLow}</td>
                          <td className="text-center p-2"><Badge variant="outline">{pi.status}</Badge></td>
                          <td className="text-center p-2">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => navigate(`/inspector/report/${pi.id}`)}
                              className="text-xs"
                            >
                              View
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Improvement Summary */}
              {pastInspections.length > 0 && (
                <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-lg border border-green-200 dark:border-green-800">
                  <h4 className="font-semibold text-green-800 dark:text-green-200 mb-2 flex items-center gap-2">
                    📈 Progress Summary
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Score Change</p>
                      <p className={`font-bold text-lg ${score - (pastInspections[0]?.overall_score || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {score - (pastInspections[0]?.overall_score || 0) >= 0 ? '+' : ''}{score - (pastInspections[0]?.overall_score || 0)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Critical Fixed</p>
                      <p className={`font-bold text-lg ${(pastInspections[0]?.issues?.filter((i: any) => i.severity === 'critical').length || 0) - criticalIssues.length >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {(pastInspections[0]?.issues?.filter((i: any) => i.severity === 'critical').length || 0) - criticalIssues.length >= 0 ? '-' : '+'}
                        {Math.abs((pastInspections[0]?.issues?.filter((i: any) => i.severity === 'critical').length || 0) - criticalIssues.length)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Total Inspections</p>
                      <p className="font-bold text-lg text-blue-600">{pastInspections.length + 1}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">First Inspection</p>
                      <p className="font-bold text-sm text-muted-foreground">
                        {new Date(pastInspections[pastInspections.length - 1]?.inspection_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Executive Summary */}
        {aiAnalysis.executiveSummary && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                📝 Executive Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">
                {aiAnalysis.executiveSummary}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Category Scores */}
        {aiAnalysis.categoryScores && Object.keys(aiAnalysis.categoryScores).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>📊 Category Scores</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {Object.entries(aiAnalysis.categoryScores).map(([category, data]) => (
                  <div 
                    key={category} 
                    className={`p-4 rounded-lg border-2 ${
                      data.score >= 80 ? 'bg-green-50 border-green-200' :
                      data.score >= 60 ? 'bg-yellow-50 border-yellow-200' :
                      'bg-red-50 border-red-200'
                    }`}
                  >
                    <div className="text-2xl mb-1">{getCategoryIcon(category)}</div>
                    <div className="font-semibold capitalize text-sm">{category}</div>
                    <div className={`text-2xl font-bold ${
                      data.score >= 80 ? 'text-green-600' :
                      data.score >= 60 ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {data.score}%
                    </div>
                    <div className="text-xs text-muted-foreground">{data.status}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Detailed Issues from Database with Evidence */}
        {issues.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Issues Found ({issues.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {issues.map((issue, idx) => (
                <div 
                  key={issue.id || idx}
                  className={`p-4 rounded-lg border-l-4 ${
                    issue.severity === 'critical' ? 'bg-red-50 border-red-500 dark:bg-red-950/20' :
                    issue.severity === 'high' ? 'bg-orange-50 border-orange-500 dark:bg-orange-950/20' :
                    issue.severity === 'medium' ? 'bg-yellow-50 border-yellow-500 dark:bg-yellow-950/20' :
                    'bg-blue-50 border-blue-500 dark:bg-blue-950/20'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <Badge className={getSeverityBadge(issue.severity)}>
                            {issue.severity?.toUpperCase()}
                          </Badge>
                          <Badge variant="outline">{issue.category}</Badge>
                        </div>
                        <h4 className="font-semibold text-foreground">{issue.title}</h4>
                         <p className="text-sm text-muted-foreground mt-1">{issue.description}</p>
                        
                        {/* Severity Reason Explanation */}
                        <div className="mt-2 p-2 bg-background/50 rounded text-xs text-muted-foreground">
                          <strong>Why {issue.severity}:</strong>{' '}
                          {issue.severity === 'critical' 
                            ? 'Prevents room occupancy and poses safety risks or violates basic living standards.'
                            : issue.severity === 'high'
                            ? 'Significantly impacts student comfort and must be resolved before occupancy.'
                            : issue.severity === 'medium'
                            ? 'Affects comfort and should be addressed soon but does not block occupancy.'
                            : 'Minor issue that can be addressed during regular maintenance.'}
                        </div>
                      </div>
                    </div>
                    
                    {/* Evidence Photos Only (No Videos) */}
                    {issue.evidence_media_ids && issue.evidence_media_ids.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <Camera className="w-4 h-4" />
                          Photo Evidence ({media.filter(m => issue.evidence_media_ids.includes(m.id) && m.media_type === 'photo').length})
                        </div>
                         <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                           {media
                             .filter(m => issue.evidence_media_ids.includes(m.id) && m.media_type === 'photo')
                             .map((mediaItem, mediaIdx) => (
                              <div key={mediaItem.id} className="relative aspect-square rounded-lg overflow-hidden border">
                                <img
                                  src={getMediaUrl(mediaItem.storage_path)}
                                  alt={`Evidence ${mediaIdx + 1}`}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                  onError={(e) => {
                                    console.error('Failed to load image:', mediaItem.storage_path);
                                    e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999"%3ENo Image%3C/text%3E%3C/svg%3E';
                                  }}
                                />
                              </div>
                            ))}
                         </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Detailed Findings from AI */}
        {aiAnalysis.detailedFindings && aiAnalysis.detailedFindings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>🔍 Detailed Inspection Findings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {aiAnalysis.detailedFindings.map((finding, idx) => (
                  <div 
                    key={idx}
                    className={`p-3 rounded-lg border flex items-start gap-3 ${
                      finding.status === 'Pass' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                    }`}
                  >
                    {finding.status === 'Pass' ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{finding.item}</span>
                        <Badge variant="outline" className="text-xs">{finding.category}</Badge>
                        {finding.severity && (
                          <Badge className={getSeverityBadge(finding.severity)}>{finding.severity}</Badge>
                        )}
                      </div>
                      {finding.issue && (
                        <p className="text-sm text-red-700">{finding.issue}</p>
                      )}
                      {finding.recommendation && (
                        <p className="text-sm text-muted-foreground mt-1">
                          <span className="font-medium">Recommendation:</span> {finding.recommendation}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Photo Evidence - Photos Only */}
        {(media.filter(m => m.media_type === 'photo').length > 0 || chatMedia.filter(m => m.mediaType === 'image').length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                Photo Evidence ({media.filter(m => m.media_type === 'photo').length + chatMedia.filter(m => m.mediaType === 'image').length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {media.filter(m => m.media_type === 'photo').map((item, idx) => (
                  <div key={item.id || idx} className="relative group">
                    <img
                      src={getMediaUrl(item.storage_path)}
                      alt={`Evidence ${idx + 1}`}
                      className="w-full h-40 object-cover rounded-lg border"
                      onError={(e) => {
                        console.error('Failed to load image:', item.storage_path);
                        e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999"%3ENo Image%3C/text%3E%3C/svg%3E';
                      }}
                    />
                    <div className="absolute bottom-2 left-2 right-2">
                      <Badge className="text-xs">photo</Badge>
                    </div>
                  </div>
                ))}
                {chatMedia.filter(m => m.mediaType === 'image').map((msg, idx) => (
                  <div key={msg.id || idx} className="relative group">
                    <img
                      src={msg.mediaUrl}
                      alt={`Chat Evidence ${idx + 1}`}
                      className="w-full h-40 object-cover rounded-lg border"
                    />
                    <div className="absolute bottom-2 left-2 right-2">
                      <Badge className="text-xs">photo</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Complete Inspection Conversation */}
        {chatHistory.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>💬 Complete Inspection Conversation</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-3 pr-4">
                  {chatHistory.map((msg, idx) => (
                    <div 
                      key={msg.id || idx}
                      className={`p-3 rounded-lg ${
                        msg.role === 'user' 
                          ? 'bg-primary/10 ml-8' 
                          : 'bg-muted mr-8'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={msg.role === 'user' ? 'default' : 'secondary'} className="text-xs">
                          {msg.role === 'user' ? 'Inspector' : 'NAVI AI'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(msg.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      {msg.mediaUrl && (
                        <div className="mt-2">
                          {msg.mediaType === 'image' ? (
                            <img src={msg.mediaUrl} alt="Evidence" className="max-w-xs rounded-lg" />
                          ) : (
                            <video src={msg.mediaUrl} controls className="max-w-xs rounded-lg" />
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {/* Recommendations */}
        {aiAnalysis.recommendations && aiAnalysis.recommendations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>✅ Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {aiAnalysis.recommendations.map((rec, idx) => (
                  <div key={idx} className="p-4 bg-muted rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={
                        rec.priority === 'Immediate' ? 'destructive' :
                        rec.priority === 'Short-term' ? 'default' : 'secondary'
                      }>
                        {rec.priority}
                      </Badge>
                      {rec.timeframe && (
                        <span className="text-xs text-muted-foreground">{rec.timeframe}</span>
                      )}
                    </div>
                    <p className="text-sm">{rec.action}</p>
                    {rec.estimatedCost && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Estimated Cost: {rec.estimatedCost}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Conclusion */}
        {aiAnalysis.conclusion && (
          <Card>
            <CardHeader>
              <CardTitle>📋 Conclusion</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">
                {aiAnalysis.conclusion}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-4 justify-center print:hidden">
          <Button
            onClick={() => {
              const dashboardPath = userRole === 'university_admin' 
                ? '/university/dashboard' 
                : userRole === 'manager' 
                  ? '/manager/dashboard' 
                  : userRole === 'super_admin'
                    ? '/admin/dashboard'
                    : '/inspector/dashboard';
              navigate(dashboardPath);
            }}
            variant="outline"
            className="px-6"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          {userRole === 'inspector' && (
            <>
              <Button
                onClick={() => navigate(`/inspector/inspection/${inspectionId}`)}
                variant="outline"
                className="px-6"
              >
                View Less
              </Button>
              <Button
                onClick={() => navigate('/inspector/inspect/new')}
                className="px-6"
              >
                Start New Inspection
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:text-black { color: black !important; }
          .print\\:border-b-2 { border-bottom: 2px solid #ccc !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  );
}
