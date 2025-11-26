import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { chatHistory, roomInfo, issues, mediaFiles } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log('Generating inspection report...');
    console.log('Room:', roomInfo);
    console.log('Issues count:', issues?.length || 0);
    console.log('Media files count:', mediaFiles?.length || 0);

    const prompt = `You are an expert hostel inspection report generator. Based on the following inspection data, generate a comprehensive, professional inspection report.

ROOM INFORMATION:
- Room Number: ${roomInfo?.roomNumber || 'Unknown'}
- Room Type: ${roomInfo?.roomType || 'Unknown'}
- University/Hostel: ${roomInfo?.university || 'Unknown'}
- Floor: ${roomInfo?.floor || 'Unknown'}
- Inspection Date: ${new Date().toLocaleDateString()}

INSPECTION CHAT HISTORY:
${chatHistory?.map((msg: any) => `${msg.role}: ${msg.content}`).join('\n') || 'No chat history'}

ISSUES FOUND:
${issues?.map((issue: any, idx: number) => `
Issue ${idx + 1}:
- Title: ${issue.title}
- Description: ${issue.description}
- Severity: ${issue.severity}
- Category: ${issue.category}
`).join('\n') || 'No issues found'}

MEDIA EVIDENCE:
${mediaFiles?.length || 0} photos/videos captured during inspection

Please generate a detailed inspection report in the following JSON format:
{
  "summary": {
    "overallScore": 0-100,
    "status": "Pass/Needs Attention/Fail",
    "totalIssues": number,
    "criticalIssues": number,
    "highIssues": number,
    "mediumIssues": number,
    "lowIssues": number
  },
  "executiveSummary": "A brief paragraph summarizing the inspection findings",
  "categoryScores": {
    "flooring": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "walls": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "ceiling": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "windows": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "doors": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "electrical": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "plumbing": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "furniture": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "bathroom": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." },
    "safety": { "score": 0-100, "status": "Good/Fair/Poor", "notes": "..." }
  },
  "detailedFindings": [
    {
      "category": "Category name",
      "item": "Specific item",
      "status": "Pass/Fail",
      "issue": "Issue description if any",
      "severity": "critical/high/medium/low",
      "recommendation": "Suggested action"
    }
  ],
  "recommendations": [
    {
      "priority": "Immediate/Short-term/Long-term",
      "action": "Recommended action",
      "estimatedCost": "Cost estimate if applicable",
      "timeframe": "When to address"
    }
  ],
  "conclusion": "Final remarks and overall assessment"
}`;

    const response = await fetch(
      'https://ai.gateway.lovable.dev/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait and try again.');
      }
      if (response.status === 402) {
        throw new Error('AI credits exhausted. Please add credits.');
      }
      
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const result = await response.json();
    const aiResponse = result.choices?.[0]?.message?.content || '';
    
    console.log('Report generated successfully');

    // Parse JSON from response
    let report;
    try {
      const jsonMatch = aiResponse.match(/```json\n?([\s\S]*?)\n?```/) || 
                        aiResponse.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : aiResponse;
      report = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error('Failed to parse report JSON:', parseError);
      // Return a basic report structure
      report = {
        summary: {
          overallScore: issues?.length ? Math.max(0, 100 - (issues.length * 10)) : 100,
          status: issues?.length > 3 ? 'Needs Attention' : 'Pass',
          totalIssues: issues?.length || 0,
          criticalIssues: issues?.filter((i: any) => i.severity === 'critical').length || 0,
          highIssues: issues?.filter((i: any) => i.severity === 'high').length || 0,
          mediumIssues: issues?.filter((i: any) => i.severity === 'medium').length || 0,
          lowIssues: issues?.filter((i: any) => i.severity === 'low').length || 0
        },
        executiveSummary: 'Inspection completed. Please review the detailed findings.',
        rawResponse: aiResponse
      };
    }

    return new Response(
      JSON.stringify({ report }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-inspection-report function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
