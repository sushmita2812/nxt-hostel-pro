import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function InspectorDashboard() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [todayCompleted, setTodayCompleted] = useState(0);
  const [todayTarget] = useState(40);
  const [avgTimePerRoom, setAvgTimePerRoom] = useState(0);
  const [criticalIssuesFound, setCriticalIssuesFound] = useState(0);
  const [inspections, setInspections] = useState<any[]>([]);
  const [currentUniversity, setCurrentUniversity] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'completed' | 'critical' | 'ready'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Fetch all inspections with room, university, and issue counts
      const { data: allInspections, error } = await supabase
        .from('inspections')
        .select(`
          *,
          rooms!inner (
            room_number,
            floor,
            capacity,
            has_ac,
            room_type,
            universities!inner (
              id,
              name,
              location,
              total_rooms,
              opening_date
            )
          )
        `)
        .eq('inspector_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      // Process inspections with issue counts
      const processedInspections = await Promise.all((allInspections || []).map(async (insp) => {
        const { data: issues } = await supabase
          .from('issues')
          .select('severity')
          .eq('inspection_id', insp.id);

        const criticalCount = issues?.filter(i => i.severity === 'critical').length || 0;
        const highCount = issues?.filter(i => i.severity === 'high').length || 0;
        const mediumCount = issues?.filter(i => i.severity === 'medium').length || 0;

        return {
          ...insp,
          room_number: insp.rooms?.room_number,
          floor_number: insp.rooms?.floor,
          room_type: insp.rooms?.room_type,
          university_name: insp.rooms?.universities?.name,
          university_id: insp.rooms?.universities?.id,
          critical_issues_count: criticalCount,
          high_issues_count: highCount,
          medium_issues_count: mediumCount,
        };
      }));

      setInspections(processedInspections);

      // Calculate today's completed count (submitted or approved inspections)
      const todayCompletedInspections = processedInspections.filter(
        i => (i.status === 'submitted' || i.status === 'approved') && new Date(i.created_at) >= today
      );
      setTodayCompleted(todayCompletedInspections.length);

      // Calculate average time (mock - you can calculate from actual data later)
      if (todayCompletedInspections.length > 0) {
        setAvgTimePerRoom(2.5); // Mock value
      }

      // Count critical issues found today
      const criticalToday = processedInspections.filter(
        i => new Date(i.created_at) >= today && i.critical_issues_count > 0
      ).reduce((sum, i) => sum + i.critical_issues_count, 0);
      setCriticalIssuesFound(criticalToday);

      // Set current university from most recent inspection
      if (processedInspections.length > 0 && processedInspections[0].rooms?.universities) {
        setCurrentUniversity(processedInspections[0].rooms.universities);
      }
    } catch (error: any) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const filteredInspections = inspections.filter(insp => {
    if (filter === 'completed') return insp.status === 'submitted' || insp.status === 'approved';
    if (filter === 'critical') return insp.critical_issues_count > 0;
    if (filter === 'ready') return insp.overall_score >= 90;
    return true;
  });

  const inProgressCount = inspections.filter(i => i.status === 'in_progress' || (i.status === 'pending' && i.manual_checklist)).length;

  const totalInspections = filteredInspections.length;
  const totalPages = Math.ceil(totalInspections / itemsPerPage);
  const paginatedInspections = filteredInspections.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const completedCount = inspections.filter(i => i.status === 'submitted' || i.status === 'approved').length;
  const criticalCount = inspections.filter(i => i.critical_issues_count > 0).length;
  const readyCount = inspections.filter(i => i.overall_score >= 90).length;
  const pendingRooms = currentUniversity?.total_rooms ? currentUniversity.total_rooms - todayCompleted : 0;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const progressPercent = Math.round((todayCompleted / todayTarget) * 100);
  const estimatedTimeLeft = avgTimePerRoom > 0 ? `${Math.round((todayTarget - todayCompleted) * avgTimePerRoom)} min` : 'N/A';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">⏳</div>
          <p className="text-xl text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-md border-b-2 border-blue-600">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔍</span>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Inspector Portal</h1>
                  <p className="text-sm text-gray-600">Welcome, {user?.email}</p>
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
            >
              🚪 Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        
        {/* BIG PROGRESS CARD */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl shadow-2xl p-8 mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-3xl font-bold mb-2">Today's Progress</h2>
              <p className="text-blue-100">Keep up the great work! 🚀</p>
            </div>
            <div className="text-right">
              <div className="text-6xl font-bold">{todayCompleted}/{todayTarget}</div>
              <p className="text-blue-100 text-lg">rooms completed</p>
            </div>
          </div>
          
          {/* Progress Bar */}
          <div className="bg-blue-800 rounded-full h-6 overflow-hidden mb-3">
            <div 
              className="bg-white h-full rounded-full transition-all duration-500 flex items-center justify-end pr-3"
              style={{ width: `${Math.min(progressPercent, 100)}%` }}
            >
              {progressPercent > 10 && (
                <span className="text-blue-600 font-bold text-sm">
                  {progressPercent}%
                </span>
              )}
            </div>
          </div>
          
          <div className="flex justify-between text-sm text-blue-100">
            <span>{progressPercent}% Complete</span>
            <span>Avg: {avgTimePerRoom} min/room • Est. remaining: {estimatedTimeLeft}</span>
          </div>
        </div>
        
        {/* STATS CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-green-500 hover:shadow-2xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-gray-500 text-sm font-bold uppercase">Completed</h3>
                <p className="text-4xl font-bold text-green-600 mt-2">{todayCompleted}</p>
                <p className="text-xs text-gray-500 mt-1">Today</p>
              </div>
              <div className="text-5xl">✅</div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-yellow-500 hover:shadow-2xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-gray-500 text-sm font-bold uppercase">Pending</h3>
                <p className="text-4xl font-bold text-yellow-600 mt-2">{pendingRooms}</p>
                <p className="text-xs text-gray-500 mt-1">In current assignment</p>
              </div>
              <div className="text-5xl">⏳</div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-purple-500 hover:shadow-2xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-gray-500 text-sm font-bold uppercase">Avg Time/Room</h3>
                <p className="text-4xl font-bold text-purple-600 mt-2">{avgTimePerRoom}m</p>
                <p className="text-xs text-gray-500 mt-1">🎯 Target: 3 min</p>
              </div>
              <div className="text-5xl">⚡</div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-red-500 hover:shadow-2xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-gray-500 text-sm font-bold uppercase">Critical Issues</h3>
                <p className="text-4xl font-bold text-red-600 mt-2">{criticalIssuesFound}</p>
                <p className="text-xs text-gray-500 mt-1">Found today</p>
              </div>
              <div className="text-5xl">🚨</div>
            </div>
          </div>
        </div>
        
        {/* PRIMARY ACTION BUTTON */}
        <div className="mb-8 text-center">
          <button
            onClick={() => navigate('/inspector/inspect/new')}
            className="px-12 py-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-2xl font-bold rounded-2xl hover:from-blue-700 hover:to-indigo-700 shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all duration-200 inline-flex items-center gap-4"
          >
            <span className="text-4xl">🚀</span>
            Start New Inspection
          </button>
          <p className="text-sm text-gray-500 mt-3">
            Click to begin AI-guided room inspection
          </p>
        </div>
        
        {/* CURRENT ASSIGNMENT CARD */}
        {currentUniversity && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-8">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4">
                <div className="text-5xl">🏛️</div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Current Assignment</h3>
                  <p className="text-3xl font-bold text-blue-600 mb-2">{currentUniversity.name}</p>
                  <p className="text-sm text-gray-600 mb-3">📍 {currentUniversity.location}</p>
                  <div className="flex gap-6 text-sm">
                    <span className="text-gray-600">
                      <strong>Total Rooms:</strong> {currentUniversity.total_rooms}
                    </span>
                    <span className="text-gray-600">
                      <strong>Opening:</strong> {formatDate(currentUniversity.opening_date)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* FILTER BUTTONS */}
        <div className="mb-6">
          <div className="flex gap-3 flex-wrap">
            <button 
              onClick={() => setFilter('all')}
              className={`px-5 py-3 rounded-lg font-bold transition-all ${
                filter === 'all' 
                  ? 'bg-blue-600 text-white shadow-lg' 
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              All Inspections ({totalInspections})
            </button>
            <button 
              onClick={() => setFilter('completed')}
              className={`px-5 py-3 rounded-lg font-bold transition-all ${
                filter === 'completed' 
                  ? 'bg-green-600 text-white shadow-lg' 
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              ✅ Completed ({completedCount})
            </button>
            <button 
              onClick={() => setFilter('critical')}
              className={`px-5 py-3 rounded-lg font-bold transition-all ${
                filter === 'critical' 
                  ? 'bg-red-600 text-white shadow-lg' 
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              🚨 Critical ({criticalCount})
            </button>
            <button 
              onClick={() => setFilter('ready')}
              className={`px-5 py-3 rounded-lg font-bold transition-all ${
                filter === 'ready' 
                  ? 'bg-green-600 text-white shadow-lg' 
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              🟢 Ready ({readyCount})
            </button>
          </div>
        </div>
        
        {/* In Progress Inspections */}
        {inProgressCount > 0 && (
          <div className="mb-6 bg-yellow-50 border-2 border-yellow-300 rounded-xl p-6">
            <h3 className="text-lg font-bold text-yellow-900 mb-4">⚠️ Resume In-Progress Inspections ({inProgressCount})</h3>
            <div className="space-y-3">
              {inspections
                .filter(i => i.status === 'in_progress' || (i.status === 'pending' && i.manual_checklist))
                .slice(0, 3)
                .map(inspection => (
                  <div key={inspection.id} className="bg-white rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-gray-900">Room {inspection.room_number}</div>
                      <div className="text-sm text-gray-600">{inspection.university_name}</div>
                      {inspection.overall_score && (
                        <div className="text-xs text-gray-500 mt-1">{inspection.overall_score}% completed</div>
                      )}
                    </div>
                    <button
                      onClick={() => navigate(`/inspector/inspection/${inspection.id}/session`)}
                      className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all"
                    >
                      ▶️ Resume
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
        
        {/* INSPECTIONS TABLE */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Recent Inspections</h2>
                <p className="text-sm text-gray-600 mt-1">Your inspection history</p>
              </div>
            </div>
          </div>
          
          {/* Table */}
          {paginatedInspections.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100 border-b-2 border-gray-300">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Room</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">University</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Date & Time</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Status</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Score</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Issues</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Actions</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {paginatedInspections.map(inspection => (
                      <tr key={inspection.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-900 text-lg">{inspection.room_number}</div>
                          <div className="text-xs text-gray-500">Floor {inspection.floor_number}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 font-medium">
                          {inspection.university_name}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 font-medium">
                            {formatDate(inspection.created_at)}
                          </div>
                          <div className="text-xs text-gray-500">
                            {formatTime(inspection.created_at)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 text-xs font-bold rounded-full ${
                            inspection.status === 'submitted' || inspection.status === 'approved'
                              ? 'bg-green-100 text-green-800'
                              : inspection.status === 'requires_reinspection'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {inspection.status.replace('_', ' ').toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {inspection.overall_score ? (
                            <div className={`text-3xl font-bold ${
                              inspection.overall_score >= 90 ? 'text-green-600' :
                              inspection.overall_score >= 70 ? 'text-yellow-600' :
                              'text-red-600'
                            }`}>
                              {inspection.overall_score}%
                            </div>
                          ) : (
                            <span className="text-gray-400">N/A</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-1 text-sm">
                            {inspection.critical_issues_count > 0 && (
                              <div className="text-red-600 font-bold">
                                🔴 {inspection.critical_issues_count} Critical
                              </div>
                            )}
                            {inspection.high_issues_count > 0 && (
                              <div className="text-yellow-600 font-semibold">
                                🟡 {inspection.high_issues_count} High
                              </div>
                            )}
                            {inspection.critical_issues_count === 0 && inspection.high_issues_count === 0 && (
                              <div className="text-green-600 font-semibold">
                                ✅ No major issues
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            {(inspection.status === 'draft' || inspection.status === 'in_progress') ? (
                              <button
                                onClick={() => navigate(`/inspector/inspection/${inspection.id}/session`)}
                                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold text-sm transition-colors inline-flex items-center gap-2"
                              >
                                ▶️ Resume
                              </button>
                            ) : (
                              <button
                                onClick={() => navigate(`/inspector/inspection/${inspection.id}`)}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold text-sm transition-colors"
                              >
                                View Details
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="p-4 border-t border-gray-200 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-600">
                      Showing <strong>{(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, totalInspections)}</strong> of <strong>{totalInspections}</strong>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm"
                      >
                        Previous
                      </button>
                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        let page = i + 1;
                        if (totalPages > 5) {
                          if (currentPage > 3) page = currentPage - 2 + i;
                          if (currentPage > totalPages - 3) page = totalPages - 4 + i;
                        }
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`px-4 py-2 rounded-lg font-semibold text-sm ${
                              currentPage === page
                                ? 'bg-blue-600 text-white'
                                : 'border border-gray-300 hover:bg-gray-100'
                            }`}
                          >
                            {page}
                          </button>
                        );
                      })}
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-12 text-center">
              <div className="text-6xl mb-4">📋</div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">No Inspections Yet</h3>
              <p className="text-gray-600 mb-6">
                {filter === 'all' 
                  ? 'Start your first inspection by clicking the button above'
                  : `No inspections with "${filter}" status`
                }
              </p>
              {filter !== 'all' && (
                <button
                  onClick={() => setFilter('all')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
                >
                  View All Inspections
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
