import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function NewInspection() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [universities, setUniversities] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');

  useEffect(() => {
    fetchUniversities();
  }, []);

  useEffect(() => {
    if (selectedUniversity) {
      fetchRooms(selectedUniversity);
    } else {
      setRooms([]);
    }
  }, [selectedUniversity]);

  const fetchUniversities = async () => {
    const { data, error } = await supabase
      .from('universities')
      .select('*')
      .order('name');
    
    if (error) {
      toast.error('Failed to load universities');
      return;
    }
    
    setUniversities(data || []);
  };

  const fetchRooms = async (universityId: string) => {
    const { data, error } = await supabase
      .from('rooms')
      .select('*, room_types(name)')
      .eq('university_id', universityId)
      .order('room_number');
    
    if (error) {
      toast.error('Failed to load rooms');
      return;
    }
    
    setRooms(data || []);
  };

  const handleStartInspection = async () => {
    if (!selectedRoom) {
      toast.error('Please select a room');
      return;
    }

    setLoading(true);
    
    try {
      // Create new inspection
      const { data: inspection, error } = await supabase
        .from('inspections')
        .insert({
          inspector_id: user?.id,
          room_id: selectedRoom,
          status: 'draft',
          manual_checklist: [],
          ai_analysis: {}
        })
        .select()
        .single();

      if (error) throw error;

      toast.success('Inspection started!');
      navigate(`/inspector/inspect/${inspection.id}`);
    } catch (error: any) {
      console.error('Error creating inspection:', error);
      toast.error('Failed to start inspection');
    } finally {
      setLoading(false);
    }
  };

  const selectedRoomData = rooms.find(r => r.id === selectedRoom);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        
        {/* Back Button */}
        <button
          onClick={() => navigate('/inspector/dashboard')}
          className="mb-6 px-4 py-2 bg-white text-gray-700 rounded-lg hover:bg-gray-100 font-semibold flex items-center gap-2 shadow-md"
        >
          ← Back to Dashboard
        </button>

        {/* Header Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8 mb-8">
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🚀</div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Start New Inspection</h1>
            <p className="text-lg text-gray-600">Select a room to begin AI-guided inspection with NAVI</p>
          </div>

          {/* Form */}
          <div className="space-y-6">
            
            {/* University Selection */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                1️⃣ Select University
              </label>
              <select
                value={selectedUniversity}
                onChange={(e) => {
                  setSelectedUniversity(e.target.value);
                  setSelectedRoom('');
                }}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-600 focus:outline-none text-lg"
              >
                <option value="">-- Choose University --</option>
                {universities.map(uni => (
                  <option key={uni.id} value={uni.id}>
                    {uni.name} - {uni.location}
                  </option>
                ))}
              </select>
            </div>

            {/* Room Selection */}
            {selectedUniversity && (
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  2️⃣ Select Room
                </label>
                <select
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-600 focus:outline-none text-lg"
                >
                  <option value="">-- Choose Room --</option>
                  {rooms.map(room => (
                    <option key={room.id} value={room.id}>
                      Room {room.room_number} - {room.room_types?.name || 'N/A'} - Floor {room.floor}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Room Preview Card */}
            {selectedRoomData && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">📋 Room Details</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Room Number:</span>
                    <p className="font-bold text-gray-900">{selectedRoomData.room_number}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Type:</span>
                    <p className="font-bold text-gray-900">{selectedRoomData.room_types?.name || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Floor:</span>
                    <p className="font-bold text-gray-900">{selectedRoomData.floor}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Capacity:</span>
                    <p className="font-bold text-gray-900">{selectedRoomData.capacity} students</p>
                  </div>
                  <div>
                    <span className="text-gray-600">AC:</span>
                    <p className="font-bold text-gray-900">{selectedRoomData.has_ac ? '✅ Yes' : '❌ No'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Price/Semester:</span>
                    <p className="font-bold text-gray-900">₹{selectedRoomData.price_per_semester?.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Start Button */}
            <Button
              onClick={handleStartInspection}
              disabled={!selectedRoom || loading}
              className="w-full py-6 text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-xl disabled:opacity-50"
            >
              {loading ? (
                <>⏳ Starting Inspection...</>
              ) : (
                <>🎤 Start AI Voice Inspection with NAVI</>
              )}
            </Button>

            <p className="text-center text-sm text-gray-500">
              NAVI will guide you through each inspection point using voice commands
            </p>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <div className="text-4xl mb-2">🎤</div>
            <h3 className="font-bold text-gray-900 mb-1">Voice Guided</h3>
            <p className="text-sm text-gray-600">Hands-free inspection with AI assistant</p>
          </div>
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <div className="text-4xl mb-2">📸</div>
            <h3 className="font-bold text-gray-900 mb-1">Photo Evidence</h3>
            <p className="text-sm text-gray-600">Capture issues automatically</p>
          </div>
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <div className="text-4xl mb-2">⚡</div>
            <h3 className="font-bold text-gray-900 mb-1">Fast & Easy</h3>
            <p className="text-sm text-gray-600">Complete in under 5 minutes</p>
          </div>
        </div>
      </div>
    </div>
  );
}
