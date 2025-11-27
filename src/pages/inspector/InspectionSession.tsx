import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { InspectionChatView } from '@/components/inspection/InspectionChatView';
import { Loader2 } from 'lucide-react';

export default function InspectionSession() {
  const { inspectionId } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [totalRoomsTarget, setTotalRoomsTarget] = useState(1);
  const [maxRooms, setMaxRooms] = useState(100);

  useEffect(() => {
    if (inspectionId) {
      fetchInspection();
    }
  }, [inspectionId]);

  const fetchInspection = async () => {
    try {
      const { data, error } = await supabase
        .from('inspections')
        .select(`
          *,
          rooms (
            room_number,
            room_type,
            floor,
            university_id,
            universities (name, location, total_rooms)
          )
        `)
        .eq('id', inspectionId)
        .single();

      if (error) {
        toast.error('Failed to load inspection');
        navigate('/inspector/dashboard');
        return;
      }

      setInspection(data);
      
      // Extract total rooms target from ai_analysis
      const aiAnalysis = data.ai_analysis as Record<string, any> | null;
      if (aiAnalysis?.totalRoomsTarget) {
        setTotalRoomsTarget(aiAnalysis.totalRoomsTarget);
      }
      
      // Set max rooms from university
      if (data.rooms?.universities?.total_rooms) {
        setMaxRooms(data.rooms.universities.total_rooms);
      }
    } catch (error) {
      console.error('Error fetching inspection:', error);
      toast.error('Failed to load inspection');
      navigate('/inspector/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleRoomCountChange = (newCount: number) => {
    setTotalRoomsTarget(newCount);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">Loading inspection...</p>
        </div>
      </div>
    );
  }

  if (!inspection) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-lg text-muted-foreground">Inspection not found</p>
        </div>
      </div>
    );
  }

  const roomInfo = {
    roomNumber: inspection.rooms?.room_number || 'Unknown',
    roomType: inspection.rooms?.room_type || 'Unknown',
    university: inspection.rooms?.universities?.name || 'Unknown',
    universityLocation: inspection.rooms?.universities?.location || 'Unknown',
    floor: inspection.rooms?.floor || 0,
    hostelType: (inspection.ai_analysis as any)?.hostelType || null,
    block: (inspection.ai_analysis as any)?.block || null,
  };

  return (
    <InspectionChatView
      inspectionId={inspectionId!}
      roomInfo={roomInfo}
      totalRoomsTarget={totalRoomsTarget}
      maxRooms={maxRooms}
      onRoomCountChange={handleRoomCountChange}
    />
  );
}
