import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { videoBase64, roomConfig, inspectionId } = await req.json();
    
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    console.log('Analyzing video for room config:', roomConfig);

    // Extract base64 data (remove data:video/webm;base64, prefix)
    const base64Data = videoBase64.split(',')[1];
    
    // Check video size (base64 is ~33% larger than original)
    const videoSizeInBytes = (base64Data.length * 3) / 4;
    const videoSizeInMB = videoSizeInBytes / (1024 * 1024);
    console.log(`Video size: ${videoSizeInMB.toFixed(2)} MB`);
    
    if (videoSizeInMB > 15) {
      throw new Error(`Video too large (${videoSizeInMB.toFixed(2)} MB). Please record a shorter video (max 15 MB).`);
    }

    // Generate dynamic checklist based on room configuration
    const checklist = generateChecklist(roomConfig);

    // Build analysis prompt
    const prompt = buildAnalysisPrompt(roomConfig, checklist);
    
    console.log('Sending video to Gemini for analysis...');
    
    // Analyze video with Gemini 2.0 Flash (stable, faster model)
    const analysisResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { 
                inlineData: { 
                  mimeType: 'video/webm', 
                  data: base64Data
                } 
              }
            ]
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2500,
            responseMimeType: 'application/json',
          }
        })
      }
    );
    
    console.log('Gemini response status:', analysisResponse.status);
    
    if (!analysisResponse.ok) {
      const errorText = await analysisResponse.text();
      console.error('Gemini API error:', errorText);
      throw new Error(`Gemini API error (${analysisResponse.status}): ${errorText}`);
    }

    const analysisData = await analysisResponse.json();
    console.log('Gemini response received');
    
    // Check for error in response
    if (analysisData.error) {
      console.error('Gemini error:', analysisData.error);
      throw new Error(`Gemini error: ${analysisData.error.message || 'Unknown error'}`);
    }
    
    const responseText = analysisData.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      console.error('No response text from Gemini:', JSON.stringify(analysisData));
      throw new Error('No response from Gemini AI. Please try again.');
    }

    console.log('Response text length:', responseText.length);

    // Parse JSON response - with responseMimeType set, it should be valid JSON
    let analysisResult;
    try {
      // Try direct parse first (since we set responseMimeType)
      analysisResult = JSON.parse(responseText);
    } catch (e) {
      // Fallback: try to extract JSON from markdown or text
      console.log('Direct parse failed, trying to extract JSON...');
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error('No JSON found in response:', responseText.substring(0, 500));
        throw new Error('Invalid response format from Gemini. Please try recording the video again.');
      }
      analysisResult = JSON.parse(jsonMatch[0]);
    }

    console.log('Analysis parsed successfully');

    // Calculate quality score
    const qualityScore = calculateQualityScore(analysisResult, checklist);

    console.log('Quality score calculated:', qualityScore);

    return new Response(
      JSON.stringify({ 
        success: true, 
        analysis: analysisResult,
        qualityScore,
        checklist 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-room-video:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred during video analysis',
        details: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function generateChecklist(config: any) {
  const { sharing, hasAc, hostelType, capacity } = config;
  const sharingCount =
    typeof capacity === "number" && capacity > 0
      ? capacity
      : parseInt(String(sharing).split("_")[0]) || 2;

  const checklist: any = {
    furniture: {
      beds: { expected: sharingCount, critical: true },
      study_tables: { expected: sharingCount, critical: true },
      study_chairs: { expected: sharingCount, critical: true },
      wardrobes: { expected: sharingCount, critical: true },
      mattresses: { expected: sharingCount, critical: true },
    },
    cooling: hasAc 
      ? { ac_unit: { expected: 1, priority: 'high' } }
      : { ceiling_fan: { expected: 1, critical: true, checkWobble: true } },
    bathroom: {
      toilet: { expected: 1, critical: true },
      washbasin: { expected: 1, priority: 'high' },
      shower: { expected: 1, priority: 'high' },
      mirror: { expected: 1, priority: 'medium' },
      bathroom_door: { expected: 1, priority: 'high' },
    },
    electrical: {
      lights: { expected: sharingCount >= 3 ? 3 : 2, priority: 'high' },
      power_sockets: { expected: sharingCount * 2, critical: true },
    },
    doors_windows: {
      main_door: { expected: 1, critical: true, checkLock: true },
      windows: { expected: 1, priority: 'high', checkGlass: true },
    }
  };

  // Add premium room features
  if (sharingCount === 2 && hasAc) {
    checklist.bathroom.geyser = { expected: 1, priority: 'medium' };
  }

  // Add girls hostel security
  if (hostelType === 'girls') {
    checklist.security = {
      heavy_duty_lock: { expected: 1, critical: true },
      window_locks: { expected: 1, priority: 'high' },
      safety_chain: { expected: 1, priority: 'high' },
    };
  }

  return checklist;
}

function buildAnalysisPrompt(config: any, checklist: any) {
  return `Analyze this ${config.sharing} ${config.hasAc ? 'AC' : 'Non-AC'} ${config.hostelType} hostel room video. Be thorough but concise.

Expected items (full checklist you MUST use for comparison): ${JSON.stringify(checklist, null, 2)}

Your tasks:
1. For EVERY item in the checklist, count exactly how many you see (beds, study_tables, study_chairs, wardrobes, mattresses, fan/AC, lights, power_sockets, bathroom and security items).
2. Assess condition of each item (good/poor/broken) and note visible damage or malfunction.
3. Identify safety hazards (exposed wiring, broken glass, wobbly fan, cracks, water leakage, unsafe locks).
4. Score cleanliness (0-100 based on walls, floor, dust, stains, clutter).
5. For EVERY checklist item where the found count does NOT match "expected" OR condition is not "good", create an entry in either "discrepancies" (for missing/extra counts) or "condition_issues" (for damage, hazards, or functional problems). Do not skip any mismatched item.

SEVERITY RULES:
- CRITICAL: Missing beds/tables/chairs/wardrobes, missing/wobbling fan (non-AC), exposed wiring, broken glass, non-functional toilet, structural cracks, missing security items (girls hostel)
- HIGH: AC not working, insufficient power sockets, non-functional lights/taps, weak door lock, water seepage
- MEDIUM: Stained mattress, wobbly furniture, cracked mirror, slow drainage, minor wall damage, cleanliness 50-69%
- LOW: Minor cosmetic damage, cleanliness 70-85%, one non-working light

Respond ONLY with valid JSON (no markdown). Make sure "discrepancies" and "condition_issues" together cover ALL items that are missing, extra, damaged, unsafe, or dirty:
{
  "items_found": {
    "beds": {"count": X, "condition": "good/poor/broken", "issues": []},
    "study_tables": {"count": X, "condition": "good/poor/broken", "issues": []},
    "study_chairs": {"count": X, "condition": "good/poor/broken", "issues": []},
    "wardrobes": {"count": X, "condition": "good/poor/broken", "issues": []},
    "ceiling_fan": {"count": X, "condition": "good/poor/broken", "wobbling": true/false, "issues": []},
    "power_sockets": {"count": X, "issues": []},
    "lights": {"count": X, "working": true/false}
  },
  "discrepancies": [
    {
      "item": "beds",
      "expected": 4,
      "found": 3,
      "severity": "critical",
      "student_impact": "One student has nowhere to sleep",
      "reasoning": "Missing essential furniture",
      "confirmation_question": "I see only 3 beds. Is 1 bed actually missing?"
    }
  ],
  "condition_issues": [
    {
      "item": "ceiling_fan",
      "issue": "Wobbling badly",
      "severity": "critical",
      "safety_hazard": true,
      "student_impact": "Fan could fall and injure students",
      "requires_photo": true,
      "photo_instruction": "Take photo of fan, record video showing wobble"
    }
  ],
  "safety_hazards": [],
  "cleanliness_assessment": {
    "score": 75,
    "observations": ["Walls are clean", "Floor needs mopping", "No visible dust"]
  },
  "overall_summary": "2-3 sentence room assessment"
}`;
}

function calculateQualityScore(analysis: any, checklist: any) {
  let score = 100;
  
  // Missing critical furniture
  const furniture = ['beds', 'study_tables', 'study_chairs', 'wardrobes'];
  furniture.forEach(item => {
    const expected = checklist.furniture[item]?.expected || 0;
    const found = analysis.items_found[item]?.count || 0;
    if (found < expected) {
      score -= (expected - found) * 15;
    }
  });

  // Issue deductions
  analysis.discrepancies?.forEach((d: any) => {
    if (d.severity === 'critical') score -= 10;
    else if (d.severity === 'high') score -= 6;
    else if (d.severity === 'medium') score -= 3;
    else if (d.severity === 'low') score -= 1;
  });

  analysis.condition_issues?.forEach((i: any) => {
    if (i.severity === 'critical') score -= 10;
    else if (i.severity === 'high') score -= 6;
    else if (i.severity === 'medium') score -= 3;
    else if (i.severity === 'low') score -= 1;
  });

  // Safety hazards
  analysis.safety_hazards?.forEach(() => {
    score -= 15;
  });

  // Cleanliness penalty
  const cleanScore = analysis.cleanliness_assessment?.score || 70;
  if (cleanScore < 70) {
    score -= (100 - cleanScore) / 2;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}
