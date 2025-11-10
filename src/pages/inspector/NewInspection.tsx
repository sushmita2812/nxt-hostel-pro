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
  const [formData, setFormData] = useState({
    universityId: '',
    roomNumber: '',
    block: '',
    floor: '',
    sharing: null as number | null,
    hasAC: null as boolean | null,
    hostelType: ''
  });

  useEffect(() => {
    fetchUniversities();
  }, []);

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

  const getRoomType = () => {
    if (!formData.sharing || formData.hasAC === null) return null;
    return `${formData.sharing}-Sharing ${formData.hasAC ? 'AC' : 'Non-AC'}`;
  };

  const getRoomPrice = () => {
    if (!formData.sharing || formData.hasAC === null) return null;
    const prices: { [key: string]: number } = {
      '1-true': 100000,
      '1-false': 75000,
      '2-true': 80000,
      '2-false': 60000,
      '3-true': 60000,
      '3-false': 45000,
      '4-true': 50000,
      '4-false': 35000
    };
    return prices[`${formData.sharing}-${formData.hasAC}`];
  };

  const isFormComplete = () => {
    return formData.universityId && 
           formData.roomNumber && 
           formData.sharing !== null && 
           formData.hasAC !== null && 
           formData.hostelType;
  };

  const handleStartInspection = async () => {
    if (!isFormComplete()) {
      toast.error('Please fill all required fields');
      return;
    }

    setLoading(true);
    
    try {
      // Check if room exists
      const { data: existingRoom } = await supabase
        .from('rooms')
        .select('id')
        .eq('university_id', formData.universityId)
        .eq('room_number', formData.roomNumber)
        .single();

      let roomId = existingRoom?.id;

      if (!roomId) {
        // Create new room with proper room_type format
        const roomTypeMap: { [key: string]: string } = {
          '1-true': '2_sharing_ac',
          '1-false': '2_sharing_non_ac',
          '2-true': '2_sharing_ac',
          '2-false': '2_sharing_non_ac',
          '3-true': '3_sharing_ac',
          '3-false': '3_sharing_non_ac',
          '4-true': '4_sharing_ac',
          '4-false': '4_sharing_non_ac'
        };
        
        const roomTypeKey = `${formData.sharing}-${formData.hasAC}`;
        const roomType = roomTypeMap[roomTypeKey] || '2_sharing_non_ac';
        
        const { data: newRoom, error: roomError } = await supabase
          .from('rooms')
          .insert({
            university_id: formData.universityId,
            room_number: formData.roomNumber,
            room_type: roomType as any,
            floor: formData.floor ? parseInt(formData.floor) : 1,
            capacity: formData.sharing || 1,
            price_per_semester: (getRoomPrice() || 0) / 2,
            has_ac: formData.hasAC || false,
            current_status: 'pending'
          })
          .select('id')
          .single();

        if (roomError) throw roomError;
        roomId = newRoom.id;
      }

      // Create inspection
      const { data: inspection, error: inspError } = await supabase
        .from('inspections')
        .insert({
          inspector_id: user?.id,
          room_id: roomId,
          status: 'draft',
          manual_checklist: [],
          ai_analysis: {}
        })
        .select()
        .single();

      if (inspError) throw inspError;

      toast.success('Inspection started!');
      navigate(`/inspector/inspect/${inspection.id}`);
    } catch (error: any) {
      console.error('Error creating inspection:', error);
      toast.error('Failed to start inspection');
    } finally {
      setLoading(false);
    }
  };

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
                Select University *
              </label>
              <select
                value={formData.universityId}
                onChange={(e) => setFormData({...formData, universityId: e.target.value})}
                required
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg"
              >
                <option value="">-- Choose University --</option>
                {universities.map(uni => (
                  <option key={uni.id} value={uni.id}>
                    {uni.name} - {uni.location}
                  </option>
                ))}
              </select>
            </div>

            {/* Room Number */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Room Number *
              </label>
              <input
                type="text"
                value={formData.roomNumber}
                onChange={(e) => setFormData({...formData, roomNumber: e.target.value})}
                placeholder="e.g., 401, A-301, B-205"
                required
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-lg"
              />
            </div>

            {/* Block & Floor */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Block (Optional)</label>
                <input
                  type="text"
                  value={formData.block}
                  onChange={(e) => setFormData({...formData, block: e.target.value})}
                  placeholder="e.g., A, B"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Floor (Optional)</label>
                <input
                  type="number"
                  value={formData.floor}
                  onChange={(e) => setFormData({...formData, floor: e.target.value})}
                  placeholder="e.g., 1, 2"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-lg"
                />
              </div>
            </div>

            {/* Sharing Type */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-3">
                Number of Sharing *
              </label>
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map(num => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setFormData({...formData, sharing: num})}
                    className={`py-4 rounded-lg font-bold text-lg transition-all ${
                      formData.sharing === num
                        ? 'bg-blue-600 text-white shadow-lg scale-105'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {num}-Sharing
                  </button>
                ))}
              </div>
            </div>

            {/* AC Type */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-3">
                Air Conditioning *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hasAC: true})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hasAC === true
                      ? 'bg-blue-600 text-white shadow-lg scale-105'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  ❄️ AC Room
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hasAC: false})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hasAC === false
                      ? 'bg-blue-600 text-white shadow-lg scale-105'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  🌀 Non-AC
                </button>
              </div>
            </div>

            {/* Hostel Type */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-3">
                Hostel Type *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hostelType: 'boys'})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hostelType === 'boys'
                      ? 'bg-blue-600 text-white shadow-lg scale-105'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  👨 Boys Hostel
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hostelType: 'girls'})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hostelType === 'girls'
                      ? 'bg-blue-600 text-white shadow-lg scale-105'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  👩 Girls Hostel
                </button>
              </div>
            </div>

            {/* Room Info Card */}
            {isFormComplete() && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6">
                <h3 className="font-bold text-gray-900 mb-3">📋 Room Configuration Preview</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Room Number:</span>
                    <span className="font-bold text-gray-900">{formData.roomNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Type:</span>
                    <span className="font-bold text-gray-900">{getRoomType()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Hostel:</span>
                    <span className="font-bold text-gray-900">{formData.hostelType === 'boys' ? '👨 Boys' : '👩 Girls'}</span>
                  </div>
                  {formData.floor && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Floor:</span>
                      <span className="font-bold text-gray-900">{formData.floor}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Start Button */}
            <Button
              onClick={handleStartInspection}
              disabled={!isFormComplete() || loading}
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
