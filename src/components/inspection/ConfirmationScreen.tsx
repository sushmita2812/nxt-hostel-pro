import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Camera, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface ConfirmationScreenProps {
  analysis: any;
  onConfirmAll: (confirmedIssues: any[], evidencePhotos: any[]) => void;
}

export default function ConfirmationScreen({ analysis, onConfirmAll }: ConfirmationScreenProps) {
  const [confirmations, setConfirmations] = useState<Record<number, boolean | number>>({});
  const [evidencePhotos, setEvidencePhotos] = useState<Record<number, File[]>>({});

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'default';
      case 'medium': return 'secondary';
      default: return 'outline';
    }
  };

  const handleConfirm = (index: number, value: boolean | number) => {
    setConfirmations(prev => ({ ...prev, [index]: value }));
  };

  const handlePhotoCapture = async (index: number) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,video/*';
      input.capture = 'environment' as any;
      input.multiple = true;
      
      input.onchange = (e) => {
        const files = Array.from((e.target as HTMLInputElement).files || []);
        setEvidencePhotos(prev => ({
          ...prev,
          [index]: [...(prev[index] || []), ...files]
        }));
        toast.success(`${files.length} photo(s) added`);
      };
      
      input.click();
    } catch (error) {
      toast.error("Failed to capture photo");
    }
  };

  const removePhoto = (issueIndex: number, photoIndex: number) => {
    setEvidencePhotos(prev => ({
      ...prev,
      [issueIndex]: prev[issueIndex].filter((_, i) => i !== photoIndex)
    }));
  };

  const canProceed = () => {
    const discrepancyCount = analysis.discrepancies?.length || 0;
    const conditionCount = analysis.condition_issues?.length || 0;
    const totalItems = discrepancyCount + conditionCount;

    const confirmedCount = Object.keys(confirmations).length;
    const requiredPhotosProvided = (analysis.condition_issues || []).every(
      (_: any, idx: number) => evidencePhotos[discrepancyCount + idx]?.length > 0
    );

    return confirmedCount >= totalItems && requiredPhotosProvided;
  };

  const handleSubmit = () => {
    const confirmedIssues = [
      ...(analysis.discrepancies || []).map((d: any, idx: number) => ({
        ...d,
        confirmed: confirmations[idx] === true,
        actualCount: typeof confirmations[idx] === 'number' ? confirmations[idx] : d.found
      })),
      ...(analysis.condition_issues || []).map((i: any, idx: number) => ({
        ...i,
        confirmed: true,
        evidence: evidencePhotos[analysis.discrepancies.length + idx] || []
      }))
    ];

    const allPhotos = Object.values(evidencePhotos).flat();
    onConfirmAll(confirmedIssues, allPhotos);
  };

  return (
    <div className="min-h-screen bg-background p-4 pb-24">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Confirm AI Findings</h1>
          <p className="text-muted-foreground">
            Review and confirm the issues detected, then provide photo evidence
          </p>
        </div>

        {analysis.discrepancies?.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Item Discrepancies</h2>
            {analysis.discrepancies.map((item: any, idx: number) => (
              <Card key={idx} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold capitalize">{item.item.replace(/_/g, ' ')}</h3>
                      <Badge variant={getSeverityColor(item.severity)}>
                        {item.severity}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      <strong>Expected:</strong> {item.expected} | <strong>Found:</strong> {item.found}
                    </p>
                    <p className="text-sm mb-2">{item.student_impact}</p>
                    <p className="text-sm font-medium">{item.confirmation_question}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={confirmations[idx] === true ? "default" : "outline"}
                    onClick={() => handleConfirm(idx, true)}
                    className="flex-1"
                  >
                    <CheckCircle className="h-4 w-4 mr-1" />
                    YES, CONFIRM
                  </Button>
                  <Button
                    size="sm"
                    variant={confirmations[idx] === false ? "default" : "outline"}
                    onClick={() => handleConfirm(idx, false)}
                    className="flex-1"
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    NO, AI WRONG
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm whitespace-nowrap">Exact count:</span>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Enter actual count"
                    onChange={(e) => handleConfirm(idx, parseInt(e.target.value) || 0)}
                    className="flex-1"
                  />
                </div>
              </Card>
            ))}
          </div>
        )}

        {analysis.condition_issues?.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Condition Issues - Photo Evidence Required</h2>
            {analysis.condition_issues.map((issue: any, idx: number) => {
              const issueIndex = (analysis.discrepancies?.length || 0) + idx;
              const photos = evidencePhotos[issueIndex] || [];

              return (
                <Card key={idx} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold capitalize">{issue.item.replace(/_/g, ' ')}</h3>
                        <Badge variant={getSeverityColor(issue.severity)}>
                          {issue.severity}
                        </Badge>
                        {issue.safety_hazard && (
                          <Badge variant="destructive">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            SAFETY HAZARD
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm mb-2"><strong>Issue:</strong> {issue.issue}</p>
                      <p className="text-sm mb-2">{issue.student_impact}</p>
                      <p className="text-sm text-muted-foreground italic">{issue.photo_instruction}</p>
                    </div>
                  </div>

                  <Button
                    onClick={() => handlePhotoCapture(issueIndex)}
                    variant="outline"
                    className="w-full"
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    TAKE PHOTO / VIDEO
                  </Button>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {photos.map((photo, photoIdx) => (
                        <div key={photoIdx} className="relative aspect-square">
                          <img
                            src={URL.createObjectURL(photo)}
                            alt={`Evidence ${photoIdx + 1}`}
                            className="w-full h-full object-cover rounded"
                          />
                          <Button
                            size="sm"
                            variant="destructive"
                            className="absolute top-1 right-1 h-6 w-6 p-0"
                            onClick={() => removePhoto(issueIndex, photoIdx)}
                          >
                            ×
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {photos.length === 0 && (
                    <p className="text-sm text-destructive">⚠️ At least 1 photo required</p>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <div className="sticky bottom-4 bg-background p-4 border rounded-lg shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">
              Progress: {Object.keys(confirmations).length} / {(analysis.discrepancies?.length || 0) + (analysis.condition_issues?.length || 0)} confirmed
            </span>
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!canProceed()}
            size="lg"
            className="w-full"
          >
            <CheckCircle className="mr-2 h-5 w-5" />
            CONFIRM ALL & GENERATE REPORT
          </Button>
        </div>
      </div>
    </div>
  );
}
