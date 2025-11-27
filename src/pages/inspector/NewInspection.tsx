import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function NewInspection() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [universities, setUniversities] = useState<any[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState<any>(null);
  const preselectedUniversityId = location.state?.universityId;
  const preselectedHostelType = location.state?.hostelType || '';
  const [formData, setFormData] = useState({
    universityId: preselectedUniversityId || '',
    roomNumber: '',
    block: '',
    floor: '',
    sharing: null as number | null,
    hasAC: null as boolean | null,
    hostelType: preselectedHostelType,
    totalRoomsToInspect: 1
  });

  useEffect(() => {
    fetchUniversities();
  }, []);

  useEffect(() => {
    if (formData.universityId) {
      const uni = universities.find(u => u.id === formData.universityId);
      setSelectedUniversity(uni);
    } else {
      setSelectedUniversity(null);
    }
  }, [formData.universityId, universities]);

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

  const isFormComplete = () => {
    return formData.universityId && 
           formData.roomNumber && 
           formData.block && 
           formData.sharing !== null && 
           formData.hasAC !== null && 
           formData.hostelType &&
           formData.totalRoomsToInspect > 0;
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
            price_per_semester: 0,
            has_ac: formData.hasAC || false,
            current_status: 'pending'
          })
          .select('id')
          .single();

        if (roomError) throw roomError;
        roomId = newRoom.id;
      }

      // Create inspection with total rooms target
      const { data: inspection, error: inspError } = await supabase
        .from('inspections')
        .insert({
          inspector_id: user?.id,
          room_id: roomId,
          status: 'draft',
          manual_checklist: [],
          ai_analysis: {
            totalRoomsTarget: formData.totalRoomsToInspect,
            hostelType: formData.hostelType,
            block: formData.block
          }
        })
        .select()
        .single();

      if (inspError) throw inspError;

      toast.success('Inspection started!');
      navigate(`/inspector/inspection/${inspection.id}/session`);
    } catch (error: any) {
      console.error('Error creating inspection:', error);
      toast.error('Failed to start inspection');
    } finally {
      setLoading(false);
    }
  };

  // Generate room count options based on university total rooms
  const getRoomCountOptions = () => {
    const maxRooms = selectedUniversity?.total_rooms || 100;
    const options = [];
    
    // Add common increments
    const increments = [1, 5, 10, 20, 50, 100];
    for (const inc of increments) {
      if (inc <= maxRooms) {
        options.push(inc);
      }
    }
    
    // Add max rooms if not already included
    if (maxRooms > 100 && !options.includes(maxRooms)) {
      options.push(maxRooms);
    }
    
    return [...new Set(options)].sort((a, b) => a - b);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-primary/10 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        
        {/* Back Button */}
        <button
          onClick={() => navigate('/inspector/dashboard')}
          className="mb-6 px-4 py-2 bg-card text-foreground rounded-lg hover:bg-muted font-semibold flex items-center gap-2 shadow-md border"
        >
          ← Back to Dashboard
        </button>

        {/* Header Card */}
        <div className="bg-card rounded-2xl shadow-2xl p-8 mb-8 border">
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🚀</div>
            <h1 className="text-4xl font-bold text-foreground mb-2">Start New Inspection</h1>
            <p className="text-lg text-muted-foreground">Select a room to begin AI-guided inspection with NAVI</p>
          </div>

          {/* Form */}
          <div className="space-y-6">
            
            {/* University Selection - Only show if not preselected */}
            {!preselectedUniversityId && (
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Select University *
                </label>
                <select
                  value={formData.universityId}
                  onChange={(e) => setFormData({...formData, universityId: e.target.value})}
                  required
                  className="w-full px-4 py-3 border-2 border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-lg bg-background text-foreground"
                >
                  <option value="">-- Choose University --</option>
                  {universities.map(uni => (
                    <option key={uni.id} value={uni.id}>
                      {uni.name} - {uni.location} ({uni.total_rooms || 0} rooms)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Show selected university if preselected */}
            {preselectedUniversityId && selectedUniversity && (
              <div className="bg-primary/10 border-2 border-primary/30 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="text-3xl">🏛️</div>
                  <div>
                    <label className="block text-xs font-bold text-muted-foreground mb-1">
                      SELECTED UNIVERSITY
                    </label>
                    <div className="text-xl font-bold text-foreground">{selectedUniversity.name}</div>
                    <div className="text-sm text-muted-foreground">📍 {selectedUniversity.location}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Hostel Type - controlled by dashboard when preselected */}
            {selectedUniversity && (
              <div>
                <label className="block text-sm font-bold text-foreground mb-3">
                  Hostel Type *
                </label>
                {preselectedHostelType ? (
                  <div className="bg-primary/10 border-2 border-primary/30 rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">
                        {formData.hostelType === 'boys' ? '👨' : '👩'}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase">Selected Hostel</div>
                        <div className="text-lg font-bold text-foreground">
                          {formData.hostelType === 'boys' ? 'Boys Hostel' : 'Girls Hostel'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Change hostel from the inspector dashboard card if needed.
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, hostelType: 'boys'})}
                      className={`py-4 rounded-lg font-bold text-lg transition-all ${
                        formData.hostelType === 'boys'
                          ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      👨 Boys Hostel
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, hostelType: 'girls'})}
                      className={`py-4 rounded-lg font-bold text-lg transition-all ${
                        formData.hostelType === 'girls'
                          ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      👩 Girls Hostel
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Total Rooms to Inspect */}
            {selectedUniversity && (
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Number of Rooms to Inspect * 
                  <span className="font-normal text-muted-foreground ml-2">
                    (Total: {selectedUniversity.total_rooms || 'N/A'} rooms)
                  </span>
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  {getRoomCountOptions().map(count => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setFormData({...formData, totalRoomsToInspect: count})}
                      className={`py-3 rounded-lg font-bold text-lg transition-all ${
                        formData.totalRoomsToInspect === count
                          ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <label className="block text-xs text-muted-foreground mb-1">Or enter custom number:</label>
                  <input
                    type="number"
                    min="1"
                    max={selectedUniversity.total_rooms || 1000}
                    value={formData.totalRoomsToInspect}
                    onChange={(e) => setFormData({...formData, totalRoomsToInspect: parseInt(e.target.value) || 1})}
                    className="w-full px-4 py-2 border-2 border-border rounded-lg focus:ring-2 focus:ring-primary bg-background text-foreground"
                  />
                </div>
              </div>
            )}

            {/* Room Number */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">
                Starting Room Number *
              </label>
              <input
                type="text"
                value={formData.roomNumber}
                onChange={(e) => setFormData({...formData, roomNumber: e.target.value})}
                placeholder="e.g., 401, A-301, B-205"
                required
                className="w-full px-4 py-3 border-2 border-border rounded-lg focus:ring-2 focus:ring-primary text-lg bg-background text-foreground"
              />
            </div>

            {/* Building/Block Name & Floor */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">
                  Building/Block Name *
                </label>
                <input
                  type="text"
                  value={formData.block}
                  onChange={(e) => setFormData({...formData, block: e.target.value})}
                  placeholder="e.g., Block A, Main Building"
                  required
                  className="w-full px-4 py-3 border-2 border-border rounded-lg focus:ring-2 focus:ring-primary text-lg bg-background text-foreground"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">Floor *</label>
                <input
                  type="number"
                  value={formData.floor}
                  onChange={(e) => setFormData({...formData, floor: e.target.value})}
                  placeholder="e.g., 1, 2, 3"
                  required
                  className="w-full px-4 py-3 border-2 border-border rounded-lg focus:ring-2 focus:ring-primary text-lg bg-background text-foreground"
                />
              </div>
            </div>

            {/* Sharing Type */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3">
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
                        ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                  >
                    {num}-Sharing
                  </button>
                ))}
              </div>
            </div>

            {/* AC Type */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3">
                Air Conditioning *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hasAC: true})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hasAC === true
                      ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  ❄️ AC Room
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, hasAC: false})}
                  className={`py-4 rounded-lg font-bold text-lg transition-all ${
                    formData.hasAC === false
                      ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  🌀 Non-AC
                </button>
              </div>
            </div>

            {/* Room Info Card */}
            {isFormComplete() && (
              <div className="bg-primary/5 border-2 border-primary/20 rounded-xl p-6">
                <h3 className="font-bold text-foreground mb-3">📋 Inspection Configuration Preview</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">University:</span>
                    <span className="font-bold text-foreground">{selectedUniversity?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rooms to Inspect:</span>
                    <span className="font-bold text-primary">{formData.totalRoomsToInspect} rooms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Starting Room:</span>
                    <span className="font-bold text-foreground">{formData.roomNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <span className="font-bold text-foreground">{getRoomType()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Hostel:</span>
                    <span className="font-bold text-foreground">{formData.hostelType === 'boys' ? '👨 Boys' : '👩 Girls'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Building/Block:</span>
                    <span className="font-bold text-foreground">{formData.block}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Floor:</span>
                    <span className="font-bold text-foreground">{formData.floor}</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Score will be calculated out of {formData.totalRoomsToInspect} rooms
                  </p>
                </div>
              </div>
            )}

            {/* Start Button */}
            <Button
              onClick={handleStartInspection}
              disabled={!isFormComplete() || loading}
              className="w-full py-6 text-xl font-bold shadow-xl disabled:opacity-50"
            >
              {loading ? (
                <>⏳ Starting Inspection...</>
              ) : (
                <>🎤 Start AI Voice Inspection with NAVI</>
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              NAVI will guide you through each inspection point using voice commands
            </p>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card rounded-xl shadow-lg p-6 text-center border">
            <div className="text-4xl mb-2">🎤</div>
            <h3 className="font-bold text-foreground mb-1">Voice Guided</h3>
            <p className="text-sm text-muted-foreground">Hands-free inspection with AI assistant</p>
          </div>
          <div className="bg-card rounded-xl shadow-lg p-6 text-center border">
            <div className="text-4xl mb-2">📸</div>
            <h3 className="font-bold text-foreground mb-1">Photo Evidence</h3>
            <p className="text-sm text-muted-foreground">Capture issues automatically</p>
          </div>
          <div className="bg-card rounded-xl shadow-lg p-6 text-center border">
            <div className="text-4xl mb-2">⚡</div>
            <h3 className="font-bold text-foreground mb-1">Progress Tracking</h3>
            <p className="text-sm text-muted-foreground">Score out of {formData.totalRoomsToInspect || 'N'} rooms</p>
          </div>
        </div>
      </div>
    </div>
  );
}
