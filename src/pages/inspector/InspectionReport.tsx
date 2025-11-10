import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function InspectionReport() {
  const { inspectionId } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState<any>(null);
  const [issues, setIssues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
            room_number,
            room_type,
            floor,
            capacity,
            has_ac,
            price_per_semester,
            universities (name, location)
          )
        `)
        .eq('id', inspectionId)
        .single();

      if (inspError) throw inspError;
      setInspection(inspData);

      const { data: issuesData, error: issuesError } = await supabase
        .from('issues')
        .select('*')
        .eq('inspection_id', inspectionId);

      if (issuesError) throw issuesError;
      setIssues(issuesData || []);
    } catch (error) {
      toast.error('Failed to load inspection report');
    } finally {
      setLoading(false);
    }
  };

  if (loading || !inspection) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">⏳</div>
          <p className="text-xl text-gray-600">Loading report...</p>
        </div>
      </div>
    );
  }

  const score = inspection.overall_score || 0;
  const trafficLight = score >= 90 ? 'green' : score >= 70 ? 'yellow' : 'red';
  const statusEmoji = trafficLight === 'green' ? '🟢' : trafficLight === 'yellow' ? '🟡' : '🔴';
  const statusText = trafficLight === 'green' ? 'Ready to Occupy' : trafficLight === 'yellow' ? 'Minor Issues' : 'Critical Issues';
  const statusColor = trafficLight === 'green' ? 'text-green-600' : trafficLight === 'yellow' ? 'text-yellow-600' : 'text-red-600';

  const criticalIssues = issues.filter(i => i.severity === 'critical');
  const highIssues = issues.filter(i => i.severity === 'high');
  const mediumIssues = issues.filter(i => i.severity === 'medium');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="text-8xl mb-4">{statusEmoji}</div>
          <h1 className="text-5xl font-bold text-gray-900 mb-2">Inspection Complete!</h1>
          <p className="text-xl text-gray-600">Room {inspection.rooms?.room_number} - {inspection.rooms?.universities?.name}</p>
        </div>

        {/* Score Card */}
        <div className="bg-white rounded-3xl shadow-2xl p-12 mb-8">
          <div className="text-center">
            <div className={`text-9xl font-black mb-4 ${statusColor}`}>
              {score}%
            </div>
            <div className={`text-3xl font-bold mb-6 ${statusColor}`}>
              {statusText}
            </div>
            
            {/* Visual Score Bar */}
            <div className="max-w-2xl mx-auto mb-8">
              <div className="h-8 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ${
                    trafficLight === 'green' ? 'bg-green-500' :
                    trafficLight === 'yellow' ? 'bg-yellow-500' :
                    'bg-red-500'
                  }`}
                  style={{ width: `${score}%` }}
                />
              </div>
              <div className="flex justify-between text-sm text-gray-500 mt-2">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Room Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-left bg-gray-50 rounded-xl p-6">
              <div>
                <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Room Type</div>
                <div className="text-lg font-bold text-gray-900">{inspection.rooms?.room_type}</div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Floor</div>
                <div className="text-lg font-bold text-gray-900">{inspection.rooms?.floor}</div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Capacity</div>
                <div className="text-lg font-bold text-gray-900">{inspection.rooms?.capacity} students</div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase font-semibold mb-1">AC</div>
                <div className="text-lg font-bold text-gray-900">{inspection.rooms?.has_ac ? '✅ Yes' : '❌ No'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Issues Summary */}
        {issues.length > 0 && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">📋 Issues Found</h2>
            
            <div className="grid grid-cols-3 gap-6 mb-8">
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6 text-center">
                <div className="text-5xl font-bold text-red-600 mb-2">{criticalIssues.length}</div>
                <div className="text-sm text-gray-700 font-semibold">Critical Issues</div>
              </div>
              <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-6 text-center">
                <div className="text-5xl font-bold text-yellow-600 mb-2">{highIssues.length}</div>
                <div className="text-sm text-gray-700 font-semibold">High Priority</div>
              </div>
              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 text-center">
                <div className="text-5xl font-bold text-blue-600 mb-2">{mediumIssues.length}</div>
                <div className="text-sm text-gray-700 font-semibold">Medium Priority</div>
              </div>
            </div>

            {/* Issue Details */}
            <div className="space-y-4">
              {criticalIssues.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-red-600 mb-3">🔴 Critical Issues</h3>
                  {criticalIssues.map((issue, idx) => (
                    <div key={idx} className="bg-red-50 border-l-4 border-red-500 p-4 rounded mb-2">
                      <div className="font-bold text-gray-900">{issue.title}</div>
                      <div className="text-sm text-gray-700 mt-1">{issue.description}</div>
                      <div className="text-xs text-gray-500 mt-2">{issue.category}</div>
                    </div>
                  ))}
                </div>
              )}
              
              {highIssues.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-yellow-600 mb-3">🟡 High Priority Issues</h3>
                  {highIssues.map((issue, idx) => (
                    <div key={idx} className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded mb-2">
                      <div className="font-bold text-gray-900">{issue.title}</div>
                      <div className="text-sm text-gray-700 mt-1">{issue.description}</div>
                      <div className="text-xs text-gray-500 mt-2">{issue.category}</div>
                    </div>
                  ))}
                </div>
              )}

              {mediumIssues.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-blue-600 mb-3">🔵 Medium Priority Issues</h3>
                  {mediumIssues.map((issue, idx) => (
                    <div key={idx} className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded mb-2">
                      <div className="font-bold text-gray-900">{issue.title}</div>
                      <div className="text-sm text-gray-700 mt-1">{issue.description}</div>
                      <div className="text-xs text-gray-500 mt-2">{issue.category}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {issues.length === 0 && (
          <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-8 mb-8 text-center">
            <div className="text-6xl mb-4">🎉</div>
            <h3 className="text-2xl font-bold text-green-600 mb-2">Perfect Inspection!</h3>
            <p className="text-gray-700">No issues found. This room is in excellent condition.</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center">
          <Button
            onClick={() => navigate('/inspector/dashboard')}
            className="px-8 py-4 text-lg font-bold bg-blue-600 hover:bg-blue-700"
          >
            ← Back to Dashboard
          </Button>
          <Button
            onClick={() => navigate(`/inspector/inspection/${inspectionId}`)}
            className="px-8 py-4 text-lg font-bold bg-gray-600 hover:bg-gray-700"
          >
            📄 View Full Details
          </Button>
          <Button
            onClick={() => navigate('/inspector/inspect/new')}
            className="px-8 py-4 text-lg font-bold bg-green-600 hover:bg-green-700"
          >
            🚀 Start Next Inspection
          </Button>
        </div>
      </div>
    </div>
  );
}
