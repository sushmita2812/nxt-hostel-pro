import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { X, ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface RoomHistory {
  roomId: string;
  roomNumber: string;
  universityName: string;
  inspections: any[];
}

interface RoomInspectionHistoryProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  roomNumber: string;
  universityName: string;
}

export function RoomInspectionHistory({ open, onClose, roomId, roomNumber, universityName }: RoomInspectionHistoryProps) {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (open && roomId) {
      fetchRoomHistory();
    }
  }, [open, roomId]);

  const fetchRoomHistory = async () => {
    setLoading(true);
    try {
      const { data: inspData } = await supabase
        .from('inspections')
        .select('*')
        .eq('room_id', roomId)
        .order('inspection_date', { ascending: false });

      if (inspData) {
        // Fetch issues for each inspection
        const withIssues = await Promise.all(inspData.map(async (insp) => {
          const { data: issues } = await supabase
            .from('issues')
            .select('severity')
            .eq('inspection_id', insp.id);
          
          return {
            ...insp,
            criticalCount: issues?.filter(i => i.severity === 'critical').length || 0,
            highCount: issues?.filter(i => i.severity === 'high').length || 0,
            mediumCount: issues?.filter(i => i.severity === 'medium').length || 0,
            lowCount: issues?.filter(i => i.severity === 'low').length || 0,
          };
        }));
        setInspections(withIssues);
      }
    } catch (error) {
      console.error('Error fetching room history:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getScoreChange = (currentIndex: number) => {
    if (currentIndex >= inspections.length - 1) return null;
    const current = inspections[currentIndex]?.overall_score || 0;
    const previous = inspections[currentIndex + 1]?.overall_score || 0;
    return current - previous;
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 sm:p-6 pb-0 sticky top-0 bg-background z-10 border-b">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-lg sm:text-xl font-bold flex items-center gap-2 flex-wrap">
                📊 Room History - {roomNumber}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">{universityName}</p>
            </div>
          </div>
        </DialogHeader>
        
        <div className="p-4 sm:p-6">
          {loading ? (
            <div className="text-center py-8">
              <div className="text-4xl animate-pulse mb-2">⏳</div>
              <p className="text-muted-foreground">Loading history...</p>
            </div>
          ) : inspections.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-2">📭</div>
              <p className="text-muted-foreground">No inspection history found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Summary Card */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                  <div>
                    <p className="text-2xl sm:text-3xl font-bold text-blue-600">{inspections.length}</p>
                    <p className="text-xs sm:text-sm text-muted-foreground">Total Inspections</p>
                  </div>
                  <div>
                    <p className={`text-2xl sm:text-3xl font-bold ${(inspections[0]?.overall_score || 0) >= 90 ? 'text-green-600' : (inspections[0]?.overall_score || 0) >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                      {inspections[0]?.overall_score || 0}%
                    </p>
                    <p className="text-xs sm:text-sm text-muted-foreground">Latest Score</p>
                  </div>
                  <div>
                    {inspections.length > 1 && (
                      <>
                        <p className={`text-2xl sm:text-3xl font-bold ${getScoreChange(0) !== null && getScoreChange(0)! >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {getScoreChange(0) !== null ? (getScoreChange(0)! >= 0 ? '+' : '') + getScoreChange(0) + '%' : 'N/A'}
                        </p>
                        <p className="text-xs sm:text-sm text-muted-foreground">Improvement</p>
                      </>
                    )}
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-bold text-red-600">
                      {inspections[0]?.criticalCount || 0}
                    </p>
                    <p className="text-xs sm:text-sm text-muted-foreground">Critical Issues</p>
                  </div>
                </div>
              </div>

              {/* Inspection History Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr className="border-b-2">
                      <th className="text-left p-2 sm:p-3 font-semibold text-xs sm:text-sm">Date</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">Score</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm hidden sm:table-cell">Change</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">Critical</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm hidden sm:table-cell">High</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm hidden md:table-cell">Medium</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">Status</th>
                      <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {inspections.map((insp, idx) => {
                      const scoreChange = getScoreChange(idx);
                      const isLatest = idx === 0;
                      
                      return (
                        <tr 
                          key={insp.id} 
                          className={`hover:bg-muted/30 transition-colors ${isLatest ? 'bg-green-50/50 dark:bg-green-950/10' : ''}`}
                        >
                          <td className="p-2 sm:p-3">
                            <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                              {isLatest && (
                                <Badge className="bg-green-500 text-white text-[10px] sm:text-xs">Latest</Badge>
                              )}
                              <span className="text-xs sm:text-sm font-medium">{formatDate(insp.inspection_date)}</span>
                            </div>
                          </td>
                          <td className="text-center p-2 sm:p-3">
                            <span className={`font-bold text-base sm:text-lg ${
                              (insp.overall_score || 0) >= 90 ? 'text-green-600' : 
                              (insp.overall_score || 0) >= 70 ? 'text-yellow-600' : 
                              'text-red-600'
                            }`}>
                              {insp.overall_score || 0}%
                            </span>
                          </td>
                          <td className="text-center p-2 sm:p-3 hidden sm:table-cell">
                            {scoreChange !== null ? (
                              <span className={`text-xs sm:text-sm font-semibold ${scoreChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                {scoreChange >= 0 ? '↑' : '↓'} {Math.abs(scoreChange)}%
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">-</span>
                            )}
                          </td>
                          <td className="text-center p-2 sm:p-3">
                            <Badge variant={insp.criticalCount > 0 ? "destructive" : "secondary"} className="text-[10px] sm:text-xs">
                              {insp.criticalCount}
                            </Badge>
                          </td>
                          <td className="text-center p-2 sm:p-3 hidden sm:table-cell">
                            <Badge variant="outline" className="text-[10px] sm:text-xs bg-orange-100 text-orange-800 border-orange-300">
                              {insp.highCount}
                            </Badge>
                          </td>
                          <td className="text-center p-2 sm:p-3 hidden md:table-cell">
                            <Badge variant="outline" className="text-[10px] sm:text-xs bg-yellow-100 text-yellow-800 border-yellow-300">
                              {insp.mediumCount}
                            </Badge>
                          </td>
                          <td className="text-center p-2 sm:p-3">
                            <Badge 
                              variant="outline" 
                              className={`text-[10px] sm:text-xs ${
                                insp.status === 'submitted' || insp.status === 'approved' 
                                  ? 'bg-green-100 text-green-800 border-green-300'
                                  : insp.status === 'draft'
                                  ? 'bg-gray-100 text-gray-800 border-gray-300'
                                  : 'bg-yellow-100 text-yellow-800 border-yellow-300'
                              }`}
                            >
                              {insp.status}
                            </Badge>
                          </td>
                          <td className="text-center p-2 sm:p-3">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => {
                                onClose();
                                navigate(`/inspector/inspection/${insp.id}/report`);
                              }}
                              className="text-xs h-7 sm:h-8 px-2 sm:px-3"
                            >
                              <Eye className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Progress Chart - Visual representation */}
              {inspections.length > 1 && (
                <div className="mt-4 p-4 bg-muted/30 rounded-lg">
                  <h4 className="font-semibold text-sm mb-3">📈 Score Progression</h4>
                  <div className="flex items-end gap-1 sm:gap-2 h-24 sm:h-32">
                    {[...inspections].reverse().map((insp, idx) => {
                      const score = insp.overall_score || 0;
                      const height = `${Math.max(score, 10)}%`;
                      return (
                        <div key={insp.id} className="flex-1 flex flex-col items-center gap-1">
                          <div 
                            className={`w-full rounded-t transition-all ${
                              score >= 90 ? 'bg-green-500' : 
                              score >= 70 ? 'bg-yellow-500' : 
                              'bg-red-500'
                            }`}
                            style={{ height }}
                          />
                          <span className="text-[8px] sm:text-[10px] text-muted-foreground">
                            #{idx + 1}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between mt-2 text-[10px] sm:text-xs text-muted-foreground">
                    <span>Oldest</span>
                    <span>Latest</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
