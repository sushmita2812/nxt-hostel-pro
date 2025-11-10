import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { DEFAULT_CHECKLIST, mockClaudeAPI, ChecklistItem } from '@/config/ai.config';

export default function InspectionSession() {
  const { inspectionId } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState<any>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(DEFAULT_CHECKLIST);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [naviMessage, setNaviMessage] = useState("Welcome! I'm NAVI, your AI inspection assistant. Let's begin the inspection. I'll guide you through each checkpoint. Just speak naturally!");
  const [transcript, setTranscript] = useState('');
  const [issues, setIssues] = useState<any[]>([]);
  const [mediaFiles, setMediaFiles] = useState<any[]>([]);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inspectionId) {
      fetchInspection();
    }
    initSpeechRecognition();
  }, [inspectionId]);

  useEffect(() => {
    if (currentIndex === 0 && checklist.length > 0) {
      speakNavi(`Let's start with ${checklist[0].category}: ${checklist[0].label}. Is everything okay here?`);
    }
  }, []);

  const fetchInspection = async () => {
    const { data, error } = await supabase
      .from('inspections')
      .select(`
        *,
        rooms (
          room_number,
          room_type,
          floor,
          universities (name)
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
  };

  const initSpeechRecognition = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-IN';

      recognitionRef.current.onresult = async (event: any) => {
        const last = event.results.length - 1;
        const speechResult = event.results[last][0].transcript;
        
        if (event.results[last].isFinal) {
          setTranscript(speechResult);
          console.log('Final transcript:', speechResult);
          
          // Process with mock AI
          await processSpeech(speechResult);
        } else {
          setTranscript(speechResult + '...');
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'no-speech') {
          toast.error('No speech detected. Please try again.');
        } else if (event.error === 'not-allowed') {
          toast.error('Microphone access denied. Please allow microphone access.');
        } else {
          toast.error('Voice recognition error: ' + event.error);
        }
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        console.log('Speech recognition ended');
        if (isListening) {
          console.log('Restarting recognition...');
          recognitionRef.current?.start();
        }
      };

      recognitionRef.current.onstart = () => {
        console.log('Speech recognition started');
      };
    } else {
      toast.error('Speech recognition not supported in this browser');
    }
  };

  const startListening = async () => {
    try {
      // Request microphone permission first
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      if (recognitionRef.current) {
        setTranscript('');
        setIsListening(true);
        recognitionRef.current.start();
        toast.success('Listening... Speak now!');
      }
    } catch (error) {
      console.error('Microphone access error:', error);
      toast.error('Please allow microphone access to use voice commands');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const processSpeech = async (speech: string) => {
    const currentItem = checklist[currentIndex];
    
    const response = await mockClaudeAPI(speech, currentItem);
    
    setNaviMessage(response.naviSays);
    speakNavi(response.naviSays);

    if (response.action === 'pass') {
      updateChecklistItem(currentIndex, 'pass');
      if (currentItem.evidenceRequired) {
        // Ask for photo
        setNaviMessage(response.naviSays + ' Please capture a photo.');
        speakNavi('Please capture a photo.');
      } else if (response.moveToNext) {
        moveToNext();
      }
    } else if (response.action === 'fail' && response.issue) {
      updateChecklistItem(currentIndex, 'fail');
      addIssue(response.issue);
      // Ask for photo
      setNaviMessage(response.naviSays + ' Please capture photo evidence.');
      speakNavi('Please capture photo evidence.');
    } else if (response.action === 'skip') {
      updateChecklistItem(currentIndex, 'skip');
      if (response.moveToNext) {
        moveToNext();
      }
    }
  };

  const updateChecklistItem = (index: number, status: 'pass' | 'fail' | 'skip') => {
    setChecklist(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], status };
      return updated;
    });
  };

  const addIssue = (issue: any) => {
    setIssues(prev => [...prev, { ...issue, checklistItemId: checklist[currentIndex].id }]);
  };

  const handlePhotoCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Store media file reference
    const mediaItem = {
      file,
      type: 'photo',
      checklistItemId: checklist[currentIndex].id,
      timestamp: new Date().toISOString()
    };
    
    setMediaFiles(prev => [...prev, mediaItem]);
    toast.success('Photo captured!');

    // Move to next item
    moveToNext();
  };

  const moveToNext = () => {
    if (currentIndex < checklist.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      const nextItem = checklist[nextIndex];
      const message = `Next: ${nextItem.category} - ${nextItem.label}. How does it look?`;
      setNaviMessage(message);
      speakNavi(message);
    } else {
      // Inspection complete
      completeInspection();
    }
  };

  const saveProgress = async () => {
    try {
      await supabase
        .from('inspections')
        .update({
          manual_checklist: JSON.parse(JSON.stringify(checklist)),
          overall_score: Math.round((checklist.filter(i => i.status === 'pass').length / checklist.length) * 100)
        })
        .eq('id', inspectionId);
    } catch (error) {
      console.error('Error saving progress:', error);
    }
  };

  const completeInspection = async () => {
    const passedItems = checklist.filter(i => i.status === 'pass').length;
    const totalItems = checklist.length;
    const overallScore = Math.round((passedItems / totalItems) * 100);

    try {
      // Update inspection with results
      const { error: updateError } = await supabase
        .from('inspections')
        .update({
          status: 'submitted',
          overall_score: overallScore,
          manual_checklist: JSON.parse(JSON.stringify(checklist)),
          ai_analysis: JSON.parse(JSON.stringify({
            total_items: totalItems,
            passed: passedItems,
            failed: checklist.filter(i => i.status === 'fail').length,
            skipped: checklist.filter(i => i.status === 'skip').length
          })),
          submitted_at: new Date().toISOString()
        })
        .eq('id', inspectionId);

      if (updateError) throw updateError;

      // Save issues to database
      for (const issue of issues) {
        await supabase.from('issues').insert({
          inspection_id: inspectionId,
          room_id: inspection.room_id,
          title: issue.title,
          description: issue.description,
          severity: issue.severity,
          category: checklist.find(c => c.id === issue.checklistItemId)?.category || 'General',
          status: 'open'
        });
      }

      // Upload media files to storage (simplified for now)
      for (const media of mediaFiles) {
        const fileName = `${inspectionId}/${Date.now()}_${media.file.name}`;
        const { error: uploadError } = await supabase.storage
          .from('inspection-media')
          .upload(fileName, media.file);

        if (!uploadError) {
          await supabase.from('inspection_media').insert({
            inspection_id: inspectionId,
            media_type: media.type,
            storage_path: fileName,
            file_name: media.file.name,
            file_size: media.file.size
          });
        }
      }

      toast.success('Inspection completed!');
      navigate(`/inspector/inspection/${inspectionId}/report`);
    } catch (error) {
      console.error('Error completing inspection:', error);
      toast.error('Failed to save inspection');
    }
  };

  const speakNavi = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.1;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const currentItem = checklist[currentIndex];
  const progress = ((currentIndex + 1) / checklist.length) * 100;

  if (!inspection) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">⏳</div>
          <p className="text-xl text-gray-600">Loading inspection...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      
      {/* LEFT COLUMN: Checklist */}
      <div className="w-1/4 bg-white border-r-2 border-gray-200 p-6 overflow-y-auto">
        <h2 className="text-xl font-bold text-gray-900 mb-4">📋 Inspection Checklist</h2>
        <div className="space-y-2">
          {checklist.map((item, idx) => (
            <div
              key={item.id}
              className={`p-3 rounded-lg border-2 transition-all ${
                idx === currentIndex
                  ? 'border-blue-600 bg-blue-50'
                  : item.status === 'pass'
                  ? 'border-green-500 bg-green-50'
                  : item.status === 'fail'
                  ? 'border-red-500 bg-red-50'
                  : item.status === 'skip'
                  ? 'border-gray-400 bg-gray-50'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="text-xs text-gray-500 uppercase font-semibold">{item.category}</div>
                  <div className="text-sm font-medium text-gray-900">{item.label}</div>
                </div>
                <div className="text-2xl">
                  {item.status === 'pass' && '✅'}
                  {item.status === 'fail' && '❌'}
                  {item.status === 'skip' && '⏭️'}
                  {item.status === 'pending' && idx === currentIndex && '👉'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MIDDLE COLUMN: NAVI Interface */}
      <div className="flex-1 flex flex-col">
        
        {/* Header */}
        <div className="bg-white border-b-2 border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Room {inspection.rooms?.room_number} - {inspection.rooms?.room_type}
              </h1>
              <p className="text-sm text-gray-600">{inspection.rooms?.universities?.name}</p>
            </div>
            <button
              onClick={async () => {
                await saveProgress();
                toast.success('Progress saved! You can resume later.');
                navigate('/inspector/dashboard');
              }}
              className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 font-semibold"
            >
              💾 Save & Exit
            </button>
          </div>
          
          {/* Progress Bar */}
          <div className="bg-gray-200 rounded-full h-4 overflow-hidden">
            <div
              className="bg-blue-600 h-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-sm text-gray-600 mt-2">
            <span>Item {currentIndex + 1} of {checklist.length}</span>
            <span>{Math.round(progress)}% Complete</span>
          </div>
        </div>

        {/* NAVI Character */}
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          
          {/* Animated NAVI */}
          <div className={`text-9xl mb-8 transition-transform duration-300 ${isListening ? 'scale-110 animate-pulse' : 'scale-100'}`}>
            🤖
          </div>

          {/* NAVI Speech Bubble */}
          <div className="max-w-2xl w-full bg-white rounded-2xl shadow-2xl p-8 mb-8">
            <div className="flex items-start gap-4">
              <div className="text-4xl">💬</div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900 mb-2">NAVI Says:</h3>
                <p className="text-xl text-gray-700 leading-relaxed">{naviMessage}</p>
              </div>
            </div>
          </div>

          {/* Current Checkpoint */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-6 max-w-2xl w-full">
            <div className="text-sm text-blue-600 uppercase font-bold mb-1">{currentItem.category}</div>
            <div className="text-2xl font-bold text-gray-900 mb-2">{currentItem.label}</div>
            {currentItem.evidenceRequired && (
              <div className="text-sm text-gray-600">📸 Photo evidence required</div>
            )}
          </div>

          {/* Voice Controls */}
          <div className="flex gap-4 mb-4">
            <button
              onClick={isListening ? stopListening : startListening}
              className={`px-8 py-4 rounded-xl font-bold text-xl transition-all shadow-lg ${
                isListening
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isListening ? '🎤 Listening...' : '🎤 Tap to Speak'}
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-8 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xl transition-all shadow-lg"
            >
              📸 Capture Photo
            </button>
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoCapture}
              className="hidden"
            />
          </div>

          {/* Transcript */}
          {transcript && (
            <div className="bg-gray-100 rounded-lg p-4 max-w-2xl w-full">
              <div className="text-sm text-gray-600 mb-1">You said:</div>
              <div className="text-gray-900 font-medium">"{transcript}"</div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => {
                processSpeech('skip this item');
              }}
              className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold"
            >
              ⏭️ Skip Item
            </button>
            <button
              onClick={moveToNext}
              className="px-6 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg font-semibold"
            >
              Next →
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Issues & Evidence */}
      <div className="w-1/4 bg-white border-l-2 border-gray-200 p-6 overflow-y-auto">
        
        {/* Issues Found */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">🚨 Issues Found</h2>
          {issues.length === 0 ? (
            <p className="text-gray-500 text-sm">No issues yet</p>
          ) : (
            <div className="space-y-3">
              {issues.map((issue, idx) => (
                <div key={idx} className={`p-3 rounded-lg border-2 ${
                  issue.severity === 'critical' ? 'border-red-500 bg-red-50' :
                  issue.severity === 'high' ? 'border-yellow-500 bg-yellow-50' :
                  'border-blue-500 bg-blue-50'
                }`}>
                  <div className="text-xs uppercase font-bold mb-1"
                    style={{ color: issue.severity === 'critical' ? '#dc2626' : issue.severity === 'high' ? '#ca8a04' : '#2563eb' }}
                  >
                    {issue.severity}
                  </div>
                  <div className="text-sm font-semibold text-gray-900">{issue.title}</div>
                  <div className="text-xs text-gray-600 mt-1">{issue.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Evidence Captured */}
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-4">📸 Evidence</h2>
          {mediaFiles.length === 0 ? (
            <p className="text-gray-500 text-sm">No photos yet</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {mediaFiles.map((media, idx) => (
                <div key={idx} className="relative bg-gray-100 rounded-lg aspect-square">
                  <div className="absolute inset-0 flex items-center justify-center text-4xl">
                    📷
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-60 text-white text-xs p-1 text-center">
                    Photo {idx + 1}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
