import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layouts/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Eye, CheckCircle, Camera } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface CriticalIssue {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  roomNumber: string;
  universityName: string;
  inspectorName: string;
  inspectionDate: string;
  estimatedFixCost: number;
  estimatedFixTime: number;
  photoCount: number;
}

interface UniversityGroup {
  universityId: string;
  universityName: string;
  issues: CriticalIssue[];
}

export default function CriticalIssues() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [universityGroups, setUniversityGroups] = useState<UniversityGroup[]>([]);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [expandedUniversities, setExpandedUniversities] = useState<string[]>([]);

  useEffect(() => {
    fetchCriticalIssues();
  }, []);

  const fetchCriticalIssues = async () => {
    try {
      const { data: issues, error } = await supabase
        .from('issues')
        .select(`
          *,
          rooms!inner(
            room_number,
            universities!inner(id, name)
          ),
          inspections!inner(
            inspection_date,
            inspector_id
          )
        `)
        .eq('severity', 'critical')
        .eq('status', 'open');
      
      if (error) throw error;
      
      // Fetch inspector names separately
      const inspectorIds = [...new Set(issues?.map(i => i.inspections.inspector_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', inspectorIds);

      
      const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]));

      // Group by university
      const grouped = issues?.reduce((acc, issue) => {
        const universityId = issue.rooms.universities.id;
        const universityName = issue.rooms.universities.name;
        
        if (!acc[universityId]) {
          acc[universityId] = {
            universityId,
            universityName,
            issues: []
          };
        }
        
        acc[universityId].issues.push({
          id: issue.id,
          title: issue.title,
          description: issue.description,
          severity: issue.severity,
          status: issue.status,
          roomNumber: issue.rooms.room_number,
          universityName: universityName,
          inspectorName: profileMap.get(issue.inspections.inspector_id) || 'Unknown',
          inspectionDate: issue.inspections.inspection_date,
          estimatedFixCost: issue.estimated_fix_cost || 0,
          estimatedFixTime: issue.estimated_fix_time || 0,
          photoCount: 0
        });
        
        return acc;
      }, {} as Record<string, UniversityGroup>);

      const groupsArray = Object.values(grouped || {});
      setUniversityGroups(groupsArray);
      
      // Auto-expand universities with issues
      setExpandedUniversities(groupsArray.map(g => g.universityId));
    } catch (error) {
      console.error('Error fetching critical issues:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalCriticalIssues = universityGroups.reduce((sum, group) => sum + group.issues.length, 0);

  const toggleUniversity = (universityId: string) => {
    setExpandedUniversities(prev =>
      prev.includes(universityId)
        ? prev.filter(id => id !== universityId)
        : [...prev, universityId]
    );
  };

  return (
    <DashboardLayout title="Critical Issues">
      <div className="space-y-6">
        {/* Alert Banner */}
        <div className="bg-red-500 text-white p-6 rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-4">
            <AlertTriangle className="h-8 w-8" />
            <div>
              <h1 className="text-2xl font-bold">CRITICAL ISSUES REQUIRING IMMEDIATE ACTION</h1>
              <p className="text-lg">{totalCriticalIssues} rooms with critical issues</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : universityGroups.length === 0 ? (
          <Card className="p-12 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">No Critical Issues!</h2>
            <p className="text-muted-foreground">All inspected rooms are in good condition.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {universityGroups.map((group) => (
              <Card key={group.universityId} className="overflow-hidden">
                <Collapsible
                  open={expandedUniversities.includes(group.universityId)}
                  onOpenChange={() => toggleUniversity(group.universityId)}
                >
                  <CollapsibleTrigger className="w-full">
                    <div className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <ChevronDown
                          className={`h-5 w-5 transition-transform ${
                            expandedUniversities.includes(group.universityId) ? 'rotate-180' : ''
                          }`}
                        />
                        <div className="text-left">
                          <h3 className="text-lg font-bold">{group.universityName}</h3>
                          <Badge variant="destructive" className="mt-1">
                            🔴 {group.issues.length} Critical Issues Found
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    <div className="border-t">
                      {group.issues.map((issue) => (
                        <div key={issue.id} className="p-4 border-b last:border-b-0 hover:bg-muted/30">
                          <div className="flex items-start gap-4">
                            <Checkbox
                              checked={selectedIssues.includes(issue.id)}
                              onCheckedChange={(checked) => {
                                setSelectedIssues(prev =>
                                  checked
                                    ? [...prev, issue.id]
                                    : prev.filter(id => id !== issue.id)
                                );
                              }}
                            />
                            
                            <div className="flex-1">
                              <div className="flex items-start justify-between mb-2">
                                <div>
                                  <h4 className="font-bold text-lg">{issue.title}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    Room {issue.roomNumber} - Inspected by {issue.inspectorName}
                                  </p>
                                </div>
                                <Badge variant="destructive">SAFETY HAZARD</Badge>
                              </div>
                              
                              <p className="text-sm mb-3">{issue.description}</p>
                              
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                  <span className="text-muted-foreground">Inspection Date:</span>
                                  <p className="font-medium">{new Date(issue.inspectionDate).toLocaleDateString()}</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Estimated Fix:</span>
                                  <p className="font-medium">₹{issue.estimatedFixCost.toLocaleString()}, {issue.estimatedFixTime} days</p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Photos:</span>
                                  <p className="font-medium flex items-center gap-1">
                                    <Camera className="h-4 w-4" />
                                    {issue.photoCount} photos
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Student Impact:</span>
                                  <p className="font-medium text-red-600">High Risk</p>
                                </div>
                              </div>
                              
                              <div className="flex gap-2 mt-4">
                                <Button
                                  size="sm"
                                  onClick={() => navigate(`/inspector/inspection-report/${issue.id}`)}
                                >
                                  <Eye className="h-4 w-4 mr-1" />
                                  View Details
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
