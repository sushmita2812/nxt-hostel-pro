import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layouts/DashboardLayout";
import { GlobalStatsCards } from "@/components/admin/GlobalStatsCards";
import { AdvancedFilters, FilterOptions } from "@/components/admin/AdvancedFilters";
import { InspectionsTable, InspectionData } from "@/components/admin/InspectionsTable";
import { AnalyticsCharts } from "@/components/admin/AnalyticsCharts";
import { ReportGenerator } from "@/components/admin/ReportGenerator";
import { supabase } from "@/integrations/supabase/client";
import { useCriticalIssueNotifications } from "@/hooks/useCriticalIssueNotifications";
import { ReportData } from "@/utils/reportGenerator";

export default function EnhancedAdminDashboard() {
  useCriticalIssueNotifications({});
  
  const [loading, setLoading] = useState(true);
  const [statsData, setStatsData] = useState({
    totalUniversities: 0,
    totalInspections: 0,
    criticalIssues: 0,
    readyRooms: 0,
    totalRooms: 0,
    newUniversitiesThisMonth: 0
  });
  
  const [filters, setFilters] = useState<FilterOptions>({
    universityIds: [],
    status: [],
    dateFrom: "",
    dateTo: "",
    inspectorId: "",
    minScore: 0,
    maxScore: 100,
    issueSeverity: []
  });
  
  const [universities, setUniversities] = useState<Array<{ id: string; name: string }>>([]);
  const [inspectors, setInspectors] = useState<Array<{ id: string; name: string; inspectionCount: number }>>([]);
  const [inspections, setInspections] = useState<InspectionData[]>([]);
  
  useEffect(() => {
    fetchAllData();
  }, []);
  
  const fetchAllData = async () => {
    try {
      // Fetch universities
      const { data: uniData } = await supabase.from('universities').select('id, name');
      setUniversities(uniData || []);
      
      // Fetch basic stats
      const { data: inspectionsData } = await supabase
        .from('inspections')
        .select('*, rooms!inner(room_number, universities(name, location))');
      
      setStatsData({
        totalUniversities: uniData?.length || 0,
        totalInspections: inspectionsData?.filter(i => i.status === 'submitted').length || 0,
        criticalIssues: inspectionsData?.filter(i => (i.overall_score || 0) < 70).length || 0,
        readyRooms: inspectionsData?.filter(i => (i.overall_score || 0) >= 90).length || 0,
        totalRooms: inspectionsData?.length || 0,
        newUniversitiesThisMonth: 0
      });
      
      // Transform to table format (simplified)
      const tableData: InspectionData[] = inspectionsData?.map(i => ({
        id: i.id,
        roomNumber: i.rooms.room_number,
        university: i.rooms.universities?.name || '',
        location: i.rooms.universities?.location || '',
        inspectionDate: i.inspection_date,
        inspector: { id: i.inspector_id, name: 'Inspector' },
        roomType: 'Standard',
        hasAC: true,
        capacity: 4,
        score: i.overall_score || 0,
        status: i.status,
        criticalCount: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
        photoCount: 0,
        videoCount: 0
      })) || [];
      
      setInspections(tableData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const handleGenerateReport = async (): Promise<ReportData> => {
    return {
      universityName: "All Universities",
      location: "All Locations",
      totalRooms: statsData.totalRooms,
      inspected: statsData.totalInspections,
      inspectedPercentage: 100,
      avgScore: 85,
      readyRooms: statsData.readyRooms,
      criticalIssues: statsData.criticalIssues,
      inspections: []
    };
  };
  
  return (
    <DashboardLayout title="Super Admin Dashboard">
      <div className="space-y-8">
        <GlobalStatsCards {...statsData} />
        
        <AdvancedFilters
          universities={universities}
          inspectors={inspectors}
          filters={filters}
          onFiltersChange={setFilters}
          onApply={() => {}}
          onReset={() => setFilters({
            universityIds: [],
            status: [],
            dateFrom: "",
            dateTo: "",
            inspectorId: "",
            minScore: 0,
            maxScore: 100,
            issueSeverity: []
          })}
        />
        
        <InspectionsTable inspections={inspections} loading={loading} />
        
        <AnalyticsCharts
          progressData={[]}
          scoreDistribution={[]}
          issuesByCategory={[]}
          universityComparison={[]}
        />
        
        <ReportGenerator
          universities={universities}
          inspectors={inspectors}
          onGenerateReport={handleGenerateReport}
        />
      </div>
    </DashboardLayout>
  );
}
