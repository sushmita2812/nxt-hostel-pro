import { useState, useRef } from 'react';
import { Camera, Paperclip, Mic, Send, X, Video, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  onSendMedia: (file: File, type: 'image' | 'video') => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  isRecording: boolean;
  isLoading: boolean;
  disabled?: boolean;
}

export function ChatInput({
  onSendMessage,
  onSendMedia,
  onStartRecording,
  onStopRecording,
  isRecording,
  isLoading,
  disabled
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [showMediaOptions, setShowMediaOptions] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    if (message.trim() && !disabled) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
    const file = e.target.files?.[0];
    if (file) {
      onSendMedia(file, type);
      setShowMediaOptions(false);
    }
    e.target.value = '';
  };

  return (
    <div className="border-t bg-background p-3">
      {/* Media options popup */}
      {showMediaOptions && (
        <div className="absolute bottom-20 left-4 bg-card rounded-2xl shadow-xl p-4 border animate-in slide-in-from-bottom-2">
          <div className="grid grid-cols-3 gap-4">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                cameraInputRef.current?.click();
              }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Camera className="w-6 h-6 text-primary" />
              </div>
              <span className="text-xs text-muted-foreground">Camera</span>
            </button>
            
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
                <Image className="w-6 h-6 text-green-500" />
              </div>
              <span className="text-xs text-muted-foreground">Gallery</span>
            </button>
            
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                videoInputRef.current?.click();
              }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center">
                <Video className="w-6 h-6 text-purple-500" />
              </div>
              <span className="text-xs text-muted-foreground">Video</span>
            </button>
          </div>
          
          <button
            type="button"
            onClick={() => setShowMediaOptions(false)}
            className="absolute -top-2 -right-2 w-6 h-6 bg-muted rounded-full flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden file inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => handleFileSelect(e, 'image')}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileSelect(e, 'image')}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={(e) => handleFileSelect(e, 'video')}
        className="hidden"
      />

      {/* Input row */}
      <div className="flex items-end gap-2">
        {/* Attachment button */}
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 rounded-full"
          onClick={() => setShowMediaOptions(!showMediaOptions)}
          disabled={disabled || isRecording}
        >
          <Paperclip className="w-5 h-5 text-muted-foreground" />
        </Button>

        {/* Text input */}
        <div className="flex-1 relative">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={isRecording ? 'Recording...' : 'Type a message...'}
            disabled={disabled || isRecording}
            className="w-full px-4 py-2 pr-10 bg-muted rounded-2xl resize-none text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 max-h-32 min-h-[40px]"
            rows={1}
          />
        </div>

        {/* Mic / Send button */}
        {message.trim() ? (
          <Button
            size="icon"
            className="shrink-0 rounded-full bg-primary hover:bg-primary/90"
            onClick={handleSend}
            disabled={disabled || isLoading}
          >
            <Send className="w-5 h-5" />
          </Button>
        ) : (
          <Button
            size="icon"
            variant={isRecording ? 'destructive' : 'default'}
            className={`shrink-0 rounded-full ${isRecording ? 'animate-pulse' : ''}`}
            onClick={isRecording ? onStopRecording : onStartRecording}
            disabled={disabled || isLoading}
          >
            <Mic className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* Recording indicator */}
      {isRecording && (
        <div className="flex items-center justify-center gap-2 mt-2 text-destructive text-sm">
          <span className="w-2 h-2 bg-destructive rounded-full animate-pulse" />
          Recording... Tap mic to stop
        </div>
      )}
    </div>
  );
}
