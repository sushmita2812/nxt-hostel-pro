import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { ArrowLeft, UserPlus, X, Building2, User, Loader2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

interface Inspector {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
}

interface University {
  id: string;
  name: string;
  location: string;
}

interface Assignment {
  id: string;
  inspector_id: string;
  university_id: string;
  assigned_at: string;
  inspector_email?: string;
  inspector_name?: string;
  university_name?: string;
  university_location?: string;
}

export default function InspectorAssignments() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inspectors, setInspectors] = useState<Inspector[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedInspector, setSelectedInspector] = useState<string>('');
  const [selectedUniversities, setSelectedUniversities] = useState<string[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch all inspectors (users with inspector role)
      const { data: inspectorRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'inspector');

      if (rolesError) throw rolesError;

      // Fetch profiles for inspectors
      const inspectorIds = inspectorRoles?.map(r => r.user_id) || [];
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .in('id', inspectorIds);

      if (profilesError) throw profilesError;

      setInspectors(profiles?.map(p => ({
        id: p.id,
        user_id: p.id,
        email: p.email,
        full_name: p.full_name
      })) || []);

      // Fetch all universities
      const { data: unis, error: uniError } = await supabase
        .from('universities')
        .select('id, name, location')
        .order('name');

      if (uniError) throw uniError;
      setUniversities(unis || []);

      // Fetch existing assignments
      const { data: assignmentsData, error: assignError } = await supabase
        .from('inspector_assignments')
        .select('*');

      if (assignError) throw assignError;

      // Enrich assignments with inspector and university names
      const enrichedAssignments = (assignmentsData || []).map(a => {
        const inspector = profiles?.find(p => p.id === a.inspector_id);
        const university = unis?.find(u => u.id === a.university_id);
        return {
          ...a,
          inspector_email: inspector?.email,
          inspector_name: inspector?.full_name,
          university_name: university?.name,
          university_location: university?.location
        };
      });

      setAssignments(enrichedAssignments);

    } catch (error: any) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedInspector || selectedUniversities.length === 0) {
      toast.error('Please select an inspector and at least one university');
      return;
    }

    // Filter out universities that are already assigned
    const newUniversityIds = selectedUniversities.filter(uniId => {
      const existingAssignment = assignments.find(
        a => a.inspector_id === selectedInspector && a.university_id === uniId
      );
      return !existingAssignment;
    });

    if (newUniversityIds.length === 0) {
      toast.error('This inspector is already assigned to all selected universities');
      return;
    }

    try {
      setSaving(true);
      const currentUser = (await supabase.auth.getUser()).data.user?.id;
      
      const insertData = newUniversityIds.map(uniId => ({
        inspector_id: selectedInspector,
        university_id: uniId,
        assigned_by: currentUser
      }));

      const { data, error } = await supabase
        .from('inspector_assignments')
        .insert(insertData)
        .select();

      if (error) throw error;

      const inspector = inspectors.find(i => i.user_id === selectedInspector);
      
      const newAssignments = (data || []).map(d => {
        const university = universities.find(u => u.id === d.university_id);
        return {
          ...d,
          inspector_email: inspector?.email,
          inspector_name: inspector?.full_name,
          university_name: university?.name,
          university_location: university?.location
        };
      });

      setAssignments(prev => [...prev, ...newAssignments]);

      const uniNames = newUniversityIds.map(id => universities.find(u => u.id === id)?.name).join(', ');
      toast.success(`${inspector?.full_name} assigned to ${newUniversityIds.length} ${newUniversityIds.length === 1 ? 'university' : 'universities'}`);
      setSelectedInspector('');
      setSelectedUniversities([]);

    } catch (error: any) {
      console.error('Error creating assignment:', error);
      toast.error('Failed to create assignment');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    try {
      const { error } = await supabase
        .from('inspector_assignments')
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;

      setAssignments(prev => prev.filter(a => a.id !== assignmentId));
      toast.success('Assignment removed');

    } catch (error: any) {
      console.error('Error removing assignment:', error);
      toast.error('Failed to remove assignment');
    }
  };

  // Group assignments by inspector
  const assignmentsByInspector = inspectors.map(inspector => ({
    inspector,
    universities: assignments
      .filter(a => a.inspector_id === inspector.user_id)
      .map(a => ({
        assignmentId: a.id,
        universityId: a.university_id,
        universityName: a.university_name,
        universityLocation: a.university_location
      }))
  }));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-md border-b-2 border-blue-600 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/admin/dashboard')}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Inspector Assignments</h1>
              <p className="text-sm text-gray-600">Assign universities to inspectors</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Add Assignment Card */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Create New Assignment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Inspector
                </label>
                <Select value={selectedInspector} onValueChange={setSelectedInspector}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an inspector" />
                  </SelectTrigger>
                  <SelectContent>
                    {inspectors.map(inspector => (
                      <SelectItem key={inspector.user_id} value={inspector.user_id}>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          <span>{inspector.full_name}</span>
                          <span className="text-gray-500 text-xs">({inspector.email})</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Universities (Multiple)
                </label>
                <div className="border rounded-md p-3 max-h-48 overflow-y-auto bg-white space-y-2">
                  {universities.map(university => {
                    const isSelected = selectedUniversities.includes(university.id);
                    const isAlreadyAssigned = assignments.some(
                      a => a.inspector_id === selectedInspector && a.university_id === university.id
                    );
                    return (
                      <label
                        key={university.id}
                        className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                          isAlreadyAssigned 
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                            : isSelected 
                              ? 'bg-blue-50 border border-blue-200' 
                              : 'hover:bg-gray-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={isAlreadyAssigned}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedUniversities(prev => [...prev, university.id]);
                            } else {
                              setSelectedUniversities(prev => prev.filter(id => id !== university.id));
                            }
                          }}
                          className="h-4 w-4 text-blue-600 rounded"
                        />
                        <Building2 className="h-4 w-4 flex-shrink-0" />
                        <span className="text-sm">{university.name}</span>
                        <span className="text-xs text-gray-500">({university.location})</span>
                        {isAlreadyAssigned && (
                          <Badge variant="secondary" className="ml-auto text-xs">Already assigned</Badge>
                        )}
                      </label>
                    );
                  })}
                </div>
                {selectedUniversities.length > 0 && (
                  <p className="text-sm text-blue-600 mt-2">
                    {selectedUniversities.length} {selectedUniversities.length === 1 ? 'university' : 'universities'} selected
                  </p>
                )}
              </div>

              <div className="flex items-end">
                <Button
                  onClick={handleAssign}
                  disabled={saving || !selectedInspector || selectedUniversities.length === 0}
                  className="w-full sm:w-auto"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <UserPlus className="h-4 w-4 mr-2" />
                  )}
                  Assign ({selectedUniversities.length})
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Assignments List by Inspector */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-gray-900">Current Assignments</h2>
          
          {assignmentsByInspector.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                No inspectors found. Create inspector accounts first.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {assignmentsByInspector.map(({ inspector, universities: assignedUnis }) => (
                <Card key={inspector.user_id} className="overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                          {inspector.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{inspector.full_name}</h3>
                          <p className="text-sm text-gray-600">{inspector.email}</p>
                        </div>
                      </div>
                      <Badge variant={assignedUnis.length > 0 ? "default" : "secondary"}>
                        {assignedUnis.length} {assignedUnis.length === 1 ? 'university' : 'universities'}
                      </Badge>
                    </div>
                  </div>
                  <CardContent className="py-4">
                    {assignedUnis.length === 0 ? (
                      <p className="text-gray-500 text-sm italic">No universities assigned yet</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {assignedUnis.map(uni => (
                          <div
                            key={uni.assignmentId}
                            className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-2"
                          >
                            <Building2 className="h-4 w-4 text-gray-600" />
                            <span className="text-sm font-medium">{uni.universityName}</span>
                            <span className="text-xs text-gray-500">({uni.universityLocation})</span>
                            <button
                              onClick={() => handleRemoveAssignment(uni.assignmentId)}
                              className="ml-1 p-1 hover:bg-red-100 rounded-full transition-colors"
                              title="Remove assignment"
                            >
                              <X className="h-3 w-3 text-red-600" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Summary Stats */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-blue-600">{inspectors.length}</div>
              <p className="text-sm text-gray-600">Total Inspectors</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-green-600">{universities.length}</div>
              <p className="text-sm text-gray-600">Total Universities</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-purple-600">{assignments.length}</div>
              <p className="text-sm text-gray-600">Total Assignments</p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
