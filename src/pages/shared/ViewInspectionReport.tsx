import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Printer, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Camera,
  Calendar,
  MapPin,
  Building,
  TrendingUp,
  TrendingDown,
  User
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
}

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  timestamp: string;
  mediaUrl?: string;
  mediaType?: string;
}

export default function ViewInspectionReport() {
  const { inspectionId } = useParams();
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [inspection, setInspection] = useState<any>(null);
  const [issues, setIssues] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [previousInspection, setPreviousInspection] = useState<any>(null);
  const [inspectorProfile, setInspectorProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (inspectionId) {
      fetchInspectionReport();
    }
  }, [inspectionId]);

  const fetchInspectionReport = async () => {
    try {
      // Fetch inspection with room and university data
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
            universities (id, name, location)
          )
        `)
        .eq('id', inspectionId)
        .single();

      if (inspError) throw inspError;
      setInspection(inspData);

      // Fetch inspector profile
      if (inspData.inspector_id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('full_name, email')
          .eq('id', inspData.inspector_id)
          .single();
        setInspectorProfile(profileData);
      }

      // Fetch previous inspection for comparison
      if (inspData.parent_inspection_id) {
        const { data: prevInsp } = await supabase
          .from('inspections')
          .select('overall_score, inspection_date, ai_analysis')
          .eq('id', inspData.parent_inspection_id)
          .single();
        setPreviousInspection(prevInsp);
      } else {
        // Check if there's an older inspection for the same room
        const { data: oldInsp } = await supabase
          .from('inspections')
          .select('overall_score, inspection_date, ai_analysis')
          .eq('room_id', inspData.room_id)
          .neq('id', inspectionId)
          .in('status', ['submitted', 'approved'])
          .order('inspection_date', { ascending: false })
          .limit(1)
          .single();
        if (oldInsp) setPreviousInspection(oldInsp);
      }

      // Fetch issues
      const { data: issuesData } = await supabase
        .from('issues')
        .select('*')
        .eq('inspection_id', inspectionId)
        .order('severity', { ascending: true });

      setIssues(issuesData || []);

      // Fetch media
      const { data: mediaData } = await supabase
        .from('inspection_media')
        .select('*')
        .eq('inspection_id', inspectionId);

      setMedia(mediaData || []);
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

  const getBackRoute = () => {
    switch (userRole) {
      case 'super_admin': return '/admin/inspections';
      case 'manager': return '/manager/inspections';
      case 'university_admin': return '/university/inspections';
      case 'inspector': return '/inspector/dashboard';
      default: return '/';
    }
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
  const previousScore = previousInspection?.overall_score;
  const scoreChange = previousScore ? score - previousScore : null;
  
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

  const chatMedia = chatHistory.filter(m => m.mediaUrl);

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
      safety: '🔥'
    };
    return icons[category.toLowerCase()] || '📋';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted print:bg-white">
      {/* Header */}
      <div className="bg-primary text-primary-foreground p-4 print:bg-white print:text-black print:border-b-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="text-primary-foreground hover:bg-primary-foreground/10 print:hidden"
              onClick={() => navigate(getBackRoute())}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Inspection Report</h1>
              <p className="text-primary-foreground/70 print:text-gray-600">
                Room {inspection.rooms?.room_number} • {inspection.rooms?.universities?.name}
              </p>
            </div>
          </div>
          <div className="flex gap-2 print:hidden">
            <Button variant="secondary" size="sm" onClick={handlePrint}>
              <Printer className="w-4 h-4 mr-2" />
              Print
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Score Comparison Banner */}
        {scoreChange !== null && (
          <Card className={`border-2 ${scoreChange > 0 ? 'border-green-300 bg-green-50' : scoreChange < 0 ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {scoreChange > 0 ? (
                    <TrendingUp className="h-8 w-8 text-green-600" />
                  ) : scoreChange < 0 ? (
                    <TrendingDown className="h-8 w-8 text-red-600" />
                  ) : null}
                  <div>
                    <div className="font-bold text-lg">
                      {scoreChange > 0 ? 'Improvement!' : scoreChange < 0 ? 'Score Declined' : 'No Change'}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Previous inspection: {previousScore}% → Current: {score}%
                    </div>
                  </div>
                </div>
                <div className={`text-3xl font-bold ${scoreChange > 0 ? 'text-green-600' : scoreChange < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                  {scoreChange > 0 ? '+' : ''}{scoreChange}%
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Score Overview */}
        <Card className="overflow-hidden">
          <div className={`h-2 ${statusInfo.bg}`} />
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Score */}
              <div className="text-center">
                <div className={`text-7xl font-black ${statusInfo.text}`}>
                  {score}%
                </div>
                <div className={`text-xl font-semibold ${statusInfo.text}`}>
                  {statusInfo.label}
                </div>
                <div className="mt-2 h-3 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`h-full ${statusInfo.bg} transition-all duration-1000`}
                    style={{ width: `${score}%` }}
                  />
                </div>
              </div>

              {/* Issues Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-red-50 rounded-lg p-3 text-center border border-red-200">
                  <div className="text-3xl font-bold text-red-600">{criticalIssues.length}</div>
                  <div className="text-xs text-red-700">Critical</div>
                </div>
                <div className="bg-orange-50 rounded-lg p-3 text-center border border-orange-200">
                  <div className="text-3xl font-bold text-orange-600">{highIssues.length}</div>
                  <div className="text-xs text-orange-700">High</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-3 text-center border border-yellow-200">
                  <div className="text-3xl font-bold text-yellow-600">{mediumIssues.length}</div>
                  <div className="text-xs text-yellow-700">Medium</div>
                </div>
                <div className="bg-blue-50 rounded-lg p-3 text-center border border-blue-200">
                  <div className="text-3xl font-bold text-blue-600">{lowIssues.length}</div>
                  <div className="text-xs text-blue-700">Low</div>
                </div>
              </div>

              {/* Room Info */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{inspection.rooms?.universities?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span>{inspection.rooms?.universities?.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <span>{new Date(inspection.inspection_date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}</span>
                </div>
                {inspectorProfile && (
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span>Inspector: {inspectorProfile.full_name}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Room Type:</span>
                  <Badge variant="outline">{inspection.rooms?.room_type?.replace(/_/g, ' ')}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Floor:</span>
                  <span>{inspection.rooms?.floor}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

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

        {/* Issues Found */}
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
                    issue.severity === 'critical' ? 'bg-red-50 border-red-500' :
                    issue.severity === 'high' ? 'bg-orange-50 border-orange-500' :
                    issue.severity === 'medium' ? 'bg-yellow-50 border-yellow-500' :
                    'bg-blue-50 border-blue-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className={getSeverityBadge(issue.severity)}>
                          {issue.severity?.toUpperCase()}
                        </Badge>
                        <Badge variant="outline">{issue.category}</Badge>
                      </div>
                      <h4 className="font-semibold text-foreground">{issue.title}</h4>
                      <p className="text-sm text-muted-foreground mt-1">{issue.description}</p>
                    </div>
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

        {/* Photo Evidence */}
        {(media.length > 0 || chatMedia.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                Photo Evidence ({media.length + chatMedia.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {media.map((item, idx) => (
                  <div key={item.id || idx} className="relative group">
                    {item.media_type === 'image' ? (
                      <img
                        src={getMediaUrl(item.storage_path)}
                        alt={`Evidence ${idx + 1}`}
                        className="w-full h-40 object-cover rounded-lg border cursor-pointer hover:opacity-90 transition"
                        onClick={() => window.open(getMediaUrl(item.storage_path), '_blank')}
                      />
                    ) : (
                      <video
                        src={getMediaUrl(item.storage_path)}
                        className="w-full h-40 object-cover rounded-lg border"
                        controls
                      />
                    )}
                    <div className="absolute bottom-2 left-2 right-2">
                      <Badge className="text-xs">{item.media_type}</Badge>
                    </div>
                  </div>
                ))}
                {chatMedia.map((msg, idx) => (
                  <div key={msg.id || idx} className="relative group">
                    {msg.mediaType === 'image' ? (
                      <img
                        src={msg.mediaUrl}
                        alt={`Chat evidence ${idx + 1}`}
                        className="w-full h-40 object-cover rounded-lg border cursor-pointer hover:opacity-90 transition"
                        onClick={() => window.open(msg.mediaUrl, '_blank')}
                      />
                    ) : (
                      <audio src={msg.mediaUrl} controls className="w-full mt-12" />
                    )}
                    <div className="absolute bottom-2 left-2 right-2">
                      <Badge variant="secondary" className="text-xs">From chat</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recommendations */}
        {aiAnalysis.recommendations && aiAnalysis.recommendations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>💡 Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {aiAnalysis.recommendations.map((rec, idx) => (
                  <div 
                    key={idx}
                    className={`p-4 rounded-lg border-l-4 ${
                      rec.priority === 'high' ? 'border-red-500 bg-red-50' :
                      rec.priority === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                      'border-green-500 bg-green-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline">{rec.priority} priority</Badge>
                      {rec.timeframe && <Badge variant="secondary">{rec.timeframe}</Badge>}
                    </div>
                    <p className="font-medium">{rec.action}</p>
                    {rec.estimatedCost && (
                      <p className="text-sm text-muted-foreground mt-1">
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
        <div className="flex justify-between print:hidden">
          <Button variant="outline" onClick={() => navigate(getBackRoute())}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to List
          </Button>
          <Button onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />
            Print Report
          </Button>
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:text-black { color: black !important; }
          .print\\:border-b-2 { border-bottom: 2px solid #e5e7eb !important; }
        }
      `}</style>
    </div>
  );
}
