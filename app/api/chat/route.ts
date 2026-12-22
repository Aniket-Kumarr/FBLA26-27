import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseClient } from '@/lib/supabase-client';
import { LISTING_TEXT } from '@/lib/listingText';

// Free tier: get key from https://aistudio.google.com/apikey (no credit card). Use GEMINI_API_KEY or GOOGLE_API_KEY.
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('Gemini API key missing: set GEMINI_API_KEY (or GOOGLE_API_KEY) in .env.local');
}

export async function POST(request: NextRequest) {
  try {
    const { message, conversationHistory } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    const apiKey = GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'API key not configured', details: 'Set GEMINI_API_KEY or GOOGLE_API_KEY in .env.local (from aistudio.google.com/apikey)' },
        { status: 503 }
      );
    }

    // Fetch clubs for context (don't let this break the request)
    let ragContext = '';
    try {
      const { data: clubs, error: clubsError } = await supabaseClient
        .from('lisitngs')
        .select('title, description, location, meeting_time, members, category')
        .limit(100);
      if (!clubsError && clubs?.length) {
        ragContext = 'Additional listings:\n';
        clubs.slice(0, 30).forEach((club: any, index: number) => {
          ragContext += `${index + 1}. ${club.title || 'Unnamed'}: ${(club.description || '').slice(0, 120)}${(club.category && ` [${club.category}]`) || ''}\n`;
        });
      }
    } catch (e) {
      console.error('Clubs fetch failed (continuing without):', e);
    }

    // Current Flash model (GA on the Gemini API); GEMINI_MODEL can override it without a code change
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash' });

    // Build system prompt with static clubs knowledge + any dynamic RAG from Supabase
    const systemPrompt = `You are Community Hub, a helpful assistant for the CLT CommunityHub platform. Your role is to answer questions about clubs, organizations, classes, and community activities in Charlotte, NC.

RULES:
1. Only answer questions about clubs, organizations, classes, or community activities. Otherwise politely redirect.
2. Use the knowledge base below to answer. Write in full sentences, in a friendly descriptive way like the descriptions given—do not say "I don't have further details" or "I don't have specific details" when the knowledge base has information about that club. Use what you know and describe the club in a short paragraph.
3. Keep answers to a few sentences. Flow naturally; no bullet points unless the user asks for a list.
4. If a club truly is not in the knowledge base, say so briefly and suggest they check the full listings.

--- KNOWLEDGE BASE ---
${LISTING_TEXT}
${ragContext ? `\n${ragContext}` : ''}
--- END ---

Answer the user in full sentences using the knowledge above. Do not chunk or abbreviate; write like the descriptions in the knowledge base.`;

    // Build conversation history for context
    let conversationText = '';
    if (conversationHistory && Array.isArray(conversationHistory)) {
      conversationHistory.forEach((msg: { sender: string; text: string }) => {
        if (msg.sender === 'user') {
          conversationText += `User: ${msg.text}\n`;
        } else {
          conversationText += `Assistant: ${msg.text}\n`;
        }
      });
    }

    // Combine system prompt with conversation history and current message
    const fullPrompt = `${systemPrompt}\n\n${conversationText ? `Previous conversation:\n${conversationText}\n\n` : ''}User: ${message}\nAssistant:`;

    // Generate the answer
    const result = await model.generateContent(fullPrompt);
    const response = result.response;
    let text = '';
    try {
      text = response?.text?.() ?? '';
    } catch (textError: any) {
      console.error('response.text() failed:', textError);
      return NextResponse.json(
        { error: 'Response was blocked or empty. Please try again.', details: textError?.message },
        { status: 500 }
      );
    }
    if (!text.trim()) {
      return NextResponse.json(
        { error: 'No response from the model. Please try again.' },
        { status: 500 }
      );
    }
    return NextResponse.json({ response: text });
  } catch (error: any) {
    console.error('Error in chat API:', error);
    const message = error?.message ?? String(error);
    return NextResponse.json(
      {
        error: 'Failed to generate response',
        details: message,
      },
      { status: 500 }
    );
  }
}

